"""Optional one-time helper: cut yourself out of a photo and crop the head into profile/assets/photo.png.
Needs:  pip install rembg onnxruntime pillow
Usage:  python profile/tools/cutout.py my-photo.jpg [center_x] [top_y] [size]   (pixel coordinates in the original photo)
"""
import sys
from PIL import Image
from rembg import remove, new_session

src = Image.open(sys.argv[1]).convert("RGBA")
cx = int(sys.argv[2]) if len(sys.argv) > 2 else src.width // 2
top = int(sys.argv[3]) if len(sys.argv) > 3 else int(src.height * 0.1)
size = int(sys.argv[4]) if len(sys.argv) > 4 else int(src.width * 0.55)
cut = remove(src, session=new_session("u2net_human_seg"))
cut.crop((cx - size // 2, top, cx + size // 2, top + size)).resize((480, 480), Image.LANCZOS).save("profile/assets/photo.png")
print("saved profile/assets/photo.png")
