import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from env import *
from mathutils import noise as mnoise
def M2(zone=1):
    glow={1:(.1,.8,1.),2:(1.,.35,.05),3:(.05,.7,1.)}[zone]
    return dict(main=mk('main',{1:(.62,.65,.69),2:(.30,.27,.26),3:(.16,.17,.22)}[zone],.55,.1,(.2,.21,.23),1.,bevel=.03,panel=0),acc=mk('acc',{1:(1.,.42,.02),2:(.95,.30,.02),3:(.75,.06,.35)}[zone],.5,.05,(.2,.2,.2),1.,bevel=.02),
      dark=mk('dark',(.07,.078,.09),.5,.6,(.3,.31,.33),.8,bevel=.02),rub=mk('rub',(.03,.032,.036),.8,.1,(.1,.1,.1),.3,bevel=.02),glow=mk('glow',(.02,.1,.12),.3,0,(.02,.1,.12),0,glow,1,0.),hot=mk('hot',(.1,.03,0),.3,0,(.1,.03,0),0,(1.,.18,.02),1,0.),warm=mk('warm',(.2,.18,.1),.3,0,(.1,.1,.1),0,(1.,.82,.5),1,0.))
def finish(parts,name,size,out,lod=None):
    for p in parts:
        for m in list(p.modifiers): p.modifiers.remove(m)
        p.vertex_groups.clear()
        while len(p.data.uv_layers): p.data.uv_layers.remove(p.data.uv_layers[0])
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.join(); o=bpy.context.object; o.name=name
    return o
def unwrap(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    if not len(o.data.uv_layers): o.data.uv_layers.new(name='uv')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
def outmat(tag,emit=True,nrm=False):
    m,nt,b=newmat(tag)
    def t(n,cs):
        x=nt.nodes.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(SP+'/tex/'+n+'.png'); x.image.colorspace_settings.name=cs; return x
    nt.links.new(t(tag+'_col','sRGB').outputs[0],b.inputs['Base Color'])
    if emit: nt.links.new(t(tag+'_emit','sRGB').outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1
    s=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t(tag+'_orm','Non-Color').outputs[0],s.inputs[0]); nt.links.new(s.outputs[1],b.inputs['Roughness']); nt.links.new(s.outputs[2],b.inputs['Metallic'])
    if nrm: k=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t(tag+'_nrm','Non-Color').outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal'])
    return m
def bakeout(objs,tag,size,file,nrm=False):
    """多个物体共用图集：排开后合并烘焙，再写回 UV"""
    origin=[o.location.copy() for o in objs]; x=0
    for o in objs: lo,hi=bounds([o]); o.location.x+=x-lo.x; x+=hi.x-lo.x+6
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        if not len(o.data.uv_layers): o.data.uv_layers.new(name='uv')
        o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    dups=[]
    for o in objs: d=o.copy(); d.data=o.data.copy(); bpy.context.scene.collection.objects.link(d); dups.append(d); o.hide_render=True
    bpy.ops.object.select_all(action='DESELECT'); [d.select_set(True) for d in dups]; bpy.context.view_layer.objects.active=dups[0]; bpy.ops.object.join(); j=bpy.context.object
    # 合并后同名材质去重
    im=bake(j,size,tag,normal=nrm); save(im['col'],tag+'_col'); save(im['emit'],tag+'_emit'); orm=np.ones_like(im['rough']); orm[...,1]=im['rough'][...,0]; orm[...,2]=im['metal'][...,0]; save(orm,tag+'_orm')
    if nrm: save(im['nrm'],tag+'_nrm')
    bpy.data.objects.remove(j); m=outmat(tag,True,nrm)
    bpy.ops.object.select_all(action='DESELECT')
    for o,l in zip(objs,origin): o.hide_render=False; o.location=l; o.data.materials.clear(); o.data.materials.append(m); o.select_set(True); [setattr(p,'material_index',0) for p in o.data.polygons]; print('##',o.name,'tris',len(o.data.polygons))
    bpy.ops.export_scene.gltf(filepath=ASSET+'models/'+file+'.glb',export_format='GLB',use_selection=True,export_image_format='WEBP',export_image_quality=84,export_yup=True,export_animations=False)
    print('## GLB',file,round(os.path.getsize(ASSET+'models/'+file+'.glb')/1e6,2))
B='x'
def bridge(zone):
    reset(); world(); M=M2(zone); objs=[]
    # 栏杆+边梁模块：长 8.4m（沿 Y），左右对称
    k=Kit(M,False); L=4.2
    for s in(1,-1):
        def P(pts): return [(x*s,y,z) for x,y,z in pts]
        k.hull(P([(4.2,-L,.0),(4.2,L,.0),(4.2,-L,.22),(4.2,L,.22),(4.75,-L,.30),(4.75,L,.30),(5.0,-L,.05),(5.0,L,.05),(4.9,-L,-.9),(4.9,L,-.9),(4.2,-L,-1.2),(4.2,L,-1.2)]),B,'main')
        k.hull(P([(4.99,-L,-.25),(4.99,L,-.25),(5.03,-L,-.28),(5.03,L,-.28),(5.03,-L,-.48),(5.03,L,-.48),(4.96,-L,-.5),(4.96,L,-.5)]),B,'acc')
        for i in range(4):
            y=-L+1.05+i*2.1; k.hull(P([(4.50,y-.07,.25),(4.50,y+.07,.25),(4.74,y-.07,.25),(4.74,y+.07,.25),(4.62,y-.05,.98),(4.62,y+.05,.98),(4.74,y-.05,.98),(4.74,y+.05,.98)]),B,'dark')
        k.hull(P([(4.56,-L,.92),(4.56,L,.92),(4.78,-L,.92),(4.78,L,.92),(4.58,-L,1.04),(4.58,L,1.04),(4.74,-L,1.06),(4.74,L,1.06)]),B,'main')
        k.box((4.66*s,0,.62),(.035,L,.035),B,'dark')
        k.hull(P([(4.545,-3.9,.955),(4.545,3.9,.955),(4.565,-3.9,.94),(4.565,3.9,.94),(4.565,-3.9,1.0),(4.565,3.9,1.0),(4.55,-3.9,1.0),(4.55,3.9,1.0)]),B,'glow')
        # 斜撑
        for y in(-2.1,2.1): k.hull(P([(4.9,y-.18,-.8),(4.9,y+.18,-.8),(4.4,y-.18,-2.0),(4.4,y+.18,-2.0),(4.1,y-.18,-2.0),(4.1,y+.18,-2.0),(4.2,y-.18,-1.0),(4.2,y+.18,-1.0)]),B,'dark')
    k.hull([(x,y,z) for x in(-4.3,4.3) for y in(-L,L) for z in(-1.1,-.04)],B,'rub'); objs.append(finish(k.parts,'rail',0,0))
    # 路灯
    k=Kit(M,False); k.cyl((4.95,0,0),(4.95,0,5.2),.10,.07,B,'dark',8); k.box((4.95,0,.5),(.16,.16,.5),B,'main'); k.box((4.95,0,1.12),(.13,.13,.05),B,'acc')
    k.hull([(4.98,-.08,5.1),(4.98,.08,5.1),(3.5,-.1,5.55),(3.5,.1,5.55),(4.98,-.08,5.3),(4.98,.08,5.3),(3.5,-.1,5.66),(3.5,.1,5.66)],B,'main'); k.box((3.75,0,5.50),(.42,.10,.03),B,'warm'); objs.append(finish(k.parts,'lamp',0,0))
    # 门式索塔
    k=Kit(M,False)
    for s in(1,-1):
        def P(pts): return [(x*s,y,z) for x,y,z in pts]
        k.hull(P([(5.1,-1.1,-14),(5.1,1.1,-14),(6.9,-1.1,-14),(6.9,1.1,-14),(5.1,-.7,3),(5.1,.7,3),(6.3,-.7,3),(6.3,.7,3)]),B,'main'); k.hull(P([(5.15,-.65,3),(5.15,.65,3),(6.25,-.65,3),(6.25,.65,3),(5.0,-.42,15),(5.0,.42,15),(5.75,-.42,15),(5.75,.42,15)]),B,'main')
        k.hull(P([(4.92,-.55,14.6),(4.92,.55,14.6),(5.9,-.55,14.6),(5.9,.55,14.6),(4.98,-.5,16.6),(4.98,.5,16.6),(5.8,-.5,16.6),(5.8,.5,16.6)]),B,'acc'); k.box((5.4*s,0,16.8),(.28,.36,.25),B,'dark')
        k.box((5.02*s,0,7.5),(.03,.12,4.),B,'glow'); k.box((5.65*s,0,2.95),(.75,.85,.22),B,'acc'); k.box((5.65*s,0,3.4),(.7,.78,.1),B,'dark')
        for y in(-.72,.72): k.box((5.7*s,y,1.2),(.28,.05,.5),B,'dark')
    k.hull([(x,y,z) for x in(-5.5,5.5) for y in(-.38,.38) for z in(12.2,13.4)],B,'main'); k.hull([(x,y,z) for x in(-3.4,3.4) for y in(-.46,.46) for z in(12.45,13.15)],B,'dark'); k.box((0,.48,12.8),(2.9,.02,.10),B,'glow'); k.box((0,-.48,12.8),(2.9,.02,.10),B,'glow')
    for s in(1,-1): k.hull([(s*4.9,-.3,11.2),(s*4.9,.3,11.2),(s*5.1,-.3,12.4),(s*5.1,.3,12.4),(s*3.6,-.3,12.4),(s*3.6,.3,12.4)],B,'acc')
    objs.append(finish(k.parts,'pylon',0,0))
    bakeout(objs,f'bridge{zone}',1024,f'bridge{zone}')
def props():
    reset(); world(); M=M2(1); M['main']=mk('main',(.10,.115,.14),.45,.6,(.45,.47,.5),1.,bevel=.02); objs=[]
    # 跃迁门框（单侧面板宽 4m，原点在底部中心）
    k=Kit(M,False)
    for s in(1,-1):
        k.hull([(x*s,y,z) for x,y,z in[(1.84,-.17,0),(1.84,.17,0),(2.08,-.17,0),(2.08,.17,0),(1.88,-.13,2.5),(1.88,.13,2.5),(2.06,-.13,2.5),(2.06,.13,2.5)]],B,'main'); k.hull([(x*s,y,z) for x,y,z in[(1.76,-.26,0),(1.76,.26,0),(2.10,-.26,0),(2.10,.26,0),(1.80,-.2,.42),(1.80,.2,.42),(2.08,-.2,.42),(2.08,.2,.42)]],B,'dark')
        k.hull([(x*s,y,z) for x,y,z in[(1.80,-.2,2.45),(1.80,.2,2.45),(2.10,-.2,2.3),(2.10,.2,2.3),(1.62,-.2,2.72),(1.62,.2,2.72),(2.10,-.2,2.86),(2.10,.2,2.86)]],B,'main')
        k.box((1.845*s,0,1.35),(.018,.05,.78),B,'glow')
    k.hull([(x*s,y,z) for s in(1,-1) for x,y,z in[(1.72,-.14,2.62),(1.72,.14,2.62),(1.95,-.14,2.86),(1.95,.14,2.86),(1.0,-.14,2.92),(1.0,.14,2.92),(1.0,-.14,2.64),(1.0,.14,2.64)]],B,'main')
    k.hull([(x*s,y,z) for s in(1,-1) for x,y,z in[(.92,-.2,2.66),(.92,.2,2.66),(.78,-.2,2.52),(.78,.2,2.52),(.92,-.2,3.0),(.92,.2,3.0),(.78,-.2,3.14),(.78,.2,3.14)]],B,'dark')
    k.box((0,0,2.63),(1.0,.05,.018),B,'glow'); objs.append(finish(k.parts,'gate',0,0))
    # 补给舱：六角空投舱
    k=Kit(M,False); n=8
    def ring(r,z,ry=None): return [(r*math.cos(2*math.pi*(i+.5)/n),r*math.sin(2*math.pi*(i+.5)/n),z) for i in range(n)]
    k.hull(ring(1.0,.0)+ring(1.08,.22)+ring(1.0,.36),B,'dark'); k.hull(ring(.90,.34)+ring(.98,.8)+ring(.98,1.7)+ring(.86,2.1),B,'main'); k.hull(ring(1.03,.86)+ring(1.03,1.02),B,'acc'); k.hull(ring(1.03,1.52)+ring(1.03,1.68),B,'acc'); k.hull(ring(.70,2.08)+ring(.55,2.42),B,'dark'); k.hull(ring(.40,2.40)+ring(.40,2.46),B,'glow')
    for i in range(4):
        a=2*math.pi*i/4+.785; c,s=math.cos(a),math.sin(a); k.hull([(c*r-s*w,s*r+c*w,z) for r,z in((.95,.0),(1.36,.0),(1.34,.18),(1.0,1.2)) for w in(-.09,.09)],B,'acc')
    for i in range(8):
        a=2*math.pi*i/8; c,s=math.cos(a),math.sin(a); r=.93; k.hull([(c*(r+d)-s*w,s*(r+d)+c*w,z) for d in(0,.03) for w in(-.12,.12) for z in(1.12,1.42)],B,'glow')
    objs.append(finish(k.parts,'pod',0,0))
    # 路障/油桶
    k=Kit(M,False); k.hull(ring(.42,0)+ring(.46,.1)+ring(.46,1.0)+ring(.42,1.1),B,'acc'); k.hull(ring(.48,.32)+ring(.48,.42),B,'dark'); k.hull(ring(.48,.70)+ring(.48,.80),B,'dark'); k.hull(ring(.2,1.08)+ring(.16,1.16),B,'hot'); objs.append(finish(k.parts,'barrel',0,0))
    bakeout(objs,'props',1024,'props',nrm=True)
def tower_mat(name,frame,glass,dens=(1.,1.),lit=.35,warm=(1.,.78,.45),cool=(.35,.8,1.),neon=False):
    m,nt,b=newmat(name); T=NT(nt); geo=T.n('NewGeometry'); tc=T.n('TexCoord'); sp=T.n('SeparateXYZ'); T.L.new(tc.outputs['Object'],sp.inputs[0]); no=T.n('SeparateXYZ'); T.L.new(geo.outputs['Normal'],no.inputs[0])
    ax=T.math('ABSOLUTE',no.outputs[0]); ay=T.math('ABSOLUTE',no.outputs[1]); az=T.math('ABSOLUTE',no.outputs[2]); side=T.math('GREATER_THAN',ax,ay)
    h=T.math('ADD',T.math('MULTIPLY',side,sp.outputs[1]),T.math('MULTIPLY',T.math('SUBTRACT',1,side),sp.outputs[0]))
    fx,fz=T.math('MULTIPLY',h,dens[0]),T.math('MULTIPLY',sp.outputs[2],dens[1]); ux,uz=T.math('FRACT',fx),T.math('FRACT',fz)
    win=T.math('MULTIPLY',T.band(ux,.5,.40,.03),T.band(uz,.52,.34,.03)); roof=T.math('GREATER_THAN',az,.5); win=T.math('MULTIPLY',win,T.math('SUBTRACT',1,roof))
    cell=T.n('CombineXYZ'); T.L.new(T.math('FLOOR',T.math('MULTIPLY',fx,.5)),cell.inputs[0]); T.L.new(T.math('FLOOR',fz),cell.inputs[1]); T.L.new(side,cell.inputs[2]); wn=T.n('TexWhiteNoise'); T.L.new(cell.outputs[0],wn.inputs[0]); r=wn.outputs[0]
    gl=T.mix(r,glass,tuple(min(1,c*2.2+.03) for c in glass)); n=T.n('TexNoise'); n.inputs['Scale'].default_value=.25; n.inputs['Detail'].default_value=8; T.L.new(tc.outputs['Object'],n.inputs[0])
    fr=T.mix(T.ramp(n.outputs[0],.35,.7),frame,tuple(c*.62 for c in frame)); ao=T.n('AmbientOcclusion'); ao.inputs['Distance'].default_value=2.; ao.samples=6; col=T.mix(win,fr,gl); col=T.mix(1.,col,T.ramp(ao.outputs['AO'],.2,.95,.35,1),'MULTIPLY')
    T.L.new(col,b.inputs['Base Color']); T.L.new(T.math('SUBTRACT',.75,T.math('MULTIPLY',win,.62)),b.inputs['Roughness']); T.L.new(T.math('MULTIPLY',win,.55),b.inputs['Metallic'])
    on=T.math('MULTIPLY',T.math('LESS_THAN',r,lit),win); T.L.new(T.mix(on,(0,0,0),T.mix(T.math('GREATER_THAN',wn.outputs[0],lit*.72),warm,cool)),b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1; return m
def towers(night):
    reset(); world(); tag='cityN' if night else 'cityD'; import random; random.seed(4)
    if night: fr=[(.10,.11,.16),(.08,.08,.13),(.13,.10,.17)]; gl=(.02,.03,.06); lit=.5; ga,gb=(1.,.06,.55),(.05,.75,1.)
    else: fr=[(.72,.74,.77),(.55,.60,.66),(.80,.78,.74)]; gl=(.06,.17,.28); lit=.05; ga,gb=(1.,.45,.05),(.1,.8,1.)
    A=[tower_mat(f't{i}',f,gl,d,lit) for i,(f,d) in enumerate(zip(fr,((.55,.42),(.38,.30),(.8,.36))))]
    M=dict(a=A[0],b=A[1],c=A[2],dark=mk('dk',(.10,.11,.13),.6,.4,(.3,.3,.32),.5,bevel=.1),acc=mk('ac',(.95,.36,.03) if not night else (.2,.05,.2),.5,0,(.3,.3,.3),.5,bevel=.1),g1=mk('g1',(.1,.1,.1),.3,0,(.1,.1,.1),0,ga,1,0),g2=mk('g2',(.1,.1,.1),.3,0,(.1,.1,.1),0,gb,1,0)); objs=[]
    def kk(): return Kit(M,False)
    def oct(w,d,c,z): return [(x,y,z) for x,y in((w-c,d),(w,d-c),(w,-d+c),(w-c,-d),(-w+c,-d),(-w,-d+c),(-w,d-c),(-w+c,d))]
    k=kk(); k.hull(oct(5,5,1.6,0)+oct(4.6,4.6,1.5,38),B,'a'); k.hull(oct(5.4,5.4,1.8,13)+oct(5.4,5.4,1.8,14.2),B,'dark'); k.hull(oct(5.05,5.05,1.7,26)+oct(5.05,5.05,1.7,27),B,'dark'); k.hull(oct(3.4,3.4,1.1,38)+oct(3.0,3.0,1.,46),B,'c'); k.hull(oct(3.6,3.6,1.2,46)+oct(1.2,1.2,.4,49.5),B,'dark'); k.cyl((0,0,49),(0,0,60),.28,.05,B,'dark',6)
    for z in(13.6,26.5,45.9): k.hull(oct(5.46-(z>20)*.38-(z>40)*1.5,5.46-(z>20)*.38-(z>40)*1.5,1.8 if z<40 else 1.2,z-.14)+oct(5.46-(z>20)*.38-(z>40)*1.5,5.46-(z>20)*.38-(z>40)*1.5,1.8 if z<40 else 1.2,z+.14),B,'g2')
    objs.append(finish(k.parts,'t0',0,0))
    k=kk(); k.hull([(x,y,z) for x,y in((-4,-6),(4,-6),(4,6),(-4,6)) for z in(0,30)]+[(-4,-6,41),(4,-6,41)],B,'b'); k.hull([(x,y,z) for x in(4,5.2) for y in(-4,1) for z in(0,24)],B,'c'); k.box((0,-6.15,21),(.5,.2,19),B,'g1'); k.box((-4.1,0,33),(.15,5.,.4),B,'g2'); k.box((2,2,31.2),(1.2,1.6,1.4),B,'dark'); objs.append(finish(k.parts,'t1',0,0))
    k=kk(); n=12; 
    def cir(r,z): return [(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for i in range(n)]
    k.hull(cir(5.2,0)+cir(4.4,16)+cir(4.2,30),B,'c'); k.hull(cir(6.4,29.4)+cir(6.9,31)+cir(6.2,32.6),B,'dark'); k.hull(cir(6.95,30.8)+cir(6.95,31.2),B,'g2'); k.hull(cir(5.4,32.4)+cir(2.4,35.8),B,'a'); k.cyl((0,0,35),(0,0,43),.5,.1,B,'dark',6); k.hull(cir(5.35,9)+cir(5.35,9.5),B,'g1'); objs.append(finish(k.parts,'t2',0,0))
    k=kk(); 
    for i,(w,h) in enumerate(((7,12),(5.6,22),(4.2,31),(2.6,36))): k.hull(oct(w,w*.8,1,0)+oct(w,w*.8,1,h),B,'abca'[i]); k.box((0,0,h+.2),(w*.86,w*.68,.25),B,'dark'); k.hull(oct(w+.06,w*.8+.06,1,h-.8)+oct(w+.06,w*.8+.06,1,h-.5),B,'g1' if i%2 else 'g2')
    objs.append(finish(k.parts,'t3',0,0))
    k=kk(); 
    for s in(-1,1): k.hull(oct(2.6,4.2,.7,0)+oct(2.3,3.6,.6,34+s*4),B,'a' if s<0 else 'b'); 
    for p in k.parts: pass
    k.parts[0].location.x=-3.6; k.parts[1].location.x=3.6
    k.hull([(x,y,z) for x in(-3.4,3.4) for y in(-1.8,1.8) for z in(20,23.4)],B,'c'); k.box((0,-1.9,21.7),(2.2,.08,.9),B,'g1'); objs.append(finish(k.parts,'t4',0,0))
    k=kk(); k.hull(oct(8,6.5,1.5,0)+oct(7.6,6.1,1.5,8),B,'b'); k.hull(cir(4.6,8)+cir(4.6,8.6),B,'dark'); k.hull(cir(4.0,8.55)+cir(4.0,8.7),B,'acc'); k.hull(cir(3.4,8.65)+cir(3.4,8.8),B,'dark'); k.box((6,4,9.5),(1.2,1.2,1.5),B,'dark'); k.box((-6,-4,9),(1,1.5,1),B,'acc'); k.hull(oct(8.05,6.55,1.5,6.6)+oct(8.05,6.55,1.5,6.95),B,'g2'); objs.append(finish(k.parts,'t5',0,0))
    bakeout(objs,tag,2048,tag)
def cliffs():
    reset(); world(); objs=[]; m,nt,b=newmat('rock'); T=NT(nt); tc=T.n('TexCoord'); 
    x=T.n('TexImage',projection='BOX'); x.projection_blend=.3; x.image=bpy.data.images.load(PH+'cliff_side_Diffuse.jpg'); mp=T.n('Mapping'); mp.inputs['Scale'].default_value=(.07,)*3; T.L.new(tc.outputs['Object'],mp.inputs[0]); T.L.new(mp.outputs[0],x.inputs[0])
    sp=T.n('SeparateXYZ'); T.L.new(tc.outputs['Object'],sp.inputs[0]); col=T.mix(1.,x.outputs[0],(1.,.50,.36),'MULTIPLY'); ao=T.n('AmbientOcclusion'); ao.inputs['Distance'].default_value=4; col=T.mix(1.,col,T.ramp(ao.outputs['AO'],.25,.95,.25,1.3),'MULTIPLY'); T.L.new(col,b.inputs['Base Color']); b.inputs['Roughness'].default_value=.95
    n=T.n('TexNoise'); n.inputs['Scale'].default_value=.35; n.inputs['Detail'].default_value=8; T.L.new(tc.outputs['Object'],n.inputs[0]); vein=T.math('MULTIPLY',T.band(n.outputs[0],.5,.006,.005),T.ramp(sp.outputs[2],2,16,1,0)); T.L.new(T.mix(vein,(0,0,0),(1.,.22,.02)),b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1
    for i,(w,d,h,sd) in enumerate(((9,8,34,1),(12,9,24,7),(6,6,42,13),(14,8,12,21))):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=1); o=bpy.context.object; o.name=f'c{i}'; me=o.data
        for v in me.vertices:
            p=v.co.normalized(); z=(p.z*.5+.5)*h; hz=Vector((p.x,p.y,0)); hz=hz.normalized() if hz.length>1e-4 else hz; t=min(1,z/h)
            strat=math.floor(z/2.6)*2.6; r=(1.15-.55*t**1.6)*(1+.22*mnoise.noise(Vector((p.x*1.6+sd,p.y*1.6,strat*.23)))+.18*mnoise.noise(Vector((p.x*4+sd,p.y*4,strat*.6))))
            if p.z>.9: r*=math.sqrt(max(0,1-p.z*p.z))/math.sqrt(1-.81)
            v.co=Vector((hz.x*w*r,hz.y*d*r,z+.5*mnoise.noise(v.co*3+Vector((sd,0,0)))))
        me.materials.append(m); d_=o.modifiers.new('d','DECIMATE'); d_.ratio=.045; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d'); [setattr(p,'use_smooth',False) for p in me.polygons]; objs.append(o)
    bakeout(objs,'cliff',1024,'cliff')
j=sys.argv[-1]
if j.startswith('bridge'): bridge(int(j[-1]))
elif j=='props': props()
elif j=='cityD': towers(False)
elif j=='cityN': towers(True)
elif j=='cliff': cliffs()
