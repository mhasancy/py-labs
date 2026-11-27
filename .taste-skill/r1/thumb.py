import sys,os
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]; w=int(sys.argv[3]) if len(sys.argv)>3 else 720
im=Image.open(src).convert('RGB'); r=w/im.width; im=im.resize((w,int(im.height*r)))
q=60
while True:
    im.save(dst,quality=q)
    if os.path.getsize(dst)<15000 or q<12: break
    q-=8
print(dst,os.path.getsize(dst),q,im.size)
