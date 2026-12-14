"""Small geometry runner for an isolated Blender scene. One mesh per module."""
import bpy, math, bmesh
from math import sin, cos, tau
from mathutils import Vector

def begin():
    scene=bpy.data.scenes.new("Seventh Night")
    bpy.context.window.scene=scene
    scene.unit_settings.system='NONE'
    return scene

palette={}
def mat(name, color, metal=0, rough=.45, glow=0):
    c=tuple(((int(color[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    m.diffuse_color=p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if glow:
        p.inputs['Emission Color'].default_value=(*c,1)
        p.inputs['Emission Strength'].default_value=glow
    palette[name]=m

def contact(name, a, b):
    assert abs(a-b)<1e-6,(name,a-b)
    print('seat',name,round(a-b,6))

class Module:
    def __init__(self, name):
        self.name=name
        self.verts=[]; self.faces=[]; self.ids=[]
    def face(self, idx, material):
        self.faces.append(idx); self.ids.append(material)
    def lathe(self,x,y,z,profile,n=32,phase=0,pattern=None,closed=False):
        """Each (radius, height, finish) starts one ring band in a continuous profile."""
        base=len(self.verts)
        for rad,h,_ in profile:
            for j in range(n):
                a=tau*j/n+phase
                self.verts.append((x+rad*cos(a),y+rad*sin(a),z+h))
        if not closed: self.face(list(reversed(range(base,base+n))),profile[0][2])
        for k,(_,_,finish) in enumerate(profile):
            if k==len(profile)-1 and not closed:break
            l=base+n*k; u=base+n*((k+1)%len(profile))
            for j in range(n):
                jj=(j+1)%n
                self.face([l+j,l+jj,u+jj,u+j],pattern(k,j,finish) if pattern else finish)
        if not closed:self.face(list(range(base+(len(profile)-1)*n,base+len(profile)*n)),profile[-1][2])
        return z+max(h for _,h,_ in profile)
    def block(self,x,y,z,w,d,h,m):
        start=len(self.verts)
        self.verts.extend((x+dx*w/2,y+dy*d/2,z+dz*h) for dz in (0,1) for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)])
        for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            self.face([start+i for i in f],m)
        return z+h
    def finish(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts,[],self.faces)
        keys=list(dict.fromkeys(self.ids))
        for m in keys: mesh.materials.append(palette[m])
        for f,i in zip(mesh.polygons,self.ids):f.material_index=keys.index(i)
        assert not mesh.validate()
        bm=bmesh.new(); bm.from_mesh(mesh)
        assert all(e.is_manifold for e in bm.edges)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        assert bm.calc_volume(signed=True)>0
        # Check all six projected extents, including hidden underside.
        for vec in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]:
            assert any(f.normal.dot(Vector(vec))>.4 for f in bm.faces)
        bm.to_mesh(mesh); bm.free()
        ob=bpy.data.objects.new(self.name,mesh)
        bpy.context.scene.collection.objects.link(ob)
        print(self.name, len(mesh.polygons),'faces, closed')
        return ob
