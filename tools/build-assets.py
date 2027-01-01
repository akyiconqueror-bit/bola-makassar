# Membuat public/tex/*.jpg dan public/env.js dari berkas asli Poly Haven (CC0). Pakai: python3 build_assets.py <folder unduhan> <folder public>
import sys,os,base64,json
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
S,P=sys.argv[1:3];os.makedirs(P+'/tex',exist_ok=True)
M={'beton':('concrete_floor_worn_001',.6),'plester':('painted_plaster_wall',1),'kusam':('grey_plaster_02',.9),'genteng':('roof_07',.9),'seng':('corrugated_iron_02',1),'rumput':('leafy_grass',.45),'tanah':('dirt_floor',.9),'aspal':('asphalt_02',.9),'kulit':('bark_brown_02',.8)}
op=lambda f:np.asarray(Image.open(f).convert('RGB').resize((512,512),Image.LANCZOS),float)/255
for k,(n,sat) in M.items():
    c=op(f'{S}/{n}_d.jpg');g=c.mean(2,keepdims=True);c=g+(c-g)*sat;c=c/c.mean((0,1))*.5
    nn=op(f'{S}/{n}_n.jpg');r=op(f'{S}/{n}_r.jpg')[...,:1];r=r/r.mean()*.5
    for s,a in(('',c),('_n',np.concatenate([nn[...,:2],r],2))):Image.fromarray((a.clip(0,1)*255).astype('uint8')).save(f'{P}/tex/{k}{s}.jpg',quality=80,subsampling=0 if s else 2)
def hdr(f):
    d=open(f,'rb').read();i=d.index(b'\n\n')+2;j=d.index(b'\n',i);h,w=int(d[i:j].split()[1]),int(d[i:j].split()[3]);p=j+1;o=np.zeros((h,w,4),np.uint8)
    for y in range(h):
        p+=4
        for c in range(4):
            x=0
            while x<w:
                n=d[p];p+=1
                if n>128:o[y,x:x+n-128,c]=d[p];p+=1;x+=n-128
                else:o[y,x:x+n,c]=np.frombuffer(d,np.uint8,n,p);p+=n;x+=n
    return o[...,:3]*np.ldexp(1.,o[...,3].astype(int)-136)[...,None]
E={}
for k,n in(('siang','kloofendal_48d_partly_cloudy_puresky'),('aula','small_hangar_01'),('malam','qwantani_night_puresky')):
    a=hdr(f'{S}/{n}.hdr');h,w,_=a.shape;a=np.minimum(a,np.percentile(a,99.7)) # matahari ditangani lampu terarah
    a=a[:h//64*64,:w//128*128].reshape(64,h//64,128,w//128,3).mean((1,3));a/=a.mean();m=a.max(2);e=np.ceil(np.log2(np.maximum(m,1e-6)));b=np.concatenate([np.clip(a/np.exp2(e)[...,None]*255,0,255),e[...,None]+128],2).astype('uint8')
    E[k]=base64.b64encode(b.tobytes()).decode();print(k,'horizon',a[30:33].mean((0,1)).round(2),'atas',a[:10].mean((0,1)).round(2))
open(P+'/env.js','w').write('// Cahaya sekitar 128x64 RGBE dari Poly Haven (CC0)\nwindow.BMEnv='+json.dumps(E)+';\n')
for k,n,w in(('siang','kloofendal_48d_partly_cloudy_puresky',4096),('malam','qwantani_night_puresky',2048)):
    i=Image.open(f'{S}/{n}.jpg').convert('RGB');i=i.crop((0,0,i.width,int(i.height*.53))).resize((w,int(w*.265)),Image.LANCZOS);i.save(f'{P}/tex/langit_{k}.jpg',quality=82);a=np.asarray(i);print(k,i.size,'horizon',a[int(w*.24):int(w*.25)].mean((0,1)))
