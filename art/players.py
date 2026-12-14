"""Eight original seated characters with independently articulated skull and hand.
Run using art/build.sh. Units are 1/444 of a seat, centre of neck at z=.45.
The forward axis is -Y. The portrait atlas provides fur and tailoring colours.
"""
import sys,os,math
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
sys.path.insert(0,root+'/art')
from forge import *
from math import pi, exp, sqrt
scene=begin()
scene.name='Night Shift'
mat('Tailoring','ffffff',0,.84)
mat('Watch gold','f4ae49',.65,.26)
mat('Pearl','fff4d5',.08,.18)
mat('Whiskers','c99d6c')
mat('Satin','602617')
mat('Leather','351815',0,.35)
mat('Card stock','f3ca8d')
mat('Card ink','841d12')
mat('Black horn','27191d',.08,.23)
atlas=palette['Tailoring']
nodes=atlas.node_tree.nodes
img=nodes.new('ShaderNodeTexImage')
img.image=bpy.data.images.load(root+'/public/art/cast.webp')
img.image.pack()
# Both paths are stored in the library, including when the atlas is packed.
img.image.filepath_raw='//../public/art/cast.webp'
for packed in img.image.packed_files:
    packed.filepath=img.image.filepath_raw
atlas.node_tree.links.new(img.outputs['Color'],next(n for n in nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'])

# Each muzzle has a separate projection, width, bridge, and eye sockets.
# Profiles run from crown through jaw to chin as (height, left, right).
heads=[
('Fox',(311,194,57,74),[(219,162),(305,139)],[(62,243,278),(73,195,297),(105,161,321),(130,144,354),(148,134,370),(169,126,354),(199,108,334),(218,143,325),(239,197,317),(250,256,298)]),
('Raccoon',(242,196,62,52),[(188,177),(270,159)],[(70,175,228),(89,133,292),(124,115,328),(153,90,383),(181,82,388),(204,70,368),(231,61,337),(252,99,298),(268,168,252)]),
('Cat',(217,206,38,39),[(176,192),(257,164)],[(49,196,241),(69,155,293),(109,98,322),(158,83,348),(184,57,365),(210,52,356),(244,77,319),(267,116,268),(276,193,248)]),
('Bear',(252,192,77,70),[(200,135),(280,151)],[(61,181,252),(85,130,295),(123,91,323),(172,70,346),(203,60,344),(242,112,324),(270,178,301),(286,225,265)]),
('Wolf',(259,224,59,84),[(200,150),(286,139)],[(41,200,261),(64,169,307),(97,143,330),(139,119,346),(161,100,378),(196,103,364),(211,149,330),(249,211,298),(264,241,274)]),
('Owl',(254,181,33,60),[(190,141),(288,123)],[(42,191,288),(54,150,328),(84,108,346),(141,86,367),(190,79,376),(221,91,355),(239,158,322),(246,212,279)]),
('Panther',(196,100,66,62),[(150,85),(253,63)],[(14,196,259),(29,153,283),(58,116,305),(96,102,325),(138,107,321),(169,138,293),(191,164,253),(197,180,216)]),
('Hare',(260,159,41,48),[(210,114),(300,146)],[(30,178,240),(45,150,285),(82,119,314),(133,116,337),(163,119,335),(194,151,330),(222,200,305),(231,229,275)])]
# Outer and inner pinna silhouettes, trilby brim, cap and feather.
details=[
[[(10,116,122),(32,113,149),(87,119,203),(144,141,201),(163,173,191)],[(6,302,308),(34,276,319),(74,253,330),(134,272,326)]],
[[(103,122,139),(129,95,171),(155,92,183),(195,112,168)],[(60,292,323),(79,282,345),(129,267,326)],[(7,193,230),(24,148,257),(45,119,273),(118,109,299),(142,143,238)],[(62,308,322),(81,233,343),(108,116,338),(130,72,201),(167,58,127),(188,77,104)]],
[[(48,74,82),(78,72,151),(147,87,140)],[(7,224,257),(37,268,301),(79,292,330),(142,274,339)],[(123,123,148),(145,83,168),(173,84,126),(202,56,145),(236,67,129),(262,104,149)]],
[[(64,114,146),(93,91,166),(135,109,168)],[(10,195,237),(34,160,307),(68,119,352),(104,113,352),(125,237,342)]],
[[(6,132,143),(40,128,192),(89,129,206),(141,138,199)],[(7,308,320),(52,250,334),(114,245,341)]],
[[(36,91,111),(61,122,193),(105,185,236),(126,218,241)],[(11,337,343),(51,282,332),(112,247,288)]],
[[(51,99,121),(60,83,146),(85,79,142),(121,106,135)],[(7,303,319),(24,266,331),(69,275,328)]],
[[(57,150,169),(118,99,147),(182,59,126),(248,35,96),(305,47,61)],[(121,306,320),(177,295,357),(238,322,397),(303,366,412),(347,394,406)]]]
# neckline, left and right sleeve starts, torso slope, wrist, cuff, two cards.
body=[
(225,110,367,267,262,371,60,410,263,306),
(222,97,358,253,246,379,89,393,252,312),
(220,116,349,278,208,397,104,433,214,337),
(203,91,351,246,243,375,64,397,250,309),
(228,70,352,240,194,361,66,416,205,295),
(233,71,355,246,226,389,67,415,251,293),
(230,69,362,252,222,363,82,419,225,296),
(211,118,330,263,230,354,69,414,252,286)]
def fall(x,y,a,b,s,t):
    return exp(-((x-a)/s)**2-((y-b)/t)**2)
def interp(keys,step=4):
    # Shape-preserving Hermite bands between jaw and brow landmarks.
    out=[]
    for i,(a,b) in enumerate(zip(keys,keys[1:])):
        count=math.ceil((b[0]-a[0])/step)
        for j in range(count):
            f=j/count
            prev=keys[max(0,i-1)]
            nex=keys[min(i+2,len(keys)-1)]
            span=b[0]-a[0]
            out.append(tuple(q+(r-q)*f*f*(3-2*f) + f*(1-f)*span*((1-f)*(r-v)/(b[0]-prev[0]) - f*(w-q)/(nex[0]-a[0])) for q,r,v,w in zip(a,b,prev,nex)))
    return out+[keys[-1]]

class Sculpt(Module):
    def __init__(self,name,index,parent,pivot):
        super().__init__(name)
        self.index=index;self.parent=parent;self.pivot=Vector(pivot)
    def skin(self,sections,material='Tailoring'):
        b=len(self.verts);n=len(sections[0])
        self.face(list(range(b,b+n)),material)
        for i,row in enumerate(sections):
            self.verts.extend(row)
            if i:
                start=b+n*(i-1)
                for j in range(n):
                    k=(j+1)%n
                    self.face([start+j,start+k,start+n+k,start+n+j],material)
        self.face(list(range(len(self.verts)-n,len(self.verts))),material)
    def loft(self,profile,center,depth,relief=None,n=36,step=6):
        sections=[]
        for y,l,r in interp(profile,step):
            section=[]
            for j in range(n):
                a=tau*j/n
                x=(l+r)*.5+(r-l)*.5*sin(a)
                t=cos(a)
                radius=min(1,sqrt((r-l)/154))
                if depth==105:
                    z=(y-profile[0][0])/(profile[-1][0]-profile[0][0])
                    radius*=.18+.82*sqrt(max(.001,1-(2*z-1)**2))
                d=center+depth*radius*t
                if relief and t>0:d+=relief(x,y,t)
                section.append((x,-d,444-y))
            sections.append(section)
        self.skin(sections)
    def tube(self,pts,mat,n=9):
        sections=[]
        for i,(x,y,d,r) in enumerate(pts):
            a,b=pts[max(0,i-1)],pts[min(i+1,len(pts)-1)]
            theta=math.atan2(b[1]-a[1],b[0]-a[0])
            sections.append([(x-sin(theta)*r*sin(tau*j/n),-d-r*cos(tau*j/n),444-y-r*cos(theta)*sin(tau*j/n)) for j in range(n)])
        self.skin(sections,mat)
    def bead(self,x,y,d,r,mat,n=12):
        self.lathe(x,-d,444-y,[(max(.04,r*cos(i*pi/8)),r*sin(i*pi/8),mat) for i in range(-4,5)],n)
    def build(self):
        obj=self.finish()
        uv=obj.data.uv_layers.new(name='Atelier')
        for face in obj.data.polygons:
            face.use_smooth=True
            for li in face.loop_indices:
                v=obj.data.vertices[obj.data.loops[li].vertex_index].co
                x,y=max(2,min(440,v.x)),max(5,min(441,444-v.z))
                # Keep the neck, ear and lapels inside their painted cloth or fur.
                if 'Coat' in self.name:
                    if self.index in (2,7):
                        # Compress the throat UVs towards the central strip of fur.
                        cy=295 if self.index==2 else 268
                        cx=237
                        if y<cy+11 and 133<x<317:
                            weight=min(1.,max(0.,(cy+11-y)/24))
                            x=x+(cx-x)*weight*.66
                        if self.index==7 and x<145 and y<286:y=286+.22*(y-286)
                    # The cards are separate solids. Use the adjacent lapel for the
                    # fabric underneath them so the pose cannot reveal a second set.
                    cx,cy=body[self.index][-2:]
                    if y>cy+6 and cx-92<x<cx+69:
                        x=cx+76+(x-cx)*.074
                if 'Paw' in self.name and v.y<-141 and self.index in (0,1,3,4,5,6):
                    y=min(438,max(y,body[self.index][5]-9))
                uv.data[li].uv=((x+443.5*(self.index%4))/1774,1-(y+443.5*(self.index//4))/887)
        anchor=Vector((222,0,222))
        for v in obj.data.vertices:v.co=(v.co-self.pivot)/444
        obj.parent=self.parent
        obj.location=(self.pivot-anchor)/444
        return obj

def head(i,parent):
    name,(nx,ny,sn,deep),eyes,outline=heads[i]
    m=Sculpt(name+'Head',i,parent,(222,0,444-outline[-1][0]+15))
    def features(x,y,t):
        # paired jowls, eye recesses, arched brow ridges and bridge
        d=deep*fall(x,y,nx,ny,sn,54)+17*fall(x,y,nx,ny,21,17)
        for side in [-1,1]:d+=14*fall(x,y,nx+side*31,ny+12,33,24)
        for ex,ey in eyes:
            d+=14*fall(x,y,ex,ey-21,37,14)-11*fall(x,y,ex,ey,36,12)
        return d*min(1,t*2.9)
    m.loft(outline,0,105,features,72,4)
    for j,profile in enumerate(details[i]):
        hat=(i==1 and j>=2) or (i==3 and j==1)
        fore=(i==5 or (i==2 and j==2))
        m.loft(profile,70 if fore else (48 if hat else -14),95 if hat else 33,
            lambda x,y,t:-13*t**5 if not hat else 0,36,5)
    if i==5:
        for x,y in [(222,164),(287,155)]:
            m.tube([(x+21*cos(j*tau/32),y+21*sin(j*tau/32),141,2.1) for j in range(33)],'Watch gold')
        m.tube([(242,160,143,2),(251,150,153,2),(260,149,155,2),(267,154,144,2)],'Watch gold')
    if i in (1,2,6):
        for side in (-1,1):
            for j in range(4):
                m.tube([(nx+side*(39+k*15),ny+7+j*4-(10-j*3)*k+.81*k*k,122-7*k,max(.08,.89-k*.11)) for k in range(8)],'Whiskers',6)
    if i in (2,7):
        for x,y in ([(159,265),(319,247)] if i==2 else [(136,175),(312,220)]):
            m.tube([(x,y,58,2),(x-1,y+17,63,1.7),(x-3,y+34,65,3)],'Watch gold')
            m.bead(x-3,y+35,65,5,'Pearl')
    m.build()

def torso(i,parent):
    x,l,r,y,hx,hy,wx,wy,cx,cy=body[i]
    m=Sculpt(heads[i][0]+'Coat',i,parent,(222,0,222))
    m.loft([(y-68,x-46,x+54),(y-15,x-58,x+61),(y+12,l+8,r-8),(y+51,l-8,r+7),(438,l-23,r+18),(552,l-8,r+14)],-25,106,
        lambda u,v,t:9*math.sin(.055*u+.018*v)*t,44,8)
    # Full sleeves intersect the shoulder and the turned cuffs sit on the forearms.
    for left,w,k in [(True,l,wx),(False,r,397)]:
        m.loft([(y+3,w-7,w+4),(y+22,w-28,w+29),(y+69,(w+k)/2-43,(w+k)/2+39),
                 (418,k-52,k+51),(485,k-57,k+51)],1,68,n=30)
    if i==2:
        for j in range(11):
            m.bead(183+j*11,313+18*sin(pi*j/10),86,5.3,'Pearl')
    if i in (0,5):
        for j in range(16):
            m.bead(283+j*4,379+25*sin(pi*j/15),77,2.5,'Watch gold',8)
    m.build()
    m=Sculpt(heads[i][0]+'Paw',i,parent,(wx,-75,444-wy))
    m.tube([(wx-20,wy+51,32,37),(wx-5,wy+15,56,48),(wx+48,wy+28,96,45),(hx-45,hy+52,136,40),(hx-11,hy+30,141,39)],'Tailoring',24)
    for j in range(4):
        ox=hx-9*j;oy=hy+16*j
        m.tube([(ox-47,oy+27,150,17),(ox-26,oy+8,163,15),(ox-3,oy,172,14),(ox+19,oy+4,164,12),(ox+32,oy+14,149,6),(ox+32,oy+15,145,2)],'Tailoring',14)
    for side in (-1,1):
        theta=side*.27
        def cardpt(u,v,d):
            return (cx+side*25+cos(theta)*u-sin(theta)*v,-d,444-cy-64-sin(theta)*u-cos(theta)*v)
        m.skin([[cardpt(u,v,d) for u,v in ((-35,-54),(35,-54),(35,54),(-35,54))] for d in (121+side*2,122+side*2)],'Card stock')
        m.skin([[cardpt(u,v,d) for u,v in ((-32,-51),(32,-51),(32,51),(-32,51))] for d in (122+side*2,122.3+side*2)],'Tailoring')
    if i==6:m.bead(hx+4,hy+53,180,10,'Watch gold')
    m.build()

for i,(name,*_) in enumerate(heads):
    parent=bpy.data.objects.new(name,None)
    scene.collection.objects.link(parent)
    parent.location=((i%4-1.5)*1.28,(i//4)*1.4,0)
    head(i,parent);torso(i,parent)
bpy.context.view_layer.update()
for ob in scene.objects:
    if ob.type=='MESH':
        assert ob.data.users==1
        assert ob.dimensions.y>.12, ob.name
bpy.data.libraries.write(root+'/art/Players.blend',{scene},compress=True)
bpy.ops.export_scene.gltf(filepath=root+'/public/art/players.glb',use_active_scene=True,export_format='GLB',export_cameras=False,export_lights=False,export_image_format='NONE')
