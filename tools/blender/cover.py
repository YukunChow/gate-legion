import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *; from trooper import *; import random
A=ROOT+'/public/assets/models/'; MB=DL+'x_animated_mech_pack_-_march_2021/Animated Mech Pack - March 2021/Blends/'
draft='draft' in sys.argv; random.seed(4)
def act(r,n):
    r.animation_data_create(); r.animation_data.action=bpy.data.actions[n]
    try: r.animation_data.action_slot=bpy.data.actions[n].slots[0]
    except Exception: pass
def snap(o,frame,name):
    bpy.context.scene.frame_set(int(frame)); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg); me.name=name; me.transform(o.matrix_world); return me
def put(me,loc,rz=0,s=1):
    o=bpy.data.objects.new(me.name,me); o.location=loc; o.rotation_euler=(0,0,rz); o.scale=(s,)*3; bpy.context.scene.collection.objects.link(o); return o
def emis(name,c,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; N.clear(); e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(*c,1); e.inputs[1].default_value=s; out=N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],out.inputs[0]); return m
reset()
# ---- 英雄（高模）
M=mats('legion'); r,m=rig(); undersuit(m,M['rub'],True); k=Kit(M,True); ps=armor(k,False); attach(ps,r); g=rifle(M,True); setup_pose(r,g); bpy.context.scene.frame_set(4)
hero=ps+[m,g]
# ---- 军团快照
def grab(blend):
    with bpy.data.libraries.load(SP+'/out/'+blend+'.blend') as (a,b): b.objects=[n for n in a.objects if n in('T','Rig')]
    ob=[o for o in b.objects if o]; 
    for o in ob: bpy.context.scene.collection.objects.link(o)
    T=[o for o in ob if o.type=='MESH'][0]; R=[o for o in ob if o.type=='ARMATURE'][0]; R.data.pose_position='POSE'; out=[]
    a=R.animation_data.action; f0,f1=a.frame_range
    for i in range(5): out.append(snap(T,f0+(f1-f0)*i/5,blend+str(i)))
    for o in ob: bpy.data.objects.remove(o)
    return out
TR=grab('trooper'); HV=grab('heavy')
with bpy.data.libraries.load(MB+'Mike.blend') as (a,b): b.objects=['Mike','RobotArmature']; b.actions=['Walk']
for o in b.objects: bpy.context.scene.collection.objects.link(o)
mo,ma=b.objects; act(ma,b.actions[0].name)
mm=bpy.data.materials.new('mech'); mm.use_nodes=True; bs=mm.node_tree.nodes['Principled BSDF']; t=mm.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(SP+'/tex/mech_col.png'); mm.node_tree.links.new(t.outputs[0],bs.inputs[0]); bs.inputs['Roughness'].default_value=.45; bs.inputs['Metallic'].default_value=.4
f0,f1=b.actions[0].frame_range; MC=[snap(mo,f0+(f1-f0)*q,'mech') for q in(.1,.55)]
for me in MC:
    me.materials.clear(); me.materials.append(mm); [setattr(p,'material_index',0) for p in me.polygons]
for o in(mo,ma): bpy.data.objects.remove(o)
lo=min(v.co.z for v in MC[0].vertices); hi=max(v.co.z for v in MC[0].vertices); ms=3.7/(hi-lo)
bpy.context.scene.frame_set(4)
# 编队
for row in range(9):
    y=1.5+row*1.45; n=(2,3,4,4,5,5,6,6,6)[row]
    for i in range(n):
        x=(i-(n-1)/2)*1.18+random.uniform(-.14,.14)+(0 if n>1 else 0)
        if row==0: x=(-1.02,1.12)[i]
        if abs(x)>5: continue
        hv=row in(1,3) and i in(0,n-1); me=random.choice(HV if hv else TR); put(me,(x,y+random.uniform(-.2,.2),0),random.uniform(-.08,.08),1.16 if hv else 1.0)
put(MC[0],(-2.35,4.6,0),.12,ms); put(MC[1],(2.75,6.4,0),-.14,ms)
# ---- 巨门
gm=mk('gm',(.10,.115,.14),.42,.7,(.45,.47,.5),.7,bevel=.04); ga=mk('ga',(1.,.27,.02),.45,.05,(.25,.24,.24),.8,bevel=.03); gl=emis('gl',(.10,.62,1.),22)
def bx(c,h,mt,b=.08,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=2,location=c,rotation=rot); o=bpy.context.object; o.scale=h; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(mt)
    if b: q=o.modifiers.new('b','BEVEL'); q.width=b; q.segments=2
    return o
GY=19; W=4.0; Hh=10.4
for s in(-1,1):
    bx((s*(W+1),GY,Hh/2),(1.0,1.3,Hh/2),gm); bx((s*(W+1.35),GY-.5,Hh*.30),(1.15,1.5,Hh*.16),gm); bx((s*(W+1),GY-1.36,Hh*.62),(.55,.12,2.2),ga,.04); bx((s*(W-.02),GY-.9,Hh/2-.3),(.06,.12,Hh/2-.6),gl,0); bx((s*(W+1.95),GY-1.45,Hh*.30),(.10,.1,1.5),gl,0)
    bx((s*(W-.6),GY,Hh-.9),(1.2,1.1,.45),gm,.08,(0,s*.78,0)); bx((s*(W+1),GY,Hh+.8),(1.3,1.5,.5),ga)
    bx((s*(W+1.6),GY-.3,.7),(2.0,2.0,.7),gm)
bx((0,GY,Hh+.35),(W+1.2,1.2,.85),gm); bx((0,GY-1.26,Hh+.35),(2.6,.12,.42),gm); bx((0,GY-1.40,Hh+.35),(2.2,.04,.13),gl,0); bx((0,GY-.9,Hh-.55),(W-1.2,.12,.05),gl,0)
# 传送光幕
bpy.ops.mesh.primitive_plane_add(size=2,location=(0,GY+.2,Hh/2),rotation=(math.pi/2,0,0)); p=bpy.context.object; p.scale=(W,Hh/2,1)
pm=bpy.data.materials.new('portal'); pm.use_nodes=True; N=pm.node_tree.nodes; L=pm.node_tree.links; N.clear(); out=N.new('ShaderNodeOutputMaterial'); em=N.new('ShaderNodeEmission'); tc=N.new('ShaderNodeTexCoord'); no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2.2; no.inputs['Detail'].default_value=8; no.inputs['Distortion'].default_value=1.6; L.new(tc.outputs['Object'],no.inputs[0]); cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.36; cr.color_ramp.elements[0].color=(.002,.05,.20,1); cr.color_ramp.elements[1].position=.78; cr.color_ramp.elements[1].color=(.10,.62,1,1); L.new(no.outputs[0],cr.inputs[0]); L.new(cr.outputs[0],em.inputs[0]); gr=N.new('ShaderNodeTexGradient'); gr.gradient_type='SPHERICAL'; mpg=N.new('ShaderNodeMapping'); mpg.inputs['Location'].default_value=(0,.28,0); mpg.inputs['Scale'].default_value=(.75,.75,.75); L.new(tc.outputs['Object'],mpg.inputs[0]); L.new(mpg.outputs[0],gr.inputs[0]); mrg=N.new('ShaderNodeMapRange'); mrg.inputs[3].default_value=.55; mrg.inputs[4].default_value=4.2; L.new(gr.outputs[0],mrg.inputs[0]); L.new(mrg.outputs[0],em.inputs[1]); L.new(em.outputs[0],out.inputs[0]); p.data.materials.append(pm)
# ---- 地面：湿润装甲板
bpy.ops.mesh.primitive_plane_add(size=2,location=(0,30,0)); f=bpy.context.object; f.scale=(8.4,60,1); fm=bpy.data.materials.new('fl'); fm.use_nodes=True; nt=fm.node_tree; b_=nt.nodes['Principled BSDF']; tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.119*1,.0595,1); nt.links.new(tc.outputs['Object'],mp.inputs[0])
geo=nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(geo.outputs['Position'],mp.inputs[0]); mp.inputs['Location'].default_value=(.5,0,0)
def ti(n,cs): x=nt.nodes.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(SP+'/tex/'+n+'.png'); x.image.colorspace_settings.name=cs; nt.links.new(mp.outputs[0],x.inputs[0]); return x
nt.links.new(ti('road1_col','sRGB').outputs[0],b_.inputs['Base Color']); wn=nt.nodes.new('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value=.9; wn.inputs['Detail'].default_value=5; nt.links.new(geo.outputs['Position'],wn.inputs[0]); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.42; mr.inputs[2].default_value=.6; mr.inputs[3].default_value=.07; mr.inputs[4].default_value=.6; nt.links.new(wn.outputs[0],mr.inputs[0]); nt.links.new(mr.outputs[0],b_.inputs['Roughness']); f.data.materials.append(fm)
# ---- 城市天际线
tw=sorted(load(A+'cityN.glb'),key=lambda o:o.name); tw=[o for o in tw if o.type=='MESH']; 
for mt in {s.material for o in tw for s in o.material_slots}: mt.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=2.2
for i in range(34):
    s=random.choice((-1,1)); d=random.uniform(24,95); x=s*random.uniform(7+d*.06,10+d*.30); o=random.choice(tw); q=put(o.data,(x,d,-34+random.uniform(-6,4)),random.choice((0,1.57,3.14)),random.uniform(1.0,1.45))
for o in tw: bpy.data.objects.remove(o)
# ---- 炮艇
gs=[o for o in load(A+'gunship.glb') if o.type=='MESH'][0]; gme=gs.data; gmx=gs.matrix_world.copy(); bpy.data.objects.remove(gs)
for loc,rz,ry,sc in(((-2.5,9,8.1),.25,.2,.42),((3.1,13,10.6),-.2,-.24,.46),((-.9,30,19.5),.1,.1,.6)):
    o=bpy.data.objects.new('gs',gme); o.location=loc; o.rotation_mode='XYZ'; o.rotation_euler=(gmx.to_euler().x-.12,ry,rz); o.scale=(sc,)*3; bpy.context.scene.collection.objects.link(o)
    for sx in(-1,1):
        l=bpy.data.lights.new('j','POINT'); l.energy=260; l.color=(.2,.65,1); l.shadow_soft_size=.3; q=bpy.data.objects.new('j',l); q.location=(loc[0]+sx*1.5,loc[1]+2.2,loc[2]); bpy.context.scene.collection.objects.link(q)
# ---- 前景虫群（背对镜头，红光剪影）
K=DL+'x_sci-fi_essentials_kit_models/glTF/'
def bug(n,frame,size,places,actn):
    obs=load(K+n+'.gltf'); ms_=[o for o in obs if o.type=='MESH' and not o.name.startswith('Icosphere')]; ar=[o for o in obs if o.type=='ARMATURE'][0]
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms_]; bpy.context.view_layer.objects.active=ms_[0]
    if len(ms_)>1: bpy.ops.object.join()
    o=ms_[0]; aa=[a.name for a in bpy.data.actions if a.name==actn or a.name.startswith(actn+'.')]; act(ar,aa[-1]); me=snap(o,frame,n); me.materials.clear()
    mt=bpy.data.materials.new('bug'); mt.use_nodes=True; nt=mt.node_tree; B=nt.nodes['Principled BSDF']
    def t(nm,cs): x=nt.nodes.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(SP+'/tex/'+nm+'.png',check_existing=True); x.image.colorspace_settings.name=cs; return x
    nt.links.new(t('foe_col','sRGB').outputs[0],B.inputs['Base Color']); nt.links.new(t('foe_emit','sRGB').outputs[0],B.inputs['Emission Color']); B.inputs['Emission Strength'].default_value=14; B.inputs['Roughness'].default_value=.35; B.inputs['Metallic'].default_value=.5
    me.materials.append(mt); [setattr(p,'material_index',0) for p in me.polygons]; xs=[v.co.x for v in me.vertices]; s=size/(max(xs)-min(xs)); zz=min(v.co.z for v in me.vertices)
    for x in obs:
        try: bpy.data.objects.remove(x)
        except Exception: pass
    for loc,rz,k_ in places: put(me,(loc[0],loc[1],loc[2]-zz*s*k_),rz,s*k_)
bug('Enemy_QuadShell',6,1.7,[((-.70,-1.45,0),2.65,.60),((1.00,-1.15,0),3.7,.62),((-1.45,.35,0),2.35,.7)],'Run')
bug('Enemy_EyeDrone',3,1.1,[((-1.12,.5,2.75),.35,.40),((1.40,1.1,3.35),-.4,.40)],'Idle')
# ---- 灯光 / 大气
world((.012,.028,.075),1.0); w=bpy.context.scene.world; nt=w.node_tree; bg=nt.nodes['Background']; tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); cr=nt.nodes.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=0; e[0].color=(.42,.12,.045,1); e[1].position=.62; e[1].color=(.006,.013,.045,1); x=e.new(.12); x.color=(.17,.075,.10,1); x=e.new(.28); x.color=(.025,.045,.12,1); nt.links.new(sp.outputs[2],cr.inputs[0]); nt.links.new(cr.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.5
def area(loc,tgt,e,c,s):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=c; l.size=s; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
area((3.6,-5.5,5.5),(0,0,1.2),620,(1,.80,.60),2.0); area((-5,-3,2.6),(0,.5,1.2),260,(1,.22,.12),2.2); area((0,14,8),(0,2,1),1900,(.16,.60,1),5); area((-4,-7,6),(0,5,2),500,(.65,.78,1),5)
v=bpy.data.materials.new('fog'); v.use_nodes=True; N=v.node_tree.nodes; N.clear(); vs=N.new('ShaderNodeVolumePrincipled'); vs.inputs['Density'].default_value=.006; vs.inputs['Anisotropy'].default_value=.45; o_=N.new('ShaderNodeOutputMaterial'); v.node_tree.links.new(vs.outputs[0],o_.inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=2,location=(0,40,20)); fb=bpy.context.object; fb.scale=(80,60,44); fb.data.materials.append(v)
# 火星
sm=emis('spk',(1,.20,.02),14); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.0065); s0=bpy.context.object; s0.data.materials.append(sm)
for i in range(190): o=put(s0.data,(random.uniform(-4,4),random.uniform(-3.5,8),random.uniform(.1,7)),0,random.uniform(.5,1.7)); o.scale.z*=random.uniform(1,4)
c=cam((.42,-4.75,.62),(.04,0,2.22),33); c.data.dof.use_dof=True; c.data.dof.focus_distance=4.7; c.data.dof.aperture_fstop=1.6
s=bpy.context.scene; s.cycles.volume_step_rate=2 if hasattr(s.cycles,'volume_step_rate') else 1
s.view_settings.exposure=.25
if draft: render(OUT+'cover_d.png',540,1170,samples=48)
else: render(OUT+'cover.png',1080,2340,samples=300)
