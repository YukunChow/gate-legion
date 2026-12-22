import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from vat import *
K=DL+'x_sci-fi_essentials_kit_models/glTF/'; MB=DL+'x_animated_mech_pack_-_march_2021/Animated Mech Pack - March 2021/Blends/'
def setter(arm):
    def f(n):
        arm.animation_data_create()
        for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
        a=bpy.data.actions[n]; arm.animation_data.action=a
        try: arm.animation_data.action_slot=a.slots[0]
        except Exception: pass
    return f
def getgltf(n):
    reset(); obs=load(K+n+'.gltf'); ic=[o for o in obs if o.name.startswith('Icosphere')]
    for o in ic: bpy.data.objects.remove(o)
    ms=[o for o in bpy.data.objects if o.type=='MESH']; arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    print('##',n,[(o.name,len(o.data.polygons),[m.type for m in o.modifiers],o.parent.name if o.parent else None,o.parent_type) for o in ms],[a.name for a in bpy.data.actions])
    if len(ms)>1:
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active=ms[0]; bpy.ops.object.join()
    return ms[0],arm
def getmech(n):
    bpy.ops.wm.open_mainfile(filepath=MB+n+'.blend'); o=bpy.data.objects[n]; return o,bpy.data.objects['RobotArmature']
def deci(o,r):
    if r<1:
        bpy.context.view_layer.objects.active=o
        m=o.modifiers.new('d','DECIMATE'); m.ratio=r; 
        while o.modifiers[0]!=m: o.modifiers.move(len(o.modifiers)-1,0) if o.modifiers[-1]==m else None
def size(o,arm,act,target,axis):
    setter(arm)(act); bpy.context.scene.frame_set(int(bpy.data.actions[act].frame_range[0])); lo,hi=bounds([o]); return target/((hi-lo)[axis])
def vat(o,arm,name,clips,ratio,target,axis,flip=False):
    s=size(o,arm,clips[0][1],target,axis); deci(o,ratio); export_vat(o,clips,name,flip=flip,scale=s,setact=setter(arm))
def tex(m_name,col,emit=None,orm=None,nrm=None,rough=.55,metal=.35):
    m=bpy.data.materials.new(m_name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    def t(n,cs):
        x=nt.nodes.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(SP+'/tex/'+n+'.png',check_existing=True); x.image.colorspace_settings.name=cs; return x
    nt.links.new(t(col,'sRGB').outputs[0],b.inputs['Base Color'])
    if emit: nt.links.new(t(emit,'sRGB').outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=3
    if orm:
        s=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t(orm,'Non-Color').outputs[0],s.inputs[0]); nt.links.new(s.outputs[1],b.inputs['Roughness']); nt.links.new(s.outputs[2],b.inputs['Metallic'])
    else: b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if nrm: k=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t(nrm,'Non-Color').outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal'])
    return m
def glb(o,arm,name,acts,mat,ratio=1,target=1,axis=2):
    s=size(o,arm,acts[0],target,axis); deci(o,ratio); o.data.materials.clear(); o.data.materials.append(mat)
    for p in o.data.polygons: p.material_index=0
    for a in list(bpy.data.actions):
        if a.name not in acts: bpy.data.actions.remove(a)
    for x in list(bpy.data.objects):
        if x not in(o,arm): bpy.data.objects.remove(x)
    if arm.animation_data: arm.animation_data.action=None
    r=bpy.data.objects.new('root',None); bpy.context.scene.collection.objects.link(r); arm.parent=r; r.scale=(s,)*3
    if o.parent is None: o.parent=arm
    bpy.ops.export_scene.gltf(filepath=ASSET+'models/'+name+'.glb',export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_animation_mode='ACTIONS',export_apply=False,export_yup=True,export_optimize_animation_size=True)
    print('## GLB',name,round(os.path.getsize(ASSET+'models/'+name+'.glb')/1e6,2),'MB scale',s)
w=sys.argv[-1]
if w=='crawler': o,a=getgltf('Enemy_QuadShell'); vat(o,a,w,[('run','Run',12,True)],.105,1.75,0)
if w=='drone': o,a=getgltf('Enemy_EyeDrone'); vat(o,a,w,[('run','Idle',8,True)],.24,1.25,0)
if w=='brute': o,a=getgltf('Enemy_Trilobite'); vat(o,a,w,[('run','Walk',14,True)],.24,3.3,0)
if w=='mech': o,a=getmech('Mike'); vat(o,a,w,[('run','Walk',14,True),('idle','Idle',6,True),('shoot','Shoot',6,True)],.62,3.5,2,flip=True)
if w=='siege': o,a=getgltf('Enemy_Trilobite'); glb(o,a,w,['Walk','Idle','Attack','Hit','TurnOff','AttackAuto','Run'],tex('siege','brute_col','brute_emit','brute_orm','brute_nrm'),1,9,0)
if w=='executioner': o,a=getmech('Stan'); glb(o,a,w,['Walk','Idle','Punch','Shoot','Death','HitRecieve_1','Jump','Run'],tex('exec','exec_col'),1,8.5,2)
if w=='warlord': o,a=getmech('George'); glb(o,a,w,['Walk','Idle','Punch','Shoot','Death','HitRecieve_1','Jump','Run'],tex('war','george_col'),1,8.5,2)
if w=='overseer': o,a=getgltf('Enemy_EyeDrone'); glb(o,a,w,['Idle','Attack','Charging','Hit','Look'],tex('over','foe_col','foe_emit','foe_orm','foe_nrm'),1,6,0)
