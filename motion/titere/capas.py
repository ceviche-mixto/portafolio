# Separa la textura del títere en cuerpo (con cuello y capucha completos) y cabeza.
import numpy as np, cv2, sys
from PIL import Image, ImageDraw
src="public/images/brand/giancarlo.webp"   # se ejecuta desde la raíz: python motion/titere/capas.py public/images/brand
out=sys.argv[1]
im=np.array(Image.open(src).convert('RGBA')).astype(np.float32); H,W=im.shape[:2]
jaw=[(591,456),(587,464),(583,472),(577,484),(570,495),(562,506),(553,517),(543,529),(530,539),(515,546),(500,550),(485,552.5),(470,552),(455,549.5),(440,545),(425,539),(410,532),(395,524),(380,516),(367,508),(355,498),(345,490),(334,482),(326,473),(319,465),(310,463.5),(300,460),(292,456),(283,450)]
def poly(points,s=4):
    m=Image.new('L',(W*s,H*s),0); ImageDraw.Draw(m).polygon([(x*s,y*s) for x,y in points],fill=255); return np.array(m.resize((W,H),Image.LANCZOS)).astype(np.float32)/255
head=poly([(0,0),(W,0),(W,456)]+jaw+[(0,450)])
head=cv2.GaussianBlur(head,(0,0),1.1)
# Lo que hay detrás de la mandíbula: borde trasero de la capucha y todo lo de abajo.
rim=[(300,460),(320,460.5),(345,463),(400,468),(500,468),(555,465),(575,463.5),(588,464)]
behind=poly(rim+[(600,475),(600,570),(290,570),(290,462)])
hole=(cv2.dilate((head>.02).astype(np.uint8),np.ones((9,9),np.uint8))>0)&(behind>.02)
rgb=im[...,:3].copy(); alpha=im[...,3]/255
# Baja frecuencia: continúa el color que rodea al hueco. Detalle: fibra reflejada desde fuera.
work=np.zeros((H,W,3),np.uint8); known=(alpha>.98)&~hole&(head<.01)
work[known]=rgb[known].clip(0,255).astype(np.uint8)
need=(~known)&(behind>.02)
box=(slice(430,600),slice(270,620))
low=cv2.inpaint(work[box],(~known)[box].astype(np.uint8)*255,6,cv2.INPAINT_TELEA)
full=np.zeros_like(work); full[box]=low
dist,label=cv2.distanceTransformWithLabels(need.astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
ys,xs=np.where(~need); lut=np.zeros((label.max()+1,2),np.int32); lut[label[ys,xs]]=np.stack([ys,xs],1)
near=lut[label]; yy,xx=np.mgrid[0:H,0:W]
ry=np.clip(2*near[...,0]-yy,0,H-1); rx=np.clip(2*near[...,1]-xx,0,W-1)
soft=cv2.GaussianBlur(rgb,(0,0),3.2); detail=(rgb-soft)
ok=(alpha[ry,rx]>.98)&(head[ry,rx]<.01)
fibre=np.where(ok[...,None],detail[ry,rx].clip(-20,20),0)
low=cv2.GaussianBlur(full.astype(np.float32),(0,0),2.2)
shade=(1-.42*np.clip(dist/16,0,1))[...,None]     # cuanto más adentro, más sombra de la barbilla
fill=np.clip((low+fibre*.8)*shade,0,255)
mix=cv2.GaussianBlur(need.astype(np.float32),(0,0),1.2)[...,None]
body=np.where(behind[...,None]>.02,rgb*(1-mix)+fill*mix,rgb)
a=alpha*(1-head); a=np.maximum(a,behind*np.clip(head*1.2+need,0,1)); a=np.where((head>.5)&(behind<.02),0,a)
B=np.dstack([body.clip(0,255),a*255]).round().astype(np.uint8)
h=np.dstack([rgb,alpha*head*255]).round().astype(np.uint8)
Image.fromarray(B).save(out+'/giancarlo-cuerpo.webp',quality=88,method=6,alpha_quality=92)
Image.fromarray(h).save(out+'/giancarlo-cabeza.webp',quality=88,method=6,alpha_quality=92)
