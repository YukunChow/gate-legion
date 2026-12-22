"""拼装新怪物：现有素材 + 简单部件，共用一张 kit 贴图，导出成顶点动画。
用法：GL_WORK=… Blender -b --factory-startup -P monsters.py -- atlas|<怪物名…>|all|face
face 只渲染界面头像；atlas 只重做贴图"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from vat import *
K=DL+'x_sci-fi_essentials_kit_models/glTF/'; MB=DL+'x_animated_mech_pack_-_march_2021/Animated Mech Pack - March 2021/Blends/'; MT=DL+'x_animated_mech_pack_-_march_2021/Animated Mech Pack - March 2021/Textures/'
D=math.radians
# ---------------------------------------------------------------- 贴图：1024 拼图。左下甲虫、右下甲兽、左上步行机、右上放小块
Q={'foe':(0,0,.5),'big':(.5,0,.5),'leela':(0,.5,.5),'gold':(.5,.5,.25),'plate':(.75,.5,.25),'dark':(.5,.75,.25)}
#      颜色(sRGB)         粗糙 金属  自发光(sRGB)
SW={'DARK':((.17,.17,.19),.38,.85,None),'RED':((.62,.09,.08),.34,.5,None),'HOT':((1,.36,.12),.4,0,(1,.36,.10)),'EGG':((.75,.25,.06),.24,0,(.62,.27,.05)),'CORE':((.9,.45,.1),.22,0,(.80,.42,.09)),'STEEL':((.45,.47,.5),.35,.9,None),'GOLD':((1,.72,.2),.3,.8,None),'BONE':((.08,.08,.09),.6,.4,None)}
SK=list(SW)
def swuv(k): i=SK.index(k); return .75+(i%4+.5)/16,.75+(i//4+.5)/16
def rd(p):
    im=bpy.data.images.load(p); im.colorspace_settings.name='Non-Color'; w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h,w,4)
def to(a,n):
    while a.shape[0]>n: a=(a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4
    return a
def atlas():
    out={k:np.zeros((1024,1024,4),np.float32) for k in('col','emit','orm','nrm')}; out['nrm'][:]=(.5,.5,1,1); out['orm'][:]=(1,.5,.4,1)
    def put(q,**m):
        u,v,s=Q[q]; n=int(1024*s); x,y=int(u*1024),int(v*1024)
        for k,a in m.items(): out[k][y:y+n,x:x+n]=to(a,n)
    T=lambda n:rd(SP+'/tex/'+n+'.png')
    foe={k:T('foe_'+k) for k in('col','emit','orm','nrm')}; put('foe',**foe); put('big',**{k:T('brute_'+k) for k in('col','emit','orm','nrm')})
    dk={k:v.copy() for k,v in foe.items()}; dk['col'][...,:3]*=.62; put('dark',**dk)
    g=foe['col'].copy(); mx=g[...,:3].max(-1); red=(g[...,0]>.3)&(g[...,1]<g[...,0]*.35); g[...,:3]=np.where(red[...,None],np.array((1,.70,.14))*np.clip(mx[...,None]*1.45,0,1),g[...,:3]); put('gold',**{**foe,'col':g})
    p={k:T('brute_'+k) for k in('col','emit','orm','nrm')}; c=p['col']; mx=c[...,:3].max(-1); red=(c[...,0]>.25)&(c[...,1]<c[...,0]*.4); c[...,:3]=np.where(red[...,None],np.array((.50,.54,.60))*np.clip(mx[...,None]*1.1,0,1),c[...,:3]*.8); put('plate',**p) # 盾牌：钢灰，和红色虫群区分开
    a=to(rd(MT+'Leela_Texture.png'),1024); mx=a[...,:3].max(-1); mn=a[...,:3].min(-1); s=(mx-mn)/(mx+1e-6); lit=(s<.18)&(mx>.5); org=(s>.6)&(mx>.45); v=mx[...,None]
    a[...,:3]=np.where(lit[...,None],np.array((.80,.075,.07))*v*1.05,np.where(org[...,None],np.array((1,.36,.08))*v*.8,a[...,:3]*.7)); o=np.ones_like(a); o[...,1]=.45; o[...,2]=.45; put('leela',col=a,orm=o)
    for i,k in enumerate(SK):
        c,r,m,e=SW[k]; x,y=768+(i%4)*64,768+(i//4)*64; out['col'][y:y+64,x:x+64,:3]=c; out['orm'][y:y+64,x:x+64,:3]=(1,r,m)
        if e: out['emit'][y:y+64,x:x+64,:3]=e
    for k,a in out.items(): save(a,'kit_'+k)
    print('## atlas ok')
def material():
    m=bpy.data.materials.new('kit'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    def t(n,cs): x=nt.nodes.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(SP+'/tex/kit_'+n+'.png',check_existing=True); x.image.colorspace_settings.name=cs; return x.outputs[0]
    nt.links.new(t('col','sRGB'),b.inputs['Base Color']); nt.links.new(t('emit','sRGB'),b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.3
    s=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t('orm','Non-Color'),s.inputs[0]); nt.links.new(s.outputs[1],b.inputs['Roughness']); nt.links.new(s.outputs[2],b.inputs['Metallic'])
    k=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t('nrm','Non-Color'),k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal']); return m
# ---------------------------------------------------------------- 部件
class Pc:
    """follow=(骨架, 骨头名)：硬连在骨头上；tag 供盾牌单独显隐；spin=(圆心, 每个循环转多少度)"""
    def __init__(s,o,follow=None,tag='',spin=None): s.o=o; s.f=follow; s.tag=tag; s.spin=spin
PC=[]
def piece(o,skin,follow=None,ratio=1,tag='',spin=None):
    me=o.data; uv=me.uv_layers.active or me.uv_layers.new(name='UVMap'); a=np.empty(len(me.loops)*2,np.float32); uv.data.foreach_get('uv',a); a=a.reshape(-1,2)
    if skin in Q: u,v,s=Q[skin]; a=np.clip(a,.004,.996)*s+np.array((u,v))
    else: a[:]=swuv(skin)
    uv.data.foreach_set('uv',a.astype(np.float32).ravel())
    if ratio<1:
        m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio
        while o.modifiers[0]!=m: bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_move_to_index(modifier=m.name,index=0)
    PC.append(Pc(o,follow,tag,spin)); return o
def act(arm,a):
    arm.animation_data_create()
    for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
    arm.animation_data.action=a
    try: arm.animation_data.action_slot=a.slots[0]
    except Exception: pass
def rig(n,clip,keep=''):
    """载入带骨架的敌人，返回 (网格字典, 骨架, 全部对象)"""
    n0=set(bpy.data.actions); obs=load(K+n+'.gltf')
    for o in [o for o in obs if o.name.startswith('Icosphere')]: obs.remove(o); bpy.data.objects.remove(o)
    arm=[o for o in obs if o.type=='ARMATURE'][0]; act(arm,[a for a in bpy.data.actions if a not in n0 and a.name.split('.')[0]==clip][0])
    for o in [o for o in obs if o.type=='MESH' and keep and keep not in o.name]: obs.remove(o); bpy.data.objects.remove(o)
    bpy.context.view_layer.update(); return {('body' if 'Body' in o.name or 'Drone' in o.name else 'legs'):o for o in obs if o.type=='MESH'},arm,obs
def leela():
    with bpy.data.libraries.load(MB+'Leela.blend') as(a,b): b.objects=[n for n in a.objects if n in('Leela','RobotArmature')]; b.actions=['Walk']
    obs=[o for o in b.objects]
    for o in obs: bpy.context.scene.collection.objects.link(o)
    arm=[o for o in obs if o.type=='ARMATURE'][0]; act(arm,b.actions[0]); bpy.context.view_layer.update(); return [o for o in obs if o.type=='MESH'][0],arm,obs
def fit(obs,size,loc=(0,0,0),rot=(0,0,0),axis=None,scl=(1,1,1)):
    lo,hi=bounds(obs); d=hi-lo; s=size/(max(d) if axis is None else d[axis]); c=(lo+hi)/2; a,b=[bpy.data.objects.new('g',None) for _ in'ab']
    for e in(a,b): bpy.context.scene.collection.objects.link(e)
    for o in obs:
        if o.parent is None or o.parent not in obs: o.parent=a
    a.scale=(s,)*3; a.location=-c*s; a.parent=b; b.location=loc; b.rotation_euler=[D(r) for r in rot]; b.scale=scl; bpy.context.view_layer.update(); return b
def sharp(o,deg=40): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.shade_smooth_by_angle(angle=D(deg)); return o
def spike(r,h,base,d,r2=0,v=6):
    d=Vector(d).normalized(); bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r2,depth=h,location=Vector(base)+d*h/2,rotation=d.to_track_quat('Z','Y').to_euler()); return sharp(bpy.context.object)
def tube(r,h,loc,rot,v=12): bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=h,location=loc,rotation=[D(x) for x in rot]); return sharp(bpy.context.object)
def ball(r,loc,seg=10): bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=max(5,seg//2+1),radius=r,location=loc); return sharp(bpy.context.object,180)
def ring(R,r,loc,rot=(0,0,0),quat=None,seg=20,ms=5): bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=loc,rotation=quat.to_euler() if quat else [D(x) for x in rot],major_segments=seg,minor_segments=ms); return sharp(bpy.context.object,180)
def box(sz,loc,rot=(0,0,0)): bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=[D(x) for x in rot]); o=bpy.context.object; o.scale=sz; return o
# ---------------------------------------------------------------- 八只怪。正面朝 -Y，单位大致是米；返回 (动作帧区间, 帧数, 最终缩放, 是否贴地)
def ant():
    m,a,obs=rig('Enemy_QuadShell','Run','Legs'); fit(obs,1.2,(0,0,.28)); piece(m['legs'],'dark',ratio=.045); F=(a,'Body')
    t,_,o2=rig('Enemy_Trilobite','Walk','Body'); fit(o2,.62,(0,.04,.40),(10,0,0)); piece(t['body'],'big',F,.035)
    h,_,o3=rig('Enemy_QuadShell','Run','Body'); fit(o3,.42,(0,-.28,.36),(8,0,0)); piece(h['body'],'foe',F,.05); return (0,16),10,.95,True
def bomber():
    m,a,obs=rig('Enemy_QuadShell','Run'); fit(obs,2.3,(0,0,.6)); piece(m['legs'],'dark',ratio=.085); piece(m['body'],'foe',ratio=.11); F=(a,'Body'); c=(0,.35,1.28)
    piece(ball(.52,c,14),'CORE',F)
    for r in((0,0,0),(90,0,45),(90,0,-45)): piece(ring(.55,.075,c,r,seg=16,ms=4),'DARK',F)
    piece(spike(.2,.22,(0,.35,1.78),(0,0,1),.12,8),'RED',F); return (0,16),12,.80,True
def shield():
    m,a,obs=rig('Enemy_QuadShell','Walk'); fit(obs,2.7,(0,.75,.7)); piece(m['legs'],'foe',ratio=.09); piece(m['body'],'foe',ratio=.13); F=(a,'Body')
    b=bpy.data.objects.new('sh',None); bpy.context.scene.collection.objects.link(b); t,_,o2=rig('Enemy_Trilobite','Walk','Body'); fit(o2,2.0,(0,0,0),axis=0).parent=b; S=[(t['body'],'plate',.12)]
    for y in(-.36,0,.36): S.append((box((.62,.07,.05),(0,y*.86+.02,.2)),'HOT',1))
    S.append((ring(1.02,.07,(0,0,.02),seg=28,ms=4),'RED',1)); S.append((ring(.80,.035,(0,0,.17),seg=28,ms=4),'HOT',1))
    for q in range(0,360,45): S.append((box((.2,.3,.2),(math.cos(D(q+22.5))*1.03,math.sin(D(q+22.5))*1.03,.03),(0,0,q+22.5)),'DARK',1))
    for o,_,_ in S[1:]: o.parent=b
    b.rotation_euler=(D(72),0,0); b.location=(0,-.62,1.12); bpy.context.view_layer.update()
    for o,k,r in S: piece(o,k,F,r,'shield')
    for s in(-1,1): piece(spike(.1,1.0,(s*.45,.3,.9),(0,-1,.1),.1,6),'DARK',F,tag='shield')
    return (0,None),12,1.06,True
def ram():
    m,a,obs=rig('Enemy_Trilobite','Run','Legs'); fit(obs,2.3,(0,.25,.85),axis=0); piece(m['legs'],'big',ratio=.2); F=(a,'Body')
    h,_,o2=rig('Enemy_QuadShell','Run','Body'); fit(o2,2.5,(0,-.1,1.55),(14,0,0),scl=(.9,1.25,.95)); piece(h['body'],'foe',F,.32)
    for s in(-1,1):
        d=Vector((s*.16,-1,-.06)).normalized(); p=Vector((s*.55,-1.0,1.28)); piece(spike(.24,1.05,p,d,.13,8),'DARK',F); piece(spike(.14,.8,p+d*1.05,d,0,8),'HOT',F); piece(ring(.17,.05,p+d*1.04,quat=d.to_track_quat('Z','Y'),seg=12,ms=4),'RED',F)
    for i in range(4): piece(spike(.15,.62,(0,-.45+i*.48,2.2-i*.12),(0,.75,1)),'DARK',F)
    return (0,20),12,1.08,True
def mortar():
    o,a,obs=leela(); fit(obs,3.0,(0,0,1.5),axis=2); piece(o,'leela'); F=(a,'Chest')
    for s in(-1,1):
        piece(tube(.27,1.75,(s*.78,.12,2.45),(32,0,0)),'DARK',F); piece(tube(.32,.34,(s*.78,-.31,3.13),(32,0,0)),'RED',F); piece(tube(.2,.1,(s*.78,-.41,3.28),(32,0,0)),'HOT',F)
        piece(tube(.34,.42,(s*.78,.44,1.93),(32,0,0)),'RED',F); piece(tube(.13,.6,(s*.48,.15,2.35),(0,90,0),8),'DARK',F)
    return (0,25),12,1.02,True
def brood():
    m,a,obs=rig('Enemy_QuadShell','Walk'); fit(obs,3.0,(0,-.35,.75)); piece(m['legs'],'dark',ratio=.1); piece(m['body'],'foe',ratio=.17); F=(a,'Body'); c=Vector((0,1.15,1.55))
    e,_,o2=rig('Enemy_EyeDrone','Idle'); fit(o2,2.0,c,(35,0,180)); piece(e['body'],'dark',F,.17)
    for q,el,r in[(-66,30,.27),(-30,50,.31),(8,30,.29),(46,46,.31),(78,24,.26),(-92,4,.24),(98,2,.24),(-4,74,.33),(-80,62,.25),(96,60,.25)]:
        d=Vector((math.sin(D(q))*math.cos(D(el)),-math.cos(D(q))*math.cos(D(el)),math.sin(D(el)))); piece(ball(r,c+d*.98,9),'EGG',F); piece(ring(r,r*.24,c+d*.95,quat=d.to_track_quat('Z','Y'),seg=10,ms=4),'DARK',F)
    return (0,None),12,1.02,True
def eye():
    m,a,obs=rig('Enemy_EyeDrone','Idle'); c=Vector((0,0,0)); fit(obs,1.5,c); piece(m['body'],'foe',ratio=.24); F=(a,'Body'); S=(c,45)
    piece(ring(1.25,.1,c,seg=40),'DARK',F,spin=S); piece(ring(1.25,.045,(0,0,.1),seg=40,ms=4),'HOT',F,spin=S)
    for q in range(0,360,45):
        x,y=math.cos(D(q+22.5)),math.sin(D(q+22.5)); piece(spike(.14,.55,(x*1.25,y*1.25,0),(x,y,.12)),'RED',F,spin=S)
    for x,h in((-.42,.8),(0,1.35),(.42,.8)): b=Vector((x,.25,.57-abs(x)*.2)); d=Vector((x*.35,.28,1)).normalized(); piece(spike(.09,h,b,d,.03),'DARK',F); piece(spike(.05,.24,b+d*h,d,.02),'HOT',F)
    for s in(-1,1): piece(spike(.12,.9,(s*.3,.1,-.6),(s*.25,.2,-1)),'DARK',F)
    piece(spike(.15,1.15,(0,.15,-.65),(0,.2,-1)),'DARK',F); return (0,80),12,.86,False
def gold():
    m,a,obs=rig('Enemy_QuadShell','Run'); fit(obs,2.2,(0,0,.6)); piece(m['legs'],'gold',ratio=.1); piece(m['body'],'gold',ratio=.14); F=(a,'Body')
    z=1.02 # 背上的补给箱：深色箱体，金色包边，发光锁扣
    piece(box((1.06,.70,.40),(0,.3,z)),'STEEL',F); piece(box((1.10,.74,.17),(0,.3,z+.29)),'DARK',F); piece(box((.98,.62,.08),(0,.3,z+.41)),'STEEL',F)
    for x in(-.40,.40): piece(box((.13,.78,.70),(x,.3,z+.11)),'GOLD',F)
    for y in(-.06,.66): piece(box((1.13,.06,.06),(0,y,z+.19)),'GOLD',F)
    piece(box((.24,.08,.22),(0,-.07,z+.17)),'GOLD',F); piece(box((.10,.05,.10),(0,-.12,z+.17)),'CORE',F)
    return (0,16),12,.86,True
MON=dict(ant=ant,bomber=bomber,shield=shield,ram=ram,mortar=mortar,brood=brood,eye=eye,gold=gold)
# ---------------------------------------------------------------- 导出
def grab(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); M=np.array(e.matrix_world,np.float64); n=len(me.vertices); co=np.empty(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    ln=np.empty(len(me.loops)*3,np.float32); me.corner_normals.foreach_get('vector',ln); ln=ln.reshape(-1,3)@np.linalg.inv(M[:3,:3]); ln/=np.linalg.norm(ln,axis=1,keepdims=True)+1e-9
    lv=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv); uv=np.empty(len(me.loops)*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); tri=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('loops',tri)
    if np.linalg.det(M[:3,:3])<0: tri=tri.reshape(-1,3)[:,::-1].ravel()
    e.to_mesh_clear(); return co,ln,lv,uv.reshape(-1,2),tri
def bone(f): return np.array(f[0].matrix_world@f[0].pose.bones[f[1]].matrix,np.float64)
def export(name,rng,nf,scale,ground):
    sc=bpy.context.scene; a0,a1=rng
    if a1 is None: a1=max((p.f[0].animation_data.action.frame_range[1] for p in PC if p.f),default=20)
    sc.frame_set(0); base=[grab(p.o) for p in PC]; b0=[np.linalg.inv(bone(p.f)) if p.f else None for p in PC]; reps=[]; idx=[]; uvs=[]; tag=[]; off=0
    for p,(co,ln,lv,uv,tri) in zip(PC,base):
        key={}; rm=np.empty(len(lv),np.int32); rp=[]; qn=np.round(ln*16).astype(int); qu=np.round(uv*4096).astype(int)
        for i in range(len(lv)):
            k=(lv[i],*qn[i],*qu[i]); j=key.get(k)
            if j is None: j=len(rp); key[k]=j; rp.append(i)
            rm[i]=j
        rp=np.array(rp); reps.append(rp); idx.append(rm[tri]+off); uvs.append(uv[rp]); tag+=[p.tag]*len(rp); off+=len(rp)
    tag=np.array(tag); P=[];N=[]
    for i in range(nf):
        t=a0+(a1-a0)*i/nf; sc.frame_set(int(t),subframe=t-int(t)); cs=[];ns=[]
        for p,b,ib,rp in zip(PC,base,b0,reps):
            co,ln,lv=(grab(p.o) if not p.f else b)[:3]; c=co[lv[rp]]; n=ln[rp]
            if p.f:
                if p.spin: q=np.array(Matrix.Rotation(D(p.spin[1]*i/nf),3,'Z')); o=np.array(p.spin[0]); c=(c-o)@q.T+o; n=n@q.T
                M=bone(p.f)@ib; c=c@M[:3,:3].T+M[:3,3]; n=n@np.linalg.inv(M[:3,:3]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
            cs.append(c); ns.append(n)
        P.append(np.concatenate(cs)); N.append(np.concatenate(ns))
    P=np.stack(P).astype(np.float32); N=np.stack(N).astype(np.float32)
    if ground: P[...,2]-=P[...,2].min((1),keepdims=True).mean()
    P*=scale; conv=lambda a:np.stack([a[...,0],a[...,2],-a[...,1]],-1); P=conv(P); N=conv(N); dur=float((a1-a0)/24); clips=dict(run=dict(start=0,count=nf,dur=dur))
    if (tag=='shield').any(): # 盾碎后的样子，以及飞出去的盾牌本身
        s=tag=='shield'; B=P.copy(); B[:,s]=(0,.6,0); L=P[:1].copy(); c=L[:,s].mean(1); L[:,s]-=c; L[:,~s]=0; P=np.concatenate([P,B,L]); N=np.concatenate([N,N,N[:1]]); clips.update(bare=dict(start=nf,count=nf,dur=dur),plate=dict(start=nf*2,count=1,dur=1))
    F,V=P.shape[:2]; W=2048; tot=F*V; H=int(np.ceil(tot/W)); pos=np.zeros((W*H,4),np.float16); pos[:tot,:3]=P.reshape(-1,3); nr=np.zeros((W*H,4),np.uint8); nr[:tot,:3]=np.clip(np.round((N.reshape(-1,3)*.5+.5)*255),0,255)
    u=np.concatenate(uvs).astype(np.float32); u[:,1]=1-u[:,1]; idx=np.concatenate(idx); lo=P.min((0,1)); hi=P.max((0,1)); hd=dict(verts=V,tris=len(idx)//3,frames=F,w=W,h=H,clips=clips,min=[float(x) for x in lo],max=[float(x) for x in hi]); js=json.dumps(hd).encode(); js+=b' '*((4-len(js)%4)%4)
    raw=np.array([len(js)],np.uint32).tobytes()+js+u.tobytes()+idx.astype(np.uint32).tobytes()+pos.tobytes()+nr.tobytes(); import gzip
    f=ASSET+'models/'+name+'.vat'; open(f,'wb').write(gzip.compress(raw,9,mtime=0)); print('## VAT',name,'V',V,'T',len(idx)//3,'F',F,[round(float(x),2) for x in lo],[round(float(x),2) for x in hi],'KB',round(os.path.getsize(f)/1024))
# ---------------------------------------------------------------- 界面头像
def old(n,skin,frame=4):
    m,a,obs=rig(*n); fit(obs,2.3)
    for o in m.values(): piece(o,skin)
    return None
OLD=dict(crawler=lambda:old(('Enemy_QuadShell','Run'),'foe'),drone=lambda:old(('Enemy_EyeDrone','Idle'),'foe'),brute=lambda:old(('Enemy_Trilobite','Walk'),'big'))
def face(name):
    s=bpy.context.scene; s.frame_set(5); m=material(); bpy.context.view_layer.update()
    for p in PC:
        p.o.data.materials.clear(); p.o.data.materials.append(m); p.o.data.polygons.foreach_set('material_index',[0]*len(p.o.data.polygons))
        for x in list(p.o.modifiers):
            if x.type=='DECIMATE': p.o.modifiers.remove(x)
    world((.6,.68,.85),1.1); sun((D(40),0,D(-34)),7); sun((D(-58),0,D(24)),3,(1,.42,.3)); lo,hi=bounds([p.o for p in PC]); c=(lo+hi)/2; el=D(24); az=D(24 if name!='shield' else 40); d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); o=cam(c+d*12,c,62)
    from bpy_extras.object_utils import world_to_camera_view as wc
    s.render.resolution_x=s.render.resolution_y=256; dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for p in PC: ev=p.o.evaluated_get(dg); me=ev.to_mesh(); pts+=[ev.matrix_world@v.co for v in me.vertices][::5]; ev.to_mesh_clear()
    for _ in range(8):
        bpy.context.view_layer.update(); q=[wc(s,o,x) for x in pts]; x0,x1=min(p.x for p in q),max(p.x for p in q); y0,y1=min(p.y for p in q),max(p.y for p in q); k=max(x1-x0,y1-y0)/.88; dist=(o.location-c).length; fw=36/62*dist; c=c+o.matrix_world.to_3x3()@Vector((((x0+x1)/2-.5)*fw,((y0+y1)/2-.5)*fw,0)); o.location=c+d*dist*k
    import common,inspect; exec(inspect.getsource(common.render).replace("'AgX'","'Khronos PBR Neutral'").replace("s.view_settings.look='AgX - Medium High Contrast'","s.view_settings.look='None'"),globals()); os.makedirs(OUT,exist_ok=True); render(OUT+'face_'+name+'.png',256,256,samples=64,transparent=True); print('## face',name)
if __name__=='__main__':
    A=sys.argv[sys.argv.index('--')+1:]; reset()
    if 'atlas' in A or 'all' in A: atlas()
    for n in(MON if 'all' in A else [a for a in A if a in MON]):
        reset(); PC.clear(); r=MON[n](); export(n,*r)
    if 'face' in A:
        for n,f in {**OLD,**MON}.items(): reset(); PC.clear(); f(); face(n)
