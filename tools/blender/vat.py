from common import *
import numpy as np, json, bmesh, os
ASSET=ROOT+'/public/assets/'
os.makedirs(ASSET+'models',exist_ok=True); os.makedirs(SP+'/tex',exist_ok=True)
def cycles(samples=24):
    s=bpy.context.scene; s.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=True
    s.cycles.device='GPU'; s.cycles.samples=samples; s.render.bake.margin=6
def chan(m,ch):
    """材质某通道的输出 socket 或常量"""
    b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]
    i=b.inputs[{'col':'Base Color','rough':'Roughness','metal':'Metallic','emit':'Emission Color'}[ch]]
    st=b.inputs['Emission Strength'].default_value if ch=='emit' else 1
    if i.is_linked: return i.links[0].from_socket,None,st
    return None,i.default_value,st
def bake(obj,size,name,normal=True,maps=('col','emit','rough','metal')):
    s=bpy.context.scene; cycles(16); bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active=obj
    imgs={}; mats=[x.material for x in obj.material_slots]
    def run(ch,typ,cs):
        im=bpy.data.images.new(name+'_'+ch,size,size,float_buffer=False); im.colorspace_settings.name=cs; ns=[]
        for m in mats:
            t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; m.node_tree.nodes.active=t; t.select=True; ns.append((m,t))
        bpy.ops.object.bake(type=typ,use_clear=True,margin=6)
        for m,t in ns: m.node_tree.nodes.remove(t)
        a=np.empty(size*size*4,np.float32); im.pixels.foreach_get(a); imgs[ch]=a.reshape(size,size,4).copy()
    for ch in maps:
        und=[]
        for m in mats:
            nt=m.node_tree; out=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0]; old=out.inputs[0].links[0].from_socket
            e=nt.nodes.new('ShaderNodeEmission'); so,v,st=chan(m,ch)
            if so: nt.links.new(so,e.inputs[0])
            else: e.inputs[0].default_value=(v,v,v,1) if isinstance(v,(int,float)) else (*tuple(v)[:3],1)
            if ch=='emit': e.inputs[1].default_value=1 if st>0 else 0
            nt.links.new(e.outputs[0],out.inputs[0]); und.append((nt,out,old,e))
        run(ch,'EMIT','sRGB' if ch in('col','emit') else 'Non-Color')
        for nt,out,old,e in und: nt.links.new(old,out.inputs[0]); nt.nodes.remove(e)
    if normal: run('nrm','NORMAL','Non-Color')
    return imgs
def save(a,name):
    h,w=a.shape[:2]; im=bpy.data.images.new('s_'+name,w,h); im.colorspace_settings.name='Non-Color'; b=np.ones((h,w,4),np.float32); b[...,:3]=a[...,:3]; im.pixels.foreach_set(b.ravel()); im.filepath_raw=SP+'/tex/'+name+'.png'; im.file_format='PNG'; im.save()
def joined(parts,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True); bpy.context.view_layer.objects.active=o
        for m in list(o.modifiers):
            if m.type!='ARMATURE':
                bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name=name
    arm=[m for m in o.modifiers if m.type=='ARMATURE']
    for m in arm[1:]: o.modifiers.remove(m)
    return o
def export_vat(obj,clips,name,flip=False,scale=1.0,setact=None,extra=None):
    """clips: [(clipName, action, nframes, loop)]"""
    sc=bpy.context.scene
    def ev():
        dg=bpy.context.evaluated_depsgraph_get(); e=obj.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); return e,me
    def grab(me,mw):
        n=len(me.vertices); co=np.empty(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); M=np.array(mw,np.float32); co=co@M[:3,:3].T+M[:3,3]
        ln=np.empty(len(me.loops)*3,np.float32); me.corner_normals.foreach_get('vector',ln); ln=ln.reshape(-1,3)@np.linalg.inv(M[:3,:3]); ln/=np.linalg.norm(ln,axis=1,keepdims=True)+1e-9
        return co,ln
    def conv(a):
        b=np.stack([a[:,0],a[:,2],-a[:,1]],1); 
        if flip: b[:,0]*=-1; b[:,2]*=-1
        return b
    if setact: setact(clips[0][1]); 
    sc.frame_set(0); e,me=ev(); co,ln=grab(me,e.matrix_world)
    nl=len(me.loops); lv=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',lv); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    key={}; remap=np.empty(nl,np.int32); reps=[]
    qn=np.round(ln*24).astype(int); qu=np.round(uv*4096).astype(int)
    for i in range(nl):
        k=(lv[i],*qn[i],*qu[i]); j=key.get(k)
        if j is None: j=len(reps); key[k]=j; reps.append(i)
        remap[i]=j
    reps=np.array(reps); tri=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('loops',tri); idx=remap[tri]
    V=len(reps); nloops=nl; e.to_mesh_clear()
    P=[];Nn=[];info={}; f=0
    for cn,act,nf,loop in clips:
        if setact: setact(act)
        a=bpy.data.actions[act] if act else None; a0,a1=(a.frame_range if a else (0,1))
        for i in range(nf):
            t=a0+(a1-a0)*i/(nf if loop else max(1,nf-1)); sc.frame_set(int(t),subframe=t-int(t)); e,me=ev(); co,ln=grab(me,e.matrix_world); assert len(me.loops)==nloops
            P.append(conv(co[lv[reps]])*scale); Nn.append(conv(ln[reps])); e.to_mesh_clear()
        info[cn]=dict(start=f,count=nf,dur=float((a1-a0)/24) if a else 1); f+=nf
    P=np.stack(P); Nn=np.stack(Nn); lo=P.min((0,1)); hi=P.max((0,1))
    W=2048; tot=f*V; H=int(np.ceil(tot/W)); 
    pos=np.zeros((W*H,4),np.float16); pos[:tot,:3]=P.reshape(-1,3); nr=np.zeros((W*H,4),np.uint8); nr[:tot,:3]=np.clip(np.round((Nn.reshape(-1,3)*.5+.5)*255),0,255)
    u=uv[reps].astype(np.float32).copy(); u[:,1]=1-u[:,1]
    hd=dict(verts=V,tris=len(idx)//3,frames=f,w=W,h=H,clips=info,min=[float(x) for x in lo],max=[float(x) for x in hi],**(extra or {}))
    js=json.dumps(hd).encode(); js+=b' '*((4-len(js)%4)%4)
    with open(ASSET+'models/'+name+'.vat','wb') as fo:
        fo.write(np.array([len(js)],np.uint32).tobytes()); fo.write(js); fo.write(u.tobytes()); fo.write(idx.astype(np.uint32).tobytes()); fo.write(pos.tobytes()); fo.write(nr.tobytes())
    print('## VAT',name,'V',V,'T',len(idx)//3,'F',f,'bbox',[round(float(x),2) for x in lo],[round(float(x),2) for x in hi],'MB',round(os.path.getsize(ASSET+'models/'+name+'.vat')/1e6,2))
