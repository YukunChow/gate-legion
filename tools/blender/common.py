import bpy, math, sys, os
from mathutils import Vector, Matrix
# 工作目录：dl/ 放下载的原始素材，out/ tex/ 放中间产物；可用环境变量 GL_WORK 指定
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')); SP=os.environ.get('GL_WORK',ROOT+'/.work')
DL=SP+'/dl/'; OUT=SP+'/out/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def world(color=(0.55,0.65,0.8),s=0.7):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True
    bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value=(*color,1); bg.inputs[1].default_value=s
def sun(rot=(0.8,0.2,0.6),e=4,color=(1,0.95,0.85)):
    l=bpy.data.lights.new('sun','SUN'); l.energy=e; l.color=color; l.angle=0.05; o=bpy.data.objects.new('sun',l); o.rotation_euler=rot; bpy.context.scene.collection.objects.link(o); return o
def cam(loc,target,lens=50):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o; return o
def render(path,w,h,engine='CYCLES',samples=48,transparent=False):
    s=bpy.context.scene; s.render.engine=engine; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.render.film_transparent=transparent; s.render.filepath=path; s.render.image_settings.file_format='PNG'
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'
    if engine=='CYCLES':
        p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
        for d in p.devices: d.use=True
        s.cycles.device='GPU'; s.cycles.samples=samples; s.cycles.use_denoising=True
    bpy.ops.render.render(write_still=True)
def load(path):
    before=set(bpy.data.objects)
    e=path.lower().rsplit('.',1)[1]
    if e in('gltf','glb'): bpy.ops.import_scene.gltf(filepath=path)
    elif e=='fbx': bpy.ops.import_scene.fbx(filepath=path)
    elif e=='obj': bpy.ops.wm.obj_import(filepath=path)
    return [o for o in bpy.data.objects if o not in before]
def bounds(objs):
    dg=bpy.context.evaluated_depsgraph_get(); lo=Vector((1e9,)*3); hi=-lo
    for o in objs:
        if o.type!='MESH': continue
        ev=o.evaluated_get(dg); me=ev.to_mesh()
        for v in me.vertices:
            p=ev.matrix_world@v.co
            for i in range(3): lo[i]=min(lo[i],p[i]); hi[i]=max(hi[i],p[i])
        ev.to_mesh_clear()
    return lo,hi
def place(objs,x,y=0,size=2,by='max'):
    lo,hi=bounds(objs); d=hi-lo; s=size/(max(d) if by=='max' else d.z)
    e=bpy.data.objects.new('grp',None); bpy.context.scene.collection.objects.link(e)
    for o in objs:
        if o.parent is None or o.parent not in objs: o.parent=e
    e.scale=(s,)*3; e.location=(x-(lo.x+hi.x)/2*s,y-(lo.y+hi.y)/2*s,-lo.z*s); return e
def floor(color=(0.12,0.14,0.18)):
    bpy.ops.mesh.primitive_plane_add(size=200); o=bpy.context.object; m=bpy.data.materials.new('f'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=.7; o.data.materials.append(m); return o
