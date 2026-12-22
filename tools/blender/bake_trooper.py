import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *; from trooper import *; from vat import *
which=sys.argv[-1]; heavy=which=='heavy'
reset(); world(); M=mats('heavy' if heavy else 'legion'); r,m=rig()
r.data.pose_position='REST'; undersuit(m,M['rub'],False); k=Kit(M,False); ps=armor(k,heavy); attach(ps,r)
g=rifle(M,False,ratio=.10); r.data.pose_position='POSE'; setup_pose(r,g,gscale=1.3 if not heavy else 1.55); r.data.pose_position='REST'; bpy.context.view_layer.update()
# 枪保留原贴图 UV，另建 atlas UV
allp=ps+[m,g]
for o in allp:
    n=o.data.uv_layers[0].name if len(o.data.uv_layers) else None
    if o is g: o.data.uv_layers[0].name='src'
    else:
        while len(o.data.uv_layers): o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='src')
o=joined(allp,'T'); 
for mt in [s.material for s in o.material_slots]:
    for n in mt.node_tree.nodes:
        if n.type=='TEX_IMAGE' and not n.inputs[0].is_linked:
            uvn=mt.node_tree.nodes.new('ShaderNodeUVMap'); uvn.uv_map='src'; mt.node_tree.links.new(uvn.outputs[0],n.inputs[0])
        if n.type=='UVMAP': n.uv_map='src'
        if n.type=='NORMAL_MAP': n.uv_map='src'
u=o.data.uv_layers.new(name='atlas'); o.data.uv_layers.active=u; u.active_render=True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.003,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
print('## tris',len(o.data.polygons))
im=bake(o,1024,which)
for c in('col','emit','nrm'): save(im[c],f'{which}_{c}')
orm=np.ones_like(im['rough']); orm[...,1]=im['rough'][...,0]; orm[...,2]=im['metal'][...,0]; save(orm,f'{which}_orm')
r.data.pose_position='POSE'
bpy.ops.wm.save_as_mainfile(filepath=SP+f'/out/{which}.blend')
def act(n):
    r.animation_data.action=bpy.data.actions[n]
    try: r.animation_data.action_slot=bpy.data.actions[n].slots[0]
    except Exception: pass
export_vat(o,[('run','Jog_Fwd_Loop',14,True),('idle','Pistol_Idle_Loop',8,True)],which,flip=True,setact=act)
