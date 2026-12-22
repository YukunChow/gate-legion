import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *; from trooper import mk
A=ROOT+'/public/assets/models/'; K=DL+'x_sci-fi_essentials_kit_models/glTF/'
def area(loc,tgt,e,c,s):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=c; l.size=s; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def emis(name,c,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; N.clear(); e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(*c,1); e.inputs[1].default_value=s; out=N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],out.inputs[0]); return m
w=sys.argv[-1]
if w=='guns':
    for n,out,c in (('Gun_Rifle','rifle',(1,.42,.06)),('Gun_Revolver','scatter',(1,.25,.04)),('Gun_Sniper','rail',(.08,.65,1)),('Gun_Rifle','grenade',(1,.62,.05)),('Gun_Pistol','arc',(.45,.18,1))):
        reset(); world((.5,.6,.8),.35); obs=load(K+n+'.gltf'); ms=[o for o in obs if o.type=='MESH' and not o.name.startswith('Ico')]
        for o in [o for o in obs if o.name.startswith('Ico')]: bpy.data.objects.remove(o)
        obs=[o for o in bpy.data.objects]; g=place(obs,0,0,2.0); bpy.context.view_layer.update(); 
        if out=='grenade':
            dk=mk('dk',(.05,.055,.065),.4,.8,(.5,.52,.55),.8,bevel=.01); yl=mk('yl',(1.,.50,.02),.4,.1,(.3,.28,.25),.9,bevel=.01); gw=emis('gw',(1,.5,.05),9)
            lo,hi=bounds(ms); zc=lo.z+(hi.z-lo.z)*.60; yc=(lo.y+hi.y)/2
            def cy(x0,x1,r,m,z=zc,ax='X'):
                bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=abs(x1-x0),location=((x0+x1)/2,yc,z),rotation=(0,math.pi/2,0)); o=bpy.context.object; o.data.materials.append(m); q=o.modifiers.new('b','BEVEL'); q.width=.012; q.segments=2; q.limit_method='ANGLE'; bpy.ops.object.shade_smooth_by_angle(angle=.6); ms.append(o); return o
            cy(-1.18,-.30,.155,dk); cy(-1.24,-1.14,.185,yl); cy(-.62,-.54,.175,yl); cy(-1.245,-1.235,.12,gw); cy(-.34,-.28,.18,yl)
            cy(-.30,.12,.235,dk,zc-.27); cy(-.22,-.17,.245,yl,zc-.27); cy(.0,.05,.245,yl,zc-.27); cy(.115,.125,.12,gw,zc-.27)
        lo,hi=bounds(ms); ce=(lo+hi)/2; d=hi-lo; print('##',n,[round(x,2) for x in d])
        area((2,-3,3),ce,170,(1,.95,.88),1.4); area((-3,-1.5,.5),ce,150,c,2); area((1.5,3,1.2),ce,260,c,1.6); area((-1,1,4),ce,120,(.8,.9,1),2)
        side=-1 if d.x>d.y else 0
        cam(ce+Vector((.55,-4.2,.75)) if d.x>d.y else ce+Vector((4.2,.55,.75)),ce,{'rifle':60,'scatter':52,'rail':60,'grenade':54,'arc':50}[out]); render(OUT+'ic_'+out+'.png',640,360,samples=96,transparent=True)
if w=='bosses':
    for n,a in (('siege','Idle'),('executioner','Idle'),('warlord','Idle'),('overseer','Idle')):
        reset(); world((.4,.5,.8),.3); obs=load(A+n+'.glb'); ms=[o for o in obs if o.type=='MESH' and not o.name.startswith('Ico')]; ar=[o for o in obs if o.type=='ARMATURE'][0]
        for tr in list(ar.animation_data.nla_tracks): ar.animation_data.nla_tracks.remove(tr)
        ac=[x for x in bpy.data.actions if x.name.startswith(a)][0]; ar.animation_data.action=ac
        try: ar.animation_data.action_slot=ac.slots[0]
        except Exception: pass
        bpy.context.scene.frame_set(6)
        for m in bpy.data.materials:
            if m.use_nodes and m.node_tree.nodes.get('Principled BSDF'):
                b=m.node_tree.nodes['Principled BSDF']; 
                if b.inputs['Emission Color'].is_linked: b.inputs['Emission Strength'].default_value=10
        lo,hi=bounds(ms); ce=(lo+hi)/2; d=(hi-lo).length; print('##',n,lo,hi)
        area(ce+Vector((.5,-.8,.7))*d,ce,60*d*d,(1,.93,.85),d*.4); area(ce+Vector((-.9,-.1,.1))*d,ce,70*d*d,(1,.10,.04),d*.5); area(ce+Vector((.7,.8,.5))*d,ce,120*d*d,(1,.16,.06),d*.4); area(ce+Vector((-.3,.7,.9))*d,ce,60*d*d,(.4,.6,1),d*.4)
        cam(ce+Vector((.35,-1.25,.02))*d*(1.25 if n=='siege' else 1.12),ce+Vector((0,0,.02))*d,50); render(OUT+'bs_'+n+'.png',640,640,samples=96,transparent=True)
if w=='logo':
    reset(); world((.35,.42,.55),.55)
    f=bpy.data.fonts.load(SP+'/fonts/russo.ttf')
    face=mk('face',(.86,.88,.90),.26,.35,(.3,.32,.35),.7,bevel=.02,dirt=.25); side=mk('sd',(.05,.06,.075),.35,.9,(.6,.62,.65),.5,bevel=.02); org=mk('or',(1.,.24,.015),.3,.25,(.3,.28,.28),.7,bevel=.02,dirt=.2)
    def txt(s,size,z,m,ext=.12,sp=1.0):
        c=bpy.data.curves.new(s,'FONT'); c.body=s; c.font=f; c.size=size; c.align_x='CENTER'; c.align_y='CENTER'; c.extrude=ext; c.bevel_depth=.022; c.bevel_resolution=2; c.space_character=sp; o=bpy.data.objects.new(s,c); o.rotation_euler=(math.pi/2,0,0); o.location=(0,0,z); bpy.context.scene.collection.objects.link(o); c.materials.append(m); c.materials.append(side); 
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.convert(target='MESH')
        for p in o.data.polygons: p.material_index=0 if abs(p.normal.z)>.6 else 1
        return o
    # 斜切：整体向右倾，更凌厉
    a=txt('GATE',2.02,.93,face,.16,1.10); b=txt('LEGION',1.42,-.62,org,.16,1.04)
    for o in(a,b): o.data.transform(Matrix.Shear('XZ',4,(.16,0)) if False else Matrix(((1,.16,0,0),(0,1,0,0),(0,0,1,0),(0,0,0,1))))
    lo,hi=bounds([a,b]); print('## logo',lo,hi)
    gl=emis('g',(.08,.6,1.),7); dk=side
    def bar(x0,x1,z,h,m,y=0,d=.1,sh=.16):
        import bmesh; bm=bmesh.new(); v=[bm.verts.new((x+zz*sh,yy,z+zz)) for yy in(-d,d) for zz in(-h,h) for x in(x0,x1)]; bmesh.ops.convex_hull(bm,input=bm.verts); me=bpy.data.meshes.new('b'); bm.to_mesh(me); o=bpy.data.objects.new('b',me); o.location=(0,y,0); me.materials.append(m); bpy.context.scene.collection.objects.link(o)
    bar(-2.45,-.42,.045,.032,gl,-.12,.03); bar(.42,2.45,.045,.032,gl,-.12,.03); bar(-.30,.30,.045,.07,org,-.12,.05)
    area((-3,-6,5),(0,0,0),700,(1,.96,.9),3); area((4,-5,-2),(0,0,0),260,(1,.45,.15),3); area((0,-3,6),(0,0,.5),420,(.7,.85,1),4); area((-6,-2,-1),(0,0,0),260,(.2,.6,1),3)
    cam((0,-13.2,-1.1),(.04,0,.22),84); render(OUT+'logo.png',1600,880,samples=160,transparent=True)
if w=='skills':
    # 炮艇
    reset(); world((.4,.5,.8),.4); o=[x for x in load(A+'gunship.glb') if x.type=='MESH'][0]; bpy.context.view_layer.update(); lo,hi=bounds([o]); ce=(lo+hi)/2
    area(ce+Vector((4,-6,5)),ce,2200,(1,.93,.85),3); area(ce+Vector((-6,-2,-2)),ce,2600,(1,.35,.06),4); area(ce+Vector((3,6,3)),ce,2600,(.2,.6,1),3); cam(ce+Vector((4.2,-10.5,-3.4)),ce,46); render(OUT+'sk_strike.png',512,512,samples=96,transparent=True)
