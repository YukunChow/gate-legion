import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from vat import *
def readimg(p):
    im=bpy.data.images.load(p); w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return half(a.reshape(h,w,4),1024)
def hsv(a):
    r,g,b=a[...,0],a[...,1],a[...,2]; mx=a[...,:3].max(-1); mn=a[...,:3].min(-1); d=mx-mn+1e-9
    h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))/6; return h,np.where(mx>0,d/(mx+1e-9),0),mx
def half(a,n):
    while a.shape[0]>n: a=(a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4
    return a
def paint(a,mask,rgb,gain=1.4):
    v=a[...,:3].max(-1,keepdims=True); c=np.clip(np.array(rgb,np.float32)*v*gain,0,1); m=mask[...,None].astype(np.float32); a[...,:3]=a[...,:3]*(1-m)+c*m
CR=(.92,.10,.09)
T=DL+'x_sci-fi_essentials_kit_textures/Textures/'; MT=DL+'x_animated_mech_pack_-_march_2021/Animated Mech Pack - March 2021/Textures/'
def enemies():
    c=readimg(T+'T_Enemies_BaseColor.png'); e=readimg(T+'T_Enemies_Emissive.png'); o=readimg(T+'T_Enemies_ORM.png'); n=readimg(T+'T_Enemies_Normal.png')
    h,s,v=hsv(c); org=(s>.6)&(v>.7)&(h>.05)&(h<.16); lit=(s<.12)&(v>.55); 
    paint(c,lit,CR,1.12); d=(~lit)&(~org); c[...,:3]=np.where(d[...,None],c[...,:3]*.75,c[...,:3]); c[org,:3]=(.35,.08,.02)
    em=np.zeros_like(c); em[org,:3]=(1,.38,.06); em[e[...,0]>.4,:3]=(1,.16,.05); em[...,3]=1
    o[...,0]=o[...,0]; 
    for nme,a in(('foe_col',c),('foe_emit',em),('foe_orm',o),('foe_nrm',n)): save(half(a,1024),nme)
    c=readimg(T+'T_Enemies_Large_BaseColor.png'); e=readimg(T+'T_Enemies_Large_Emissive.png'); o=readimg(T+'T_Enemies_Large_ORM.png'); n=readimg(T+'T_Enemies_Large_Normal.png')
    h,s,v=hsv(c); org=(s>.6)&(v>.7)&(h>.05)&(h<.16); mid=(s<.2)&(v>.27)&(v<.5); lit=(s<.15)&(v>=.6)
    paint(c,mid,CR,1.75); c[...,:3]=np.where(lit[...,None],c[...,:3]*.55,c[...,:3]); em=np.zeros_like(c); em[org,:3]=(1,.38,.06); em[e[...,0]>.3,:3]=(1,.3,.06); em[...,3]=1
    for nme,a in(('brute_col',c),('brute_emit',em),('brute_orm',o),('brute_nrm',n)): save(half(a,1024),nme)
def mech(src,name,h0,h1,rgb,gain,dark=1.,og=None):
    c=readimg(MT+src+'_Texture.png'); h,s,v=hsv(c); m=(h>h0)&(h<h1)&(s>.12); o=(h>.04)&(h<.11)&(s>.55)&(v>.4); rest=(~m)&(~o); c[...,:3]=np.where(rest[...,None],c[...,:3]*dark,c[...,:3]); paint(c,m,rgb,gain)
    if og: paint(c,o,og,1.2)
    save(half(c,1024),name)
if __name__=='__main__':
    reset(); enemies(); mech('Mike','mech_col',.40,.62,(.86,.89,.93),1.35,.75,(1.,.42,.10)); mech('Stan','exec_col',.36,.52,CR,1.2,.6); mech('George','george_col',.28,.52,CR,1.15,.6)
    for n in['Mike','Stan','George','Leela']:
        reset(); bpy.ops.wm.open_mainfile(filepath=DL+'x_animated_mech_pack_-_march_2021/Animated Mech Pack - March 2021/Blends/'+n+'.blend')
        print('##',n,[(o.type,o.name,len(o.data.polygons) if o.type=='MESH' else '') for o in bpy.data.objects],[a.name for a in bpy.data.actions])
