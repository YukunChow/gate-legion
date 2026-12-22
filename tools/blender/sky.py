import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
import numpy as np
for h,n,k,t in(('kloofendal_48d_partly_cloudy_puresky',1,1.15,(1.02,1.03,1.02)),('industrial_sunset_02_puresky',2,.62,(1.7,.78,.42)),('qwantani_night_puresky',3,.16,(.55,.62,1.35))):
    im=bpy.data.images.load(DL+'ph/'+h+'.hdr'); im.scale(2048,1024); a=np.empty(2048*1024*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(1024,2048,4)
    c=np.minimum(a[...,:3],30)*k*np.array(t,np.float32); c=c*(1+c/12)/(1+c); c=np.clip(c,0,1)**(1/2.2)*1.15; out=np.ones_like(a); out[...,:3]=np.clip(c,0,1)
    if n==3:
        r=np.random.RandomState(2); s=np.zeros((1024,2048),np.float32); ys=r.randint(540,1020,900); xs=r.randint(0,2048,900); s[ys,xs]=r.rand(900)**3; out[...,:3]=np.clip(out[...,:3]+s[...,None],0,1)
    o=bpy.data.images.new('o',2048,1024); o.colorspace_settings.name='Non-Color'; o.pixels.foreach_set(out.ravel()); o.filepath_raw=SP+f'/tex/sky{n}.png'; o.file_format='PNG'; o.save()
