from common import *
import bmesh, random
# ---------- 程序化硬表面材质：边缘磨损 + 脏迹 + AO ----------
def mk(name, base, rough=.5, metal=0., wear=(.35,.37,.4), wearamt=.8, emit=None, estr=0., dirt=.45, bevel=.007, panel=0.):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear()
    out=N.new('ShaderNodeOutputMaterial'); b=N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0],out.inputs[0])
    bv=N.new('ShaderNodeBevel'); bv.samples=8; bv.inputs[0].default_value=bevel; L.new(bv.outputs[0],b.inputs['Normal'])
    geo=N.new('ShaderNodeNewGeometry'); bw=N.new('ShaderNodeBevel'); bw.samples=8; bw.inputs[0].default_value=bevel*1.5
    dot=N.new('ShaderNodeVectorMath'); dot.operation='DOT_PRODUCT'; L.new(bw.outputs[0],dot.inputs[0]); L.new(geo.outputs['Normal'],dot.inputs[1])
    inv=N.new('ShaderNodeMapRange'); inv.inputs[1].default_value=.995; inv.inputs[2].default_value=.90; L.new(dot.outputs['Value'],inv.inputs[0])
    tc=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=22; n.inputs['Detail'].default_value=6; L.new(tc.outputs['Object'],n.inputs[0])
    r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=.36; r.inputs[2].default_value=.5; L.new(n.outputs[0],r.inputs[0])
    mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L.new(inv.outputs[0],mu.inputs[0]); L.new(r.outputs[0],mu.inputs[1])
    mu2=N.new('ShaderNodeMath'); mu2.operation='MULTIPLY'; mu2.inputs[1].default_value=wearamt; L.new(mu.outputs[0],mu2.inputs[0])
    n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=5; n2.inputs['Detail'].default_value=8; n2.inputs['Roughness'].default_value=.7; L.new(tc.outputs['Object'],n2.inputs[0])
    dr=N.new('ShaderNodeMapRange'); dr.inputs[1].default_value=.35; dr.inputs[2].default_value=.75; dr.inputs[3].default_value=1; dr.inputs[4].default_value=1-dirt; L.new(n2.outputs[0],dr.inputs[0])
    mixd=N.new('ShaderNodeMix'); mixd.data_type='RGBA'; mixd.blend_type='MULTIPLY'; mixd.inputs[0].default_value=1; mixd.inputs[6].default_value=(*base,1); L.new(dr.outputs[0],mixd.inputs[7])
    mix=N.new('ShaderNodeMix'); mix.data_type='RGBA'; L.new(mu2.outputs[0],mix.inputs[0]); L.new(mixd.outputs[2],mix.inputs[6]); mix.inputs[7].default_value=(*wear,1)
    # 缝隙积灰（AO）+ 装甲接缝
    ao=N.new('ShaderNodeAmbientOcclusion'); ao.samples=8; ao.inputs['Distance'].default_value=.07
    ar=N.new('ShaderNodeMapRange'); ar.inputs[1].default_value=.35; ar.inputs[2].default_value=.95; ar.inputs[3].default_value=.28; ar.inputs[4].default_value=1; L.new(ao.outputs['AO'],ar.inputs[0])
    aom=N.new('ShaderNodeMix'); aom.data_type='RGBA'; aom.blend_type='MULTIPLY'; aom.inputs[0].default_value=1; L.new(mix.outputs[2],aom.inputs[6]); L.new(ar.outputs[0],aom.inputs[7]); last=aom
    if panel>0:
        mp=N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(math.pi/2,0,0); mp.inputs['Location'].default_value=(.031,.017,.0); L.new(tc.outputs['Object'],mp.inputs[0])
        br=N.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value=3.1; br.inputs['Mortar Size'].default_value=.007; br.inputs['Mortar Smooth'].default_value=.25; br.inputs['Color1'].default_value=(1,1,1,1); br.inputs['Color2'].default_value=(.80,.82,.85,1); br.inputs['Mortar'].default_value=(.30,.31,.33,1); br.inputs['Brick Width'].default_value=.62; br.inputs['Row Height'].default_value=.36; br.inputs['Bias'].default_value=-.25; L.new(mp.outputs[0],br.inputs[0])
        pm=N.new('ShaderNodeMix'); pm.data_type='RGBA'; pm.blend_type='MULTIPLY'; pm.inputs[0].default_value=panel; L.new(aom.outputs[2],pm.inputs[6]); L.new(br.outputs[0],pm.inputs[7]); last=pm
        bp=N.new('ShaderNodeBump'); bp.invert=True; bp.inputs['Strength'].default_value=.6; bp.inputs['Distance'].default_value=.004; L.new(br.outputs['Fac'],bp.inputs['Height']); L.new(bv.outputs[0],bp.inputs['Normal']); L.new(bp.outputs[0],b.inputs['Normal'])
    L.new(last.outputs[2],b.inputs['Base Color'])
    ro=N.new('ShaderNodeMapRange'); ro.inputs[1].default_value=.3; ro.inputs[2].default_value=.8; ro.inputs[3].default_value=max(0,rough-.12); ro.inputs[4].default_value=min(1,rough+.18); L.new(n2.outputs[0],ro.inputs[0]); L.new(ro.outputs[0],b.inputs['Roughness'])
    me=N.new('ShaderNodeMath'); me.operation='MAXIMUM'; me.inputs[1].default_value=metal; me2=N.new('ShaderNodeMath'); me2.operation='MULTIPLY'; me2.inputs[1].default_value=.8; L.new(mu2.outputs[0],me2.inputs[0]); L.new(me2.outputs[0],me.inputs[0]); L.new(me.outputs[0],b.inputs['Metallic'])
    e=N.new('ShaderNodeRGB'); e.outputs[0].default_value=(*(emit or (0,0,0)),1); L.new(e.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=estr
    m['ch']={'col':last.name,'rough':ro.name,'metal':me.name,'emit':e.name}
    return m
def mats(pal='legion'):
    P={'legion':dict(main=(.78,.80,.82),acc=(1.,.26,.02),dark=(.055,.062,.075),glow=(.05,.75,1.)),
       'heavy':dict(main=(.17,.21,.27),acc=(1.,.26,.02),dark=(.045,.05,.06),glow=(.05,.75,1.))}[pal]
    return dict(main=mk('main',P['main'],.42,.08,(.20,.21,.23) if pal=='legion' else (.5,.52,.55),1.,panel=1.),acc=mk('acc',P['acc'],.42,.05,(.25,.24,.24),1.),dark=mk('dark',P['dark'],.45,.75,(.42,.44,.47),.6),
                rub=mk('rub',(.022,.024,.03),.8,0,(.08,.08,.09),.3),glow=mk('glow',(.02,.1,.12),.3,0,(.02,.1,.12),0,P['glow'],9.,0.),
                hot=mk('hot',(.1,.03,.0),.3,0,(.1,.03,0),0,(1.,.32,.03),9.,0.))
class Kit:
    def __init__(s,M,hi): s.M=M; s.hi=hi; s.parts=[]
    def _add(s,bm,bone,mat,bev,name):
        me=bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
        o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(s.M[mat])
        g=o.vertex_groups.new(name=bone); g.add(range(len(me.vertices)),1,'REPLACE')
        if s.hi and bev>0:
            b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.limit_method='ANGLE'; b.angle_limit=math.radians(24); b.harden_normals=False
        for p in me.polygons: p.use_smooth=True
        bpy.context.view_layer.objects.active=o
        w=o.modifiers.new('ws','WEIGHTED_NORMAL') if s.hi else None
        me.set_sharp_from_angle(angle=math.radians(35 if not s.hi else 60))
        s.parts.append(o); return o
    def hull(s,pts,bone,mat,bev=.01,name='h',mirror=False):
        for sx in ((1,-1) if mirror else (1,)):
            bm=bmesh.new()
            for p in pts: bm.verts.new((p[0]*sx,p[1],p[2]))
            r=bmesh.ops.convex_hull(bm,input=bm.verts); 
            junk=[g for g in r['geom_interior']+r['geom_unused'] if isinstance(g,bmesh.types.BMVert)]
            bmesh.ops.delete(bm,geom=list(set(junk)),context='VERTS')
            bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0005)
            bmesh.ops.dissolve_limit(bm,angle_limit=math.radians(4),verts=bm.verts,edges=bm.edges)
            bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
            s._add(bm,bone.replace('.L','.R') if sx<0 else bone,mat,bev,name)
    def box(s,c,h,bone,mat,bev=.01,taper=(1,1),shift=(0,0),mirror=False,ax=2):
        # 截面锥化盒：ax 方向正端缩放 taper
        pts=[]
        o=[i for i in range(3) if i!=ax]
        for e in(-1,1):
            for a in(-1,1):
                for b in(-1,1):
                    p=[0,0,0]; t=taper if e>0 else (1,1); sh=shift if e>0 else (0,0)
                    p[ax]=c[ax]+e*h[ax]; p[o[0]]=c[o[0]]+a*h[o[0]]*t[0]+sh[0]; p[o[1]]=c[o[1]]+b*h[o[1]]*t[1]+sh[1]; pts.append(p)
        s.hull(pts,bone,mat,bev,mirror=mirror)
    def cyl(s,p0,p1,r0,r1,bone,mat,n=10,bev=.006,mirror=False):
        p0=Vector(p0); p1=Vector(p1); d=(p1-p0).normalized(); u=d.orthogonal().normalized(); v=d.cross(u); pts=[]
        n=n if not s.hi else n*2
        for p,r in((p0,r0),(p1,r1)):
            for i in range(n):
                a=2*math.pi*i/n; pts.append(p+u*math.cos(a)*r+v*math.sin(a)*r)
        s.hull(pts,bone,mat,bev,mirror=mirror)
    def rings(s,rs,bone,mat,n=10,pw=2.6,bev=.01,mirror=False,axis='z'):
        # rs: (pos, cx, cy, hx, hy_front, hy_back) 超椭圆放样
        n=n if not s.hi else int(n*2); pts=[]
        for (z,cx,cy,hx,f,b) in rs:
            for i in range(n):
                a=2*math.pi*(i+.5)/n; c,si=math.cos(a),math.sin(a)
                x=math.copysign(abs(c)**(2/pw),c)*hx; y=math.copysign(abs(si)**(2/pw),si); y=y*(b if y>0 else f)
                pts.append((cx+x,cy+y,z) if axis=='z' else (z,cx+x,cy+y))
        s.hull(pts,bone,mat,bev,mirror=mirror)
    def fin(s,outer,inner,hw,bone,mat,bev=.006):
        bm=bmesh.new(); poly=outer+inner[::-1]
        a=[bm.verts.new((-hw,y,z)) for y,z in poly]; b=[bm.verts.new((hw,y,z)) for y,z in poly]; n=len(outer)
        for i in range(n-1):
            j=2*n-1-i
            bm.faces.new((a[i],a[i+1],a[j-1],a[j])); bm.faces.new((b[j],b[j-1],b[i+1],b[i]))
        m=len(poly)
        for i in range(m): bm.faces.new((a[(i+1)%m],a[i],b[i],b[(i+1)%m]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); s._add(bm,bone,mat,bev,'fin')
def armor(k,heavy=False):
    H='DEF-head'; C='DEF-spine.003'; A='DEF-spine.001'; P='DEF-hips'; UA='DEF-upper_arm.L'; FA='DEF-forearm.L'; HD='DEF-hand.L'; T='DEF-thigh.L'; S='DEF-shin.L'; F='DEF-foot.L'; TO='DEF-toe.L'
    # 头盔
    k.rings([(1.555,0,-.02,.10,.13,.10),(1.62,0,-.02,.142,.165,.155),(1.72,0,-.015,.152,.165,.17),(1.80,0,-.01,.132,.135,.145),(1.855,0,0,.08,.08,.085)],H,'main',n=10)
    k.hull([(.118,-.165,1.70),(.118,-.10,1.735),(.15,-.05,1.70),(.15,-.05,1.655),(.10,-.175,1.655),(0,-.205,1.635),(0,-.2,1.715),(-.118,-.165,1.70),(-.118,-.10,1.735),(-.15,-.05,1.70),(-.15,-.05,1.655),(-.10,-.175,1.655)],H,'dark',.006)
    k.hull([(.105,-.182,1.695),(.128,-.12,1.697),(.128,-.125,1.672),(.09,-.19,1.668),(0,-.214,1.652),(0,-.213,1.690),(-.105,-.182,1.695),(-.128,-.12,1.697),(-.128,-.125,1.672),(-.09,-.19,1.668)],H,'glow',.003)
    k.box((.150,.0,1.67),(.018,.055,.06),H,'dark',.008,(.8,.7),(0,0),True,0)
    k.box((.172,.0,1.67),(.008,.03,.034),H,'acc',.005,(.8,.8),(0,0),True,0)
    k.hull([(.07,-.165,1.565),(.05,-.2,1.615),(-.05,-.2,1.615),(-.07,-.165,1.565),(.075,-.09,1.55),(-.075,-.09,1.55),(.08,-.12,1.63),(-.08,-.12,1.63)],H,'dark',.006)
    if not heavy:
        k.fin([(-.165,1.845),(-.09,1.925),(.02,1.945),(.13,1.90),(.205,1.80),(.215,1.68)],[(-.15,1.79),(-.08,1.845),(.02,1.855),(.10,1.82),(.15,1.75),(.155,1.67)],.019,H,'acc')
    else:
        k.box((0,.03,1.875),(.045,.11,.02),H,'dark',.008,(.7,.9))
        k.cyl((.11,.10,1.80),(.12,.13,2.06),.010,.005,H,'dark',6,.002)
    # 胸甲 / 腹甲 / 腰
    k.rings([(1.17,0,.005,.135,.125,.10),(1.27,0,0,.205,.165,.12),(1.40,0,0,.232,.165,.13),(1.485,0,.01,.17,.105,.105)],C,'main',n=8,pw=3.2)
    k.rings([(1.475,0,.0,.125,.115,.10),(1.535,0,-.002,.112,.115,.10)],C,'dark',n=8)
    k.hull([(.05,-.172,1.40),(-.05,-.172,1.40),(.075,-.175,1.34),(-.075,-.175,1.34),(.035,-.168,1.285),(-.035,-.168,1.285),(0,-.14,1.34)],C,'dark',.004)
    k.hull([(.03,-.183,1.375),(-.03,-.183,1.375),(.045,-.184,1.34),(-.045,-.184,1.34),(.02,-.178,1.305),(-.02,-.178,1.305),(0,-.15,1.34)],C,'glow',.002)
    k.box((.135,-.15,1.30),(.05,.03,.012),C,'acc',.004,(1,1),(0,0),True)
    k.rings([(1.03,0,.01,.13,.105,.095),(1.10,0,.005,.125,.108,.09),(1.185,0,.0,.142,.118,.09)],A,'dark',n=8)
    k.rings([(.90,0,.02,.13,.105,.11),(.97,0,.02,.165,.125,.12),(1.035,0,.015,.158,.12,.11)],P,'dark',n=8)
    k.box((0,-.115,.985),(.04,.02,.035),P,'acc',.006)
    k.box((.105,-.105,.975),(.04,.026,.042),P,'main',.008,(1,1),(0,0),True)
    k.box((.10,.135,.975),(.045,.03,.042),P,'main',.008,(1,1),(0,0),True)
    k.hull([(.165,-.07,1.0),(.165,.09,1.0),(.20,-.07,.96),(.20,.09,.96),(.215,-.055,.80),(.215,.075,.80),(.185,-.05,.79),(.185,.07,.79)],T,'main',.01,mirror=True)
    k.hull([(.207,-.055,.845),(.207,.075,.845),(.22,-.055,.815),(.22,.075,.815),(.2,-.055,.81),(.2,.075,.81)],T,'acc',.004,mirror=True)
    # 背包：双喷口
    k.hull([(x*sx,y,z) for sx in(1,-1) for x,y,z in[(.15,.10,1.49),(.10,.10,1.53),(.17,.10,1.36),(.15,.10,1.12),(.12,.255,1.47),(.13,.265,1.34),(.10,.245,1.15)]],C,'main',.012)
    k.box((0,.262,1.35),(.045,.02,.115),C,'acc',.006,(.75,1))
    k.box((0,.285,1.29),(.018,.008,.05),C,'glow',.002)
    k.cyl((.135,.235,1.46),(.135,.235,1.14),.058,.064,C,'dark',10,.008,True)
    k.cyl((.135,.235,1.485),(.135,.235,1.455),.035,.06,C,'main',10,.006,True)
    k.cyl((.135,.235,1.14),(.135,.245,1.075),.045,.066,C,'dark',10,.004,True)
    k.cyl((.135,.243,1.085),(.135,.2445,1.070),.052,.055,C,'glow',10,.0,True)
    k.cyl((.135,.235,1.335),(.135,.235,1.30),.0675,.0675,C,'acc',10,.003,True)
    # 肩甲（T-pose 外侧 = +Z）
    q=1.22 if heavy else 1.0; Y=.067; Z=1.441
    def sh(x,y,z): return (.17+(x-.17)*q,Y+y*q,Z+z*q)
    k.hull([sh(*p) for p in[(.165,-.115,.03),(.165,.115,.03),(.18,-.085,.125),(.18,.085,.125),(.25,-.095,.155),(.25,.095,.155),(.335,-.075,.12),(.335,.075,.12),(.37,-.11,.03),(.37,.11,.03),(.25,-.145,.02),(.25,.145,.02),(.26,-.135,-.05),(.26,.135,-.05),(.34,-.11,-.045),(.34,.11,-.045)]],UA,'main',.014,mirror=True)
    k.hull([sh(*p) for p in[(.352,-.117,.045),(.352,.117,.045),(.342,-.082,.128),(.342,.082,.128),(.385,-.118,.02),(.385,.118,.02),(.368,-.08,.118),(.368,.08,.118),(.35,-.117,-.05),(.35,.117,-.05),(.38,-.11,-.045),(.38,.11,-.045)]],UA,'acc',.007,mirror=True)
    k.hull([sh(*p) for p in[(.215,-.035,.150),(.215,.035,.150),(.295,-.035,.150),(.295,.035,.150),(.225,-.026,.168),(.225,.026,.168),(.285,-.026,.166),(.285,.026,.166)]],UA,'dark',.005,mirror=True)
    k.cyl((.37,Y,Z),(.47,Y,Z),.062,.056,UA,'rub',8,.006,True)
    # 前臂甲 / 拳
    k.rings([(.455,Y,Z,.066,.066,.072),(.52,Y,Z,.078,.07,.088),(.66,Y,Z,.072,.066,.078),(.725,Y,Z,.056,.052,.058)],FA,'main',n=8,axis='x',mirror=True)
    k.rings([(.655,Y,Z,.078,.072,.084),(.69,Y,Z,.074,.068,.078)],FA,'acc',n=8,axis='x',mirror=True)
    k.box((.585,Y,Z+.088),(.055,.028,.010),FA,'dark',.005,(.85,.8),(0,0),True)
    k.box((.775,Y,Z-.005),(.052,.045,.036),HD,'dark',.012,(.85,.8),(0,0),True,0)
    # 腿：大腿板 / 膝 / 胫甲 / 靴
    k.hull([(.02,-.10,.86),(.15,-.105,.88),(.03,-.115,.72),(.15,-.12,.72),(.05,-.095,.61),(.135,-.095,.61),(.17,-.02,.86),(.168,-.02,.62),(.02,-.05,.86),(.04,-.05,.62)],T,'main',.01,mirror=True)
    k.cyl((.089,.0,.80),(.089,.0,.56),.088,.072,T,'rub',8,.0,True)
    k.hull([(.035,-.085,.60),(.143,-.085,.60),(.03,-.125,.545),(.148,-.125,.545),(.045,-.11,.47),(.133,-.11,.47),(.03,-.03,.58),(.148,-.03,.58),(.03,-.03,.49),(.148,-.03,.49)],S,'acc',.01,mirror=True)
    k.rings([(.475,.089,.015,.062,.085,.075),(.38,.089,.025,.082,.098,.098),(.25,.089,.03,.076,.085,.088),(.135,.089,.03,.066,.075,.07)],S,'main',n=8,mirror=True)
    k.box((.089,.118,.34),(.03,.02,.075),S,'dark',.006,(.8,1),(0,0),True)
    k.box((.089,.139,.34),(.012,.004,.045),S,'glow',.001,(1,1),(0,0),True)
    k.hull([(.02,.12,0),(.158,.12,0),(.02,-.13,0),(.158,-.13,0),(.03,.125,.06),(.148,.125,.06),(.03,.09,.15),(.148,.09,.15),(.03,-.06,.155),(.148,-.06,.155),(.025,-.13,.085),(.153,-.13,.085)],F,'dark',.012,mirror=True)
    k.hull([(.02,-.12,0),(.158,-.12,0),(.03,-.255,0),(.148,-.255,0),(.025,-.12,.085),(.153,-.12,.085),(.04,-.245,.045),(.138,-.245,.045)],TO,'main',.01,mirror=True)
    if heavy:
        k.hull([(x*sx,y,z) for sx in(1,-1) for x,y,z in[(.17,.02,1.52),(.17,.12,1.52),(.23,.02,1.44),(.23,.12,1.44),(.10,.12,1.56),(.10,.03,1.55)]],C,'acc',.01)
        k.cyl((-.21,.20,1.63),(-.21,-.30,1.66),.062,.056,C,'dark',10,.006); k.cyl((-.21,-.30,1.66),(-.21,-.36,1.664),.072,.072,C,'main',10,.006); k.cyl((-.21,-.355,1.664),(-.21,-.366,1.664),.045,.045,C,'hot',10,0)
        k.box((-.21,.08,1.60),(.05,.13,.075),C,'main',.012,(.8,.8)); k.box((-.21,.215,1.63),(.045,.03,.045),C,'acc',.008)
    return k.parts
def rifle(M,hi,name='Gun_Rifle',ratio=.16,scale=1.28,batch='Batch1'):
    obs=[o for o in load(DL+'x_sci-fi_essentials_kit_models/glTF/%s.gltf'%name) if o.type=='MESH']; o=obs[0]
    o.parent=None
    if not hi: d=o.modifiers.new('d','DECIMATE'); d.ratio=ratio
    return o

GUNL={'loc':Vector((-.075,-.30,1.20)),'rot':0}
def rig():
    load(DL+'x_ual1/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb'); 
    ic=bpy.data.objects.get('Icosphere'); 
    if ic: bpy.data.objects.remove(ic)
    r=bpy.data.objects['Rig']; m=bpy.data.objects['Mannequin']; return r,m
def undersuit(m,mat,hi):
    # 人体内衬：去掉头和手，减面
    bm=bmesh.new(); bm.from_mesh(m.data)
    kill=[v for v in bm.verts if v.co.z>1.56 or abs(v.co.x)>.735]; bmesh.ops.delete(bm,geom=kill,context='VERTS'); bm.to_mesh(m.data); bm.free()
    m.data.materials.clear(); m.data.materials.append(mat)
    for p in m.data.polygons: p.material_index=0
    if not hi:
        d=m.modifiers.new('d','DECIMATE'); d.ratio=.055; m.modifiers.move(len(m.modifiers)-1,0)
def attach(parts,r):
    for o in parts:
        o.parent=r; a=o.modifiers.new('a','ARMATURE'); a.object=r
def setup_pose(r,gun,action='Jog_Fwd_Loop',gscale=1.3,gloc=(-.10,-.31,1.27),tilt=27):
    """下半身用动画库的跑步，上半身用 IK 双手持枪，枪固定在胸骨上"""
    r.animation_data_create(); r.animation_data.action=bpy.data.actions[action]
    try: r.animation_data.action_slot=bpy.data.actions[action].slots[0]
    except Exception: pass
    for tr in list(r.animation_data.nla_tracks): r.animation_data.nla_tracks.remove(tr)
    ch=r.data.bones['DEF-spine.003']; inv=(r.matrix_world@ch.matrix_local).inverted()
    # 枪口原本朝 -X，转成朝 -Y
    G=Matrix.Translation(Vector(gloc))@Matrix.Rotation(math.radians(-tilt),4,'X')@Matrix.Rotation(math.radians(3),4,'Z')@Matrix.Rotation(math.pi/2,4,'Z')@Matrix.Scale(gscale,4)
    gun.parent=None; gun.matrix_world=G; bpy.context.view_layer.update()
    g=gun.vertex_groups.new(name='DEF-spine.003'); 
    gun.data.transform(G); gun.matrix_world=Matrix(); g.add(range(len(gun.data.vertices)),1,'REPLACE'); attach([gun],r)
    def tgt(n,p,rx=(0,0,0)):
        e=bpy.data.objects.new(n,None); bpy.context.scene.collection.objects.link(e); e.parent=r; e.parent_type='BONE'; e.parent_bone='DEF-spine.003'
        bpy.context.view_layer.update(); e.matrix_world=(r.matrix_world@r.pose.bones['DEF-spine.003'].matrix)@inv@Matrix.Translation(Vector(p)); return e
    gl=Vector(gloc)
    R=tgt('tR',gl+Vector((-.01,.06,-.03))); Lh=tgt('tL',gl+Vector((.035,-.33,.02+.34*math.tan(math.radians(tilt))))); pR=tgt('pR',(-.75,.35,.75)); pL=tgt('pL',(.75,.05,.70))
    for side,t,p in(('R',R,pR),('L',Lh,pL)):
        for bn in('DEF-upper_arm.','DEF-forearm.','DEF-hand.','DEF-shoulder.'):
            pb=r.pose.bones[bn+side]
            c=pb.constraints.new('LIMIT_ROTATION') if False else None
        f=r.pose.bones['DEF-forearm.'+side]; ik=f.constraints.new('IK'); ik.target=t; ik.pole_target=p; ik.chain_count=2; ik.pole_angle=math.radians(180 if side=='R' else 0)
    return R,Lh
