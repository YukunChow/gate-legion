import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *; from trooper import *; from vat import *
PH=DL+'ph/'
def newmat(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree,m.node_tree.nodes['Principled BSDF']
class NT:
    def __init__(s,nt): s.nt=nt; s.N=nt.nodes; s.L=nt.links
    def n(s,t,**k):
        x=s.N.new('ShaderNode'+t)
        for a,v in k.items(): setattr(x,a,v)
        return x
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: s.L.new(v,x.inputs[i])
        return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=mode)
        for i,v in((0,f),(6,a),(7,b)):
            if isinstance(v,(int,float)): x.inputs[i].default_value=v if i==0 else (v,v,v,1)
            elif isinstance(v,tuple): x.inputs[i].default_value=(*v,1)[:4]
            else: s.L.new(v,x.inputs[i])
        return x.outputs[2]
    def img(s,p,vec,cs='sRGB'):
        x=s.n('TexImage'); x.image=bpy.data.images.load(PH+p,check_existing=True); x.image.colorspace_settings.name=cs; s.L.new(vec,x.inputs[0]); return x.outputs[0]
    def band(s,v,c,hw,soft=.01):  # 1 在 |v-c|<hw
        d=s.math('ABSOLUTE',s.math('SUBTRACT',v,c)); r=s.n('MapRange'); r.inputs[1].default_value=hw-soft; r.inputs[2].default_value=hw+soft; r.inputs[3].default_value=1; r.inputs[4].default_value=0; s.L.new(d,r.inputs[0]); return r.outputs[0]
    def ramp(s,v,a,b,x=0.,y=1.):
        r=s.n('MapRange'); r.inputs[1].default_value=a; r.inputs[2].default_value=b; r.inputs[3].default_value=x; r.inputs[4].default_value=y; s.L.new(v,r.inputs[0]); return r.outputs[0]
RWD=4.2; TL=16.8  # 路面：半宽 4.2m，贴图一格长 16.8m（1024x2048）
def road(zone):
    reset(); bpy.ops.mesh.primitive_plane_add(size=1); o=bpy.context.object; o.scale=(RWD*2,TL,1); bpy.ops.object.transform_apply(scale=True)
    m,nt,b=newmat('road'); T=NT(nt); o.data.materials.append(m)
    tc=T.n('TexCoord'); sx=T.n('SeparateXYZ'); T.L.new(tc.outputs['Object'],sx.inputs[0]); X,Y=sx.outputs[0],sx.outputs[1]
    uv=T.n('SeparateXYZ'); T.L.new(tc.outputs['UV'],uv.inputs[0]); U,V=uv.outputs[0],uv.outputs[1]
    # 无缝：用 V 方向圆环做噪声坐标
    ang=T.math('MULTIPLY',V,2*math.pi); cv=T.n('CombineXYZ'); T.L.new(X,cv.inputs[0]); T.L.new(T.math('MULTIPLY',T.math('SINE',ang),TL/6.283),cv.inputs[1]); T.L.new(T.math('MULTIPLY',T.math('COSINE',ang),TL/6.283),cv.inputs[2])
    def noise(sc,det=6,ro=.6): x=T.n('TexNoise'); x.inputs['Scale'].default_value=sc; x.inputs['Detail'].default_value=det; x.inputs['Roughness'].default_value=ro; T.L.new(cv.outputs[0],x.inputs[0]); return x.outputs[0]
    tilec=T.n('CombineXYZ'); T.L.new(T.math('MULTIPLY',U,2.),tilec.inputs[0]); T.L.new(T.math('MULTIPLY',V,4.),tilec.inputs[1]); tv=tilec.outputs[0]
    big,mid=noise(.35),noise(1.6)
    col=T.img('asphalt_02_Diffuse.jpg',tv); g={1:(.62,.66,.74),2:(.66,.47,.40),3:(.26,.29,.40)}[zone]; col=T.mix(1.,col,g,'MULTIPLY'); rough=T.ramp(big,.42,.58,.12,.62) if zone==3 else T.ramp(big,.35,.65,.55,.9); nm='asphalt_02_nor_gl.jpg'; metal=0.
    col=T.mix(T.ramp(big,.3,.7,0,.55),col,T.mix(1.,col,(.55,.55,.58),'MULTIPLY'))
    # 轮胎拖痕
    for c in(-2.65,-1.45,1.45,2.65): col=T.mix(T.math('MULTIPLY',T.band(X,c,.16,.14),T.ramp(mid,.35,.65,.1,.55)),col,(.015,.016,.02))
    worn=T.ramp(noise(7,8,.75),.40,.52)  # 标线磨损
    def paint(col,mask,c,k=1.): return T.mix(T.math('MULTIPLY',T.math('MULTIPLY',mask,worn),k),col,c)
    saw=T.math('FRACT',T.math('MULTIPLY',V,4.)); dash=T.band(saw,.5,.27,.004)
    white=(.80,.82,.84) if zone!=2 else (.9,.62,.18)
    em=(0,0,0); acc={1:(.95,.55,.03),2:(.95,.42,.02),3:(.05,.7,1.)}[zone]
    if zone!=3: col=paint(col,T.math('MULTIPLY',T.band(X,0,.075,.008),dash),white)
    col=paint(col,T.math('MAXIMUM',T.band(X,-3.55,.05,.008),T.band(X,3.55,.05,.008)),white)
    # 边缘黄黑警示带
    diag=T.math('FRACT',T.math('MULTIPLY',T.math('ADD',X,Y),1/.8*1.0)) ; st=T.band(diag,.5,.25,.01)
    edge=T.math('MAXIMUM',T.band(X,-3.98,.2,.01),T.band(X,3.98,.2,.01)); col=T.mix(edge,col,T.mix(T.math('MULTIPLY',st,T.ramp(noise(7,8,.75),.30,.42)),(.03,.032,.038),acc if zone!=3 else (.10,.11,.14)))
    # 钢制伸缩缝
    joint=T.band(V,.5,.0085,.0008); teeth=T.band(V,.5,.0022,.0006); col=T.mix(joint,col,(.16,.17,.19)); col=T.mix(teeth,col,(.01,.01,.012))
    if zone==3:
        e=T.math('MAXIMUM',T.math('MULTIPLY',T.band(X,0,.045,.006),dash),T.math('MAXIMUM',T.band(X,-3.70,.03,.005),T.band(X,3.70,.03,.005))); ecol=T.mix(T.band(X,0,1,.01),(.02,.55,1.),(1.,.12,.62)); T.L.new(T.mix(e,(0,0,0),ecol),b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1
    # 裂纹
    vo=T.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value=.55; wp=T.n('VectorMath',operation='ADD'); T.L.new(cv.outputs[0],wp.inputs[0]); nn=T.n('TexNoise'); nn.inputs['Scale'].default_value=3; T.L.new(cv.outputs[0],nn.inputs[0]); T.L.new(nn.outputs[1],wp.inputs[1]); T.L.new(wp.outputs[0],vo.inputs['Vector'])
    crack=T.math('MULTIPLY',T.ramp(vo.outputs[0],.0,.012,1,0),T.ramp(big,.52,.6)); 
    if zone==1: col=T.mix(T.math('MULTIPLY',crack,.8),col,(.02,.02,.025))
    if zone==2: T.L.new(T.mix(T.math('MULTIPLY',T.ramp(vo.outputs[0],.0,.02,1,0),T.ramp(big,.55,.62)),(0,0,0),(1.,.25,.02)),b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1
    T.L.new(col,b.inputs['Base Color']); T.L.new(rough,b.inputs['Roughness']); b.inputs['Metallic'].default_value=metal
    k=T.n('NormalMap'); k.inputs[0].default_value=.8; T.L.new(T.img(nm,tv,'Non-Color'),k.inputs[1]); T.L.new(k.outputs[0],b.inputs['Normal'])
    im=bake(o,2048,f'road{zone}',maps=('col','rough','metal','emit'))
    save(im['col'],f'road{zone}_col'); save(im['nrm'],f'road{zone}_nrm'); orm=np.ones_like(im['rough']); orm[...,1]=im['rough'][...,0]; orm[...,2]=im['metal'][...,0]; save(orm,f'road{zone}_orm')
    if zone!=1: save(im['emit'],f'road{zone}_emit')
    print('## road',zone)
if __name__=='__main__': road(int(sys.argv[-1]))
