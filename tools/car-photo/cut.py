import sys
from PIL import Image, ImageOps
from rembg import remove, new_session
src = r'C:/Users/User/3danimated/bexa/bmw-m5-mvf5-0016.jpg'
im = Image.open(src).convert('RGB')
crop = im.crop((330, 640, 1550, 1060))       # машина с запасом
crop = ImageOps.mirror(crop)                  # мордой вправо
crop.save('car_crop.png')
sess = new_session('isnet-general-use')
out = remove(crop, session=sess, post_process_mask=True)
out.save('car_cut.png')
print(out.size, out.getbbox())
