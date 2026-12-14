"""Original saloon. From project root: Blender -b -t 4 -P art/tavern.py"""
import os,sys,random
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
sys.path.insert(0,root+'/art')
from forge import *
scene=begin()
rng=random.Random(741)
# Geometry ratios in tabletop units. 12.6 felt width, .42 rail, .65 chips,
# 1.02 x 1.17 tumblers, .82 x 2.8 bottles, 1.95 pendant shades.
gold='Brass'; wood='Walnut'; edge='Caramel'; black='Ebony'
mat(gold,'e7a545',.63,.23); mat(wood,'662f17',.04,.26); mat(edge,'aa5520',0,.27)
mat(black,'221416'); mat('Velvet','104c40',0,.96)
mat('Ruby','ae1d18'); mat('Jade','116966'); mat('Bone','ffe8b6')
mat('Bottle','13352d',.28,.14); mat('Wine','542110',.12,.17)
mat('Label','dfa65c'); mat('Crystal','e8dac7',.35,.09)
mat('Whiskey','df610c',.15,.18,.15); mat('Filament','ffb64a',.03,.3,2)
mat('Shade','115848',.18,.26); mat('Booth','5b211b')
# The play surface ends at radius R on z=0. The rail closes on this shared edge.
R=6.3
table=Module('Table')
contact('felt and rail',table.lathe(0,0,-.35,[(R,0,wood),(R,.35,'Velvet')],128),0)
table.lathe(0,0,0,[(R,-.35,wood),(R+.37,-.35,black),(R+.42,-.28,gold),(R+.42,-.22,wood),(R+.42,.045,wood),(R+.35,.13,edge),(R+.32,.14,wood),(R+.15,.14,gold),(R+.12,.14,wood),(R+.03,.08,wood),(R,0,wood)],128,closed=True)
table.finish()

def chip(t,x,y,z,c):
    profile=[(.31,0,c),(.325,.012,c),(.325,.069,c),(.309,.081,c),(.24,.081,gold),(.223,.081,c),(.18,.081,gold),(.169,.081,c),(.08,.081,gold),(.071,.081,c)]
    return t.lathe(x,y,z,profile,48,rng.random(),lambda k,j,m:'Bone' if k<4 and (j%6)<2 else m)
def props():
    t=Module('Counters')
    for x,y,count,c in [(3.98,-1.64,6,'Ruby'),(4.69,-1.36,9,'Jade'),(4.55,-2.12,4,'Ruby'),(-4.62,-1.17,7,'Ruby'),(-4,-1.73,3,'Jade'),(-4.7,-1.95,1,'Ruby'),(3.55,-2.33,1,'Jade')]:
        h=0
        for i in range(count):
            contact('chip base',h,i*.081)
            h=chip(t,x+rng.uniform(-.017,.017),y+rng.uniform(-.017,.017),h,c)
    t.finish()
    t=Module('Lowball')
    x,y=-5.24,-.3; c='Crystal'
    t.lathe(x,y,0,[(.42,0,c),(.485,.06,c),(.485,.19,c),(.52,1.14,c),(.51,1.17,c),(.476,1.17,c),(.472,1.14,c),(.435,.195,c)],16)
    contact('drink and glass',.195,.195)
    t.finish()
    t=Module('Amber')
    t.lathe(x,y,.195,[(.435,0,'Whiskey'),(.453,.465,'Whiskey')],16)
    t.finish()

def bottle(t,x,y,z,r,h,m,n=12):
    profile=[(.85,0,m),(1,.036,m),(1,.15,'Label'),(1,.19,wood),(1,.21,'Label'),(1,.43,gold),(1,.45,'Label'),(1,.49,m),(.99,.58,m),(.92,.63,m),(.45,.69,m),(.37,.72,m),(.37,.83,gold),(.37,.86,m),(.37,.93,gold),(.44,.94,gold),(.44,.99,black),(.36,1,black)]
    t.lathe(x,y,z,[(r*a,h*b,c) for a,b,c in profile],n)

def room():
    t=Module('Reserve')
    bottle(t,5.52,-.2,0,.45,2.7,'Bottle',24)
    t.finish()
    b=Module('BackBar')
    b.block(0,12,-4,42,.3,13,black)
    for bay in range(-4,5):
        x=bay*4.25
        b.block(x-2.125,11,-3,.24,1.7,10,wood)
        b.block(x-2.125,10.12,-3,.055,.08,10,gold)
        for i in range(4):
            z=i*1.65-.65
            top=b.block(x,11,z,4.01,1.65,.145,wood)
            b.block(x,10.15,z,4.01,.05,.04,gold)
            b.block(x,11.67,top,4.01,.1,.13,'Filament')
            contact('shelf surface',top,z+.145)
            for j in range(8):
                if rng.random()<.22: continue
                bottle(b,x+(j-3.5)*.464,10.83,top,rng.uniform(.13,.219),rng.uniform(.68,1.38),rng.choice(['Bottle','Wine']),8)
    b.block(0,8.9,-3,38,1,2.32,'Booth')
    b.block(0,8.9,-.68,38,1.32,.2,wood)
    b.finish()
    t=Module('Pendants')
    for x in [-10,-4.85,4.85,10]:
        # Contiguous spun shade, brass crimps and glowing frosted diffuser.
        p=[(.24,0,'Filament'),(.56,.1,'Filament'),(.92,.28,gold),(.96,.31,gold),(.96,.38,'Shade'),(.90,.41,'Shade'),(.63,.61,gold),(.59,.63,'Shade'),(.54,.81,gold),(.51,.83,'Shade'),(.33,.96,gold),(.16,.99,gold),(.16,1.09,black),(.04,1.12,black),(.04,6,black)]
        t.lathe(x,7.5,1.95 if abs(x)>6 else 2.37,p,24,0,lambda k,j,m:gold if (k in (4,5,7,9) and j%6==0) else m)
    t.finish()
props()
room()
scene=bpy.context.scene
for ob in scene.objects: ob.select_set(True)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=root+'/public/art/tavern.glb',use_active_scene=True,use_selection=True,export_format='GLB',export_cameras=False,export_lights=False)
for ob in scene.objects: ob.select_set(False)
bpy.data.libraries.write(root+'/art/Tavern.blend',{scene},compress=True)
