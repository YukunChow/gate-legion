import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from recolor import *
import glob
ZB=DL+'x_ships/Ultimate Spaceships - May 2021/'
def ship(n,texn,out,size,h0,h1,rgb,gain):
    reset(); c=readimg(ZB+n+'/Textures/'+texn); h,s,v=hsv(c); m=(h>h0)&(h<h1)&(s>.25); paint(c,m,rgb,gain); save(c,out+'_col')
    obs=[o for o in load(ZB+n+'/FBX/'+n+'.fbx')]; ms=[o for o in obs if o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active=ms[0]
    if len(ms)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.animation_data_clear(); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); lo,hi=bounds([o]); s=size/(hi-lo).x; c0=(lo+hi)/2
    o.data.transform(Matrix.Scale(s,4)@Matrix.Translation(-c0)); o.location=(0,0,0)
    mt=bpy.data.materials.new(out); mt.use_nodes=True; b=mt.node_tree.nodes['Principled BSDF']; t=mt.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(SP+'/tex/'+out+'_col.png'); mt.node_tree.links.new(t.outputs[0],b.inputs[0]); b.inputs['Roughness'].default_value=.45; b.inputs['Metallic'].default_value=.4
    o.data.materials.clear(); o.data.materials.append(mt); [setattr(p,'material_index',0) for p in o.data.polygons]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=ASSET+'models/'+out+'.glb',export_format='GLB',use_selection=True,export_image_format='WEBP',export_image_quality=84,export_animations=False); print('## ship',out,[round(x*s,2) for x in (hi-lo)],os.path.getsize(ASSET+'models/'+out+'.glb'))
ship('Executioner','Executioner_Blue.png','gunship',7,.5,.72,(1.,.42,.06),1.6); ship('Spitfire','Spitfire_Red.png','raider',5,2,3,CR,1)
