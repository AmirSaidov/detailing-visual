from PIL import Image, ImageDraw, ImageFilter
import numpy as np, json, os

im = Image.open('car_cut.png').convert('RGBA')
a = np.array(im).astype(np.float32)

# 1) стираем перила за лобовым: всё выше линии стойки/капота в зоне x 790..905
def boundary(x):
    return 63 + (x - 700) * 0.528 if x <= 823 else 129 + (x - 823) * (8 / 137)
for x in range(790, 906):
    a[: int(boundary(x)) - 1, x, 3] = 0

rgb = a[..., :3] / 255.0
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]

# 2) суппорты: синий -> лайм (#D4FF3A), с сохранением яркости
H0, W0 = r.shape
yy, xx = np.mgrid[0:H0, 0:W0]
def in_wheel(rad):
    return (((xx - 275) ** 2 + (yy - 294) ** 2) < rad ** 2) | (((xx - 1012) ** 2 + (yy - 292) ** 2) < rad ** 2)
wheel_zone = in_wheel(84)
box = np.zeros_like(r, dtype=bool)
box[258:338, 948:998] = True   # передний суппорт
box[272:322, 288:334] = True   # задний суппорт
blue = (b > r + 0.09) & (b > g + 0.04) & box
from PIL import ImageFilter as _F
_m = Image.fromarray((blue * 255).astype(np.uint8)).filter(_F.MaxFilter(3)).filter(_F.MinFilter(3))
blue = (np.array(_m) > 0) & box & (b > r + 0.03)
lum = (0.3 * r + 0.59 * g + 0.11 * b)
lime = np.array([0.83, 1.0, 0.23])
k = np.clip(lum / 0.2, 0.6, 1.15)[..., None]
caliper = lime[None, None, :] * k
rgb = np.where(blue[..., None], np.clip(caliper, 0, 1), rgb)

# 3) ночная обработка: тёмный глянец, блики сохраняем
redish = (rgb[..., 0] > rgb[..., 1] + 0.18) & (rgb[..., 0] > rgb[..., 2] + 0.18)   # фонари
v = np.power(np.clip(rgb, 0, 1), 2.2)
# диски мягче: поднимаем тени, чтобы спицы читались при вращении
vw = np.clip(np.power(np.clip(rgb, 0, 1), 0.85) * 1.25 + 0.03, 0, 1)
v = np.where(wheel_zone[..., None], vw, v)
v = v * np.array([0.93, 0.97, 1.06])  # холодный оттенок
v = np.where(blue[..., None] | redish[..., None], rgb * np.where(redish[..., None], 0.95, 1.0), v)
a[..., :3] = np.clip(v, 0, 1) * 255

out = Image.fromarray(a.astype(np.uint8), 'RGBA')
bbox = out.getbbox()
out = out.crop(bbox)
ox, oy = bbox[0], bbox[1]
W, H = out.size

# 4) колёса отдельными дисками
wheels = {'rear': (275, 294), 'front': (1012, 292)}
R = 87
meta = {'w': W, 'h': H, 'wheels': {}}
os.makedirs('car_out', exist_ok=True)
for name, (cx, cy) in wheels.items():
    cx -= ox; cy -= oy
    S = 4  # суперсэмплинг для гладкого края маски
    m = Image.new('L', (2 * R * S, 2 * R * S), 0)
    ImageDraw.Draw(m).ellipse((0, 0, 2 * R * S - 1, 2 * R * S - 1), fill=255)
    m = m.resize((2 * R, 2 * R), Image.LANCZOS)
    disc = out.crop((cx - R, cy - R, cx + R, cy + R))
    al = np.minimum(np.array(disc)[..., 3], np.array(m))
    d = np.array(disc); d[..., 3] = al
    Image.fromarray(d, 'RGBA').save(f'car_out/wheel-{name}.webp', quality=88, method=6)
    meta['wheels'][name] = {'cx': cx, 'cy': cy, 'r': R}

out.save('car_out/car.webp', quality=86, method=6)
prev = Image.new('RGBA', out.size, (10, 10, 11, 255)); prev.alpha_composite(out)
prev.convert('RGB').save('car_graded_preview.jpg', quality=90)
json.dump(meta, open('car_out/meta.json', 'w'))
print(meta, {f: os.path.getsize('car_out/' + f) for f in os.listdir('car_out')})
