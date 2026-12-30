# The suitcase, one layer at a time. blender -b -P case.py -- <out folder> <samples> [layer ...]
import bpy, bmesh, math, sys
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]; out=a[0]; samples=int(a[1]); only=a[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=bpy.context.collection
def lin(h):
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v]+[1]
def mat(n,h,rough=.45,metal=0,coat=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(h); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value=coat
    return m
green=mat('green','#14614b',.32,0,.35); pink=mat('pink','#ffa3c0',.5); lining=mat('lining','#f78fb1',.85); black=mat('black','#141615',.45); white=mat('white','#f6f2ea',.7); brass=mat('brass','#e0b465',.25,1); dark=mat('dark','#0d3428',.6)
layers={}
def add(layer,ob,m=None):
    if m: ob.data.materials.append(m)
    layers.setdefault(layer,[]).append(ob); return ob
def rbox(name,x,y,z,r,edge=.03,open_top=False,thick=0,seg=10):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(x,y,z),verts=bm.verts)
    v=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)>1e-4]
    bmesh.ops.bevel(bm,geom=v,offset=r,segments=seg,affect='EDGES',profile=.5)
    if open_top: bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.z>.9],context='FACES')
    low=[e for e in bm.edges if all(abs(q.co.z+z/2)<1e-4 for q in e.verts)]
    if not open_top: low+=[e for e in bm.edges if all(abs(q.co.z-z/2)<1e-4 for q in e.verts)]
    if edge: bmesh.ops.bevel(bm,geom=low,offset=edge,segments=6,affect='EDGES',profile=.5)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob=bpy.data.objects.new(name,me); C.objects.link(ob)
    for p in me.polygons: p.use_smooth=True
    if thick:
        s=ob.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=-1; s.material_offset=1
    w=ob.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True
    return ob
def tube(name,pts,rad,cyc=False,kind='POLY'):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=rad; cu.bevel_resolution=6; cu.use_fill_caps=True
    sp=cu.splines.new(kind); sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    sp.use_cyclic_u=cyc
    if kind=='NURBS': sp.order_u=4; sp.use_endpoint_u=True
    ob=bpy.data.objects.new(name,cu); C.objects.link(ob); return ob
def text(s,size,loc,m,layer,rot=0,ext=.004):
    cu=bpy.data.curves.new('t','FONT'); cu.body=s; cu.size=size; cu.extrude=ext; cu.align_x='CENTER'; cu.align_y='CENTER'
    cu.font=bpy.data.fonts.load('C:/Windows/Fonts/ariblk.ttf'); ob=bpy.data.objects.new('t',cu); C.objects.link(ob); ob.location=loc; ob.rotation_euler[2]=rot; return add(layer,ob,m)
def outline(x,y,r,z,n=10):
    p=[]
    for cx,cy,a0 in ((x/2-r,y/2-r,0),(-x/2+r,y/2-r,90),(-x/2+r,-y/2+r,180),(x/2-r,-y/2+r,270)):
        for i in range(n+1):
            t=math.radians(a0+90*i/n); p.append((cx+r*math.cos(t),cy+r*math.sin(t),z))
    return p
X,Y,H,R=4.4,3.0,.62,.42
# bottom shell
b=rbox('bottom',X,Y,H,R,.16,True,.07); b.location.z=H/2; add('bottom',b,green); b.data.materials.append(lining)
add('bottom',tube('rim',outline(X-.02,Y-.02,R,H),.045,True),black)
add('bottom',tube('grip',[(-.62,-Y/2+.02,.34),(-.62,-Y/2-.26,.34),(-.4,-Y/2-.3,.34),(.4,-Y/2-.3,.34),(.62,-Y/2-.26,.34),(.62,-Y/2+.02,.34)],.075,False,'NURBS'),black)
for y in (-1.05,1.05):
    bpy.ops.mesh.primitive_cylinder_add(radius=.17,depth=.2,location=(X/2+.09,y,.2),rotation=(math.pi/2,0,0),vertices=48); w=bpy.context.object; bpy.ops.object.shade_smooth(); w.modifiers.new('b','BEVEL').width=.03; add('bottom',w,black)
# lid
l=rbox('lid',X,Y,H,R,.16,True,.07); l.rotation_euler[0]=math.pi; l.location.z=H*1.5; add('lid',l,green); l.data.materials.append(lining)
add('lid',tube('rim2',outline(X-.02,Y-.02,R,H+.03),.045,True),black)
for x in (-1.1,1.1):
    e,y0,z1=.18,Y/2+.012,H*2+.012; pf=[(-y0,H+.02)]+[(-y0+e-e*math.cos(math.radians(t*9)),z1-e+e*math.sin(math.radians(t*9))) for t in range(11)]; pf+=[(-y,z) for y,z in reversed(pf)]
    bs=bmesh.new(); rw=[[bs.verts.new((x+w,y,z)) for w in (-.15,.15)] for y,z in pf]
    for g1,g2 in zip(rw,rw[1:]): bs.faces.new((g1[0],g1[1],g2[1],g2[0]))
    bmesh.ops.recalc_face_normals(bs,faces=bs.faces); ms=bpy.data.meshes.new('strap'); bs.to_mesh(ms); bs.free(); s=bpy.data.objects.new('strap',ms); C.objects.link(s); s.modifiers.new('s','SOLIDIFY').thickness=.035; s.modifiers['s'].offset=0
    for q in ms.polygons: q.use_smooth=True
    add('lid',s,pink)
    k=rbox('buckle',.44,.3,.06,.06,.02); k.location=(x,-.7,H*2+.05); add('lid',k,brass)
t=rbox('tag',.95,.5,.05,.1,.02); t.location=(0,.55,H*2+.025); add('lid',t,white); text('KIDHAR?',.17,(0,.55,H*2+.053),black,'lid')
# passport
p=rbox('passport',1.15,1.6,.13,.09,.03); p.rotation_euler[2]=.22; p.location=(-1.15,.1,.3); add('passport',p,black)
pg=rbox('pages',1.12,1.56,.09,.06,0); pg.rotation_euler[2]=.22; pg.location=(-1.13,.09,.3); add('passport',pg,white)
def on(cx,cy,r,x,y): return (cx+x*math.cos(r)-y*math.sin(r),cy+x*math.sin(r)+y*math.cos(r))
q=on(-1.15,.1,.22,0,.45); text('PASSPORT',.155,(*q,.367),brass,'passport',.22)
q=on(-1.15,.1,.22,0,-.12); bpy.ops.mesh.primitive_torus_add(major_radius=.27,minor_radius=.016,major_segments=64,location=(*q,.367)); add('passport',bpy.context.object,brass)
for sx,ang in ((.45,0),(1,math.pi/2)):
    bpy.ops.mesh.primitive_torus_add(major_radius=.27,minor_radius=.011,major_segments=64,location=(*q,.367)); e=bpy.context.object; e.scale=(sx,1,1) if ang==0 else (1,.4,1); e.rotation_euler[2]=.22; add('passport',e,brass)
# tickets
for i,(m,ang,dx,dy) in enumerate(((white,.34,.18,.16),(pink,.1,0,0))):
    cx,cy,z=.35+dx,.1+dy,.3+i*.06; k=rbox('ticket',1.9,.86,.03,.08,.008); k.location=(cx,cy,z); k.rotation_euler[2]=ang; add('tickets',k,m)
    text('ENTRY',.3,(*on(cx,cy,ang,-.22,.06),z+.018),black,'tickets',ang)
    text('ADMIT ONE',.1,(*on(cx,cy,ang,-.22,-.2),z+.018),black,'tickets',ang)
    for j in range(9):
        bpy.ops.mesh.primitive_cylinder_add(radius=.018,depth=.004,location=(*on(cx,cy,ang,.52,-.34+j*.085),z+.018)); add('tickets',bpy.context.object,black)
    text('12',.26,(*on(cx,cy,ang,.72,0),z+.018),black,'tickets',ang+math.pi/2)
# map: folded panels
bm=bmesh.new(); n=6; W,D=2.9,1.9; rows=[]
for i in range(n+1): rows.append([bm.verts.new((-W/2+W*i/n,s*D/2,.3+(.17 if i%2 else 0))) for s in (-1,1)])
uv=bm.loops.layers.uv.new()
for i in range(n):
    f=bm.faces.new((rows[i][0],rows[i+1][0],rows[i+1][1],rows[i][1]))
    for lp,u in zip(f.loops,((i/n,0),((i+1)/n,0),((i+1)/n,1),(i/n,1))): lp[uv].uv=u
me=bpy.data.meshes.new('map'); bm.to_mesh(me); bm.free(); mo=bpy.data.objects.new('map',me); C.objects.link(mo); so=mo.modifiers.new('s','SOLIDIFY'); so.thickness=.02
im=bpy.data.images.new('m',580,380); px=[0.0]*(580*380*4)
def land(u,v): return math.sin(u*5.2+1)+math.sin(v*4.4+u*3)+.5*math.sin(u*13+v*9)>.45
route=[(.12,.3),(.3,.62),(.5,.42),(.68,.7),(.88,.5)]
for y in range(380):
    for x in range(580):
        u,v=x/580,y/380; c=(.80,.90,.86) if not land(u,v) else (.965,.945,.905)
        if (x%96<2 or y%95<2): c=tuple(k*.93 for k in c)
        for (x0,y0),(x1,y1) in zip(route,route[1:]):
            ax,ay,bx,by=x0*580,y0*380,x1*580,y1*380; t=max(0,min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2))); d=math.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay))
            if d<4.5: c=(.06,.09,.08)
        for (x0,y0) in route:
            d=math.hypot(x-x0*580,y-y0*380)
            if d<17: c=(.06,.09,.08)
            if d<12: c=(1,.56,.72)
        i=(y*580+x)*4; px[i:i+4]=[*c,1]
im.pixels=px; mm=mat('map','#ffffff',.8); tx=mm.node_tree.nodes.new('ShaderNodeTexImage'); tx.image=im; mm.node_tree.links.new(tx.outputs[0],mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
mo.rotation_euler[2]=-.12; add('map',mo,mm)
# key
def T(x,y,z=.36): return (.1+x,.0+y,z)
g=rbox('fob',1.5,.62,.12,.3,.04); g.location=T(-.75,.1); add('key',g,pink); text('12',.4,T(-.85,.1,.424),black,'key')
bpy.ops.mesh.primitive_torus_add(major_radius=.17,minor_radius=.026,location=T(.03,.1),major_segments=48); add('key',bpy.context.object,brass)
bpy.ops.mesh.primitive_torus_add(major_radius=.24,minor_radius=.065,location=T(.38,.04),major_segments=48); add('key',bpy.context.object,brass)
add('key',tube('stem',[T(.6,0),T(1.5,-.16)],.06),brass)
for x,y in ((1.42,-.29),(1.24,-.26)):
    k=rbox('bit',.11,.26,.08,.015,.01); k.location=T(x,y); k.rotation_euler[2]=-.18; add('key',k,brass)
# guide's pennant
add('flag',tube('stick',[(-1.7,-.7,.36),(1.65,.62,.36)],.045),brass)
bm=bmesh.new(); N=28; g0=[]; d=Vector((3.35,1.32,0)).normalized(); up=Vector((-d.y,d.x,0)); base=Vector((1.55,.58,.36))
for i in range(N+1):
    t=i/N; h=.62*(1-t)+.0; row=[]
    for k in (0,.5,1): 
        pt=base-d*(.03+(1-0)*0)-d*(k*1.15*(1))+up*0; row.append(pt)
    g0.append(row)
vs=[]; M=10
for i in range(N+1):
    t=i/N; row=[]
    for k in range(M+1):
        s=k/M; a0=base-d*(s*1.25); tip=base-d*.62+up*1.55; pt=a0.lerp(tip,t); pt.z=.36+.09*math.sin(t*7)*min(1,t*3); row.append(bm.verts.new(pt))
    vs.append(row)
for i in range(N):
    for k in range(M): bm.faces.new((vs[i][k],vs[i][k+1],vs[i+1][k+1],vs[i+1][k]))
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.001); me=bpy.data.meshes.new('pen'); bm.to_mesh(me); bm.free(); pe=bpy.data.objects.new('pen',me); C.objects.link(pe); pe.modifiers.new('s','SOLIDIFY').thickness=.02
for f in me.polygons: f.use_smooth=True
add('flag',pe,pink)
# camera and light
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=6; co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co
el,az=math.radians(38),math.radians(-62); aim=Vector((0,0,.6)); dr=Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el))); co.location=aim+dr*20; co.rotation_euler=(-dr).to_track_quat('-Z','Y').to_euler()
def area(loc,size,power,col='#ffffff'):
    L=bpy.data.lights.new('a','AREA'); L.size=size; L.energy=power; L.color=lin(col)[:3]; o=bpy.data.objects.new('a',L); C.objects.link(o); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-5,-4,8),4,900); area((6,-5,4),5,260,'#ffe3ec'); area((2,7,5),4,420)
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.38
S.render.engine='CYCLES'; S.cycles.samples=samples; S.cycles.use_denoising=True; S.cycles.max_bounces=6; S.render.threads_mode='FIXED'; S.render.threads=8
S.render.resolution_x=1200; S.render.resolution_y=900; S.render.film_transparent=True; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
if only==['all']:
    lift={'bottom':0,'passport':.9,'tickets':1.55,'map':2.3,'key':3.1,'flag':3.75,'lid':4.6}
    for n,obs in layers.items():
        for o in obs: o.location.z+=lift[n]
    cam.ortho_scale=9; S.render.resolution_x=700; S.render.resolution_y=1000; aim.z=2.9; co.location=aim+dr*20; S.render.filepath=out+'/all.png'; bpy.ops.render.render(write_still=True)
else:
    for n in (only or layers):
        for k,obs in layers.items():
            for o in obs: o.hide_render=k!=n
        S.render.filepath=f'{out}/{n}.png'; bpy.ops.render.render(write_still=True)
