import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { art, fonts, thumb } from './cards.js'

const PI=Math.PI, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const ease=t=>1-(1-clamp(t))**3
const models=['Fox','Raccoon','Cat','Bear','Wolf','Owl','Panther','Hare']
// Eye and muzzle landmarks in the 444-unit coordinates of art/players.py.
const landmarks=[
  [219,162,305,139,311,194],[188,177,270,159,242,196],[176,192,257,164,217,206],
  [200,135,280,151,252,192],[200,150,286,139,259,224],[190,141,288,123,254,181],
  [150,85,253,63,196,100],[210,114,300,146,260,159]
]
// Grip centres and wrist pivots from the paw meshes, in the same units.
const hands=[[262,371,60,410],[246,379,89,393],[208,397,104,433],[243,375,64,397],
  [194,361,66,416],[226,389,67,415],[222,363,82,419],[230,354,69,414]]
function rigFace(head,index){
  const [lx,ly,rx,ry,nx,ny]=landmarks[index]
  head.traverse(o=>{
    if(!o.isMesh||o.material.name!=='Tailoring')return
    const geo=o.geometry,pos=geo.attributes.position
    const blink=new Float32Array(pos.count*3),frown=new Float32Array(pos.count*3)
    for(let j=0;j<pos.count;j++){
      if(pos.getZ(j)<.07)continue
      const x=222+444*(pos.getX(j)+head.position.x),y=222-444*(pos.getY(j)+head.position.y)
      const left=x<(lx+rx)/2,dx=x-(left?lx:rx),dy=y-(left?ly:ry)
      const lid=Math.exp(-((dx/27)**2+(dy/17)**2))
      const brow=Math.exp(-((dx/33)**2+((dy+14)/21)**2))
      const corner=Math.exp(-(((Math.abs(x-nx)-29)/21)**2+((y-ny-24)/18)**2))
      blink[j*3+1]=dy*lid*.94/444
      frown[j*3+1]=((left?dx:-dx)*.52*brow-13*corner)/444
      frown[j*3+2]=brow*.009
    }
    geo.morphTargetsRelative=true
    geo.morphAttributes.position=[blink,frown].map(a=>new T.BufferAttribute(a,3))
    o.updateMorphTargets()
  })
}
function express(head,time,sad=0,squint=0){
  const blink=Math.max(squint,Math.max(0,1-(Math.abs(time%4170-930)/103)**2))
  head.traverse(o=>{
    if(!o.morphTargetInfluences)return
    o.morphTargetInfluences[0]=blink
    o.morphTargetInfluences[1]=sad
  })
}
function toastGlass(){
  const glass=new T.Group()
  const gold=new T.MeshStandardMaterial({color:0xffb531,metalness:.8,roughness:.28})
  const amber=new T.MeshStandardMaterial({color:0xd6780c,emissive:0x733202,roughness:.24,flatShading:true})
  const cream=new T.MeshStandardMaterial({color:0xffe9b3,roughness:.88})
  const add=(shape,mat,x,y,z)=>{
    const mesh=new T.Mesh(shape,mat)
    mesh.position.set(x,y,z)
    glass.add(mesh)
    return mesh
  }
  add(new T.CylinderGeometry(.092,.098,.225,16),amber,0,0,0)
  for(const y of [-.104,-.073,.085,.11]){
    add(new T.CylinderGeometry(.102,.102,.018,32),gold,0,y,0)
  }
  add(new T.TorusGeometry(.072,.017,12,28,Math.PI),gold,.092,0,0).rotation.z=-PI/2
  add(new T.SphereGeometry(.096,22,14),cream,0,.109,0).scale.y=.6
  for(let j=0;j<12;j++){
    const a=PI*j/6,r=.031+.01*Math.sin(j*5.7)
    add(new T.SphereGeometry(r,14,10),cream,.071*Math.cos(a),.131,.071*Math.sin(a))
  }
  add(new T.SphereGeometry(.019,12,12),cream,-.039,.089,.09).scale.y=2.32
  return glass
}
const front=[3,5,7,11,'+2']
const canvasTex=(w,h,draw)=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  return t
}
function halo(rgb) {
  return canvasTex(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [s,a] of [[0,1],[.23,.55],[.56,.18],[1,0]]) g.addColorStop(s,'rgba('+rgb+','+a+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
}
function felt(){
  return canvasTex(1536,1536,(c,w)=>{
    const g=c.createRadialGradient(720,615,4,765,725,812)
    g.addColorStop(0,'#307960');g.addColorStop(.55,'#1c6455');g.addColorStop(.95,'#0c413e');g.addColorStop(1,'#052628')
    c.fillStyle=g;c.fillRect(0,0,w,w)
    const px=c.getImageData(0,0,w,w)
    for(let i=0;i<px.data.length;i+=4){
      const n=(Math.random()-.5)*46
      for(let j=0;j<3;j++) px.data[i+j]+=n
    }
    c.putImageData(px,0,0)
    c.translate(w/2,w/2)
    c.strokeStyle='#dca659'
    for(const r of [730,716,701,498,489,271,258]){
      c.globalAlpha=r>500?.85:.34;c.lineWidth=r===716?5:2
      c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke()
    }
    c.fillStyle='#eed48c'
    for(let i=0;i<96;i++) {
      c.rotate(PI/48)
      c.save();c.translate(0,716);c.rotate(PI/4)
      if(i%4===0){c.globalAlpha=.9;c.fillRect(-11,-11,22,22)}
      c.restore()
      c.save();c.translate(0,494);c.rotate(PI/4)
      c.globalAlpha=.42;c.fillRect(-5,-5,10,10)
      c.restore()
      c.save();c.globalAlpha=.17;c.fillRect(-1,274,2,i%3===0?94:52);c.restore()
    }
    c.globalAlpha=.34;c.font='44px Rye';c.textAlign='center'

  })
}
// One indexed, two-sided card with a continuous gilt paper edge.
function geometry(){
  const pos=[],uv=[],index=[]
  const loop=[]
  for(let k=0;k<4;k++)for(let i=0;i<=6;i++){
    const a=(k+i/6)*PI/2
    loop.push([.444*[1,-1,-1,1][k]+.056*Math.cos(a),.664*[1,1,-1,-1][k]+.056*Math.sin(a)])
  }
  const g=new T.BufferGeometry(),n=loop.length
  for(let side=0;side<2;side++){
    for(const [x,y] of loop){
      pos.push(x,y,side?-.009:.009)
      uv.push(.5+(side?-x:x),y/1.44+.5)
    }
    const b=n*side,first=index.length
    for(let i=1;i<n-1;i++)index.push(b,side?b+i+1:b+i,side?b+i:b+i+1)
    g.addGroup(first,index.length-first,side)
  }
  const offset=index.length
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    index.push(i,i+n,j,j,i+n,j+n)
  }
  g.addGroup(offset,index.length-offset,2)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
export class Stage {
  constructor(dom){
    this.dom=dom
    this.mode='home';this.cards=[];this.hand=front;this.people=[]
    this.textures=new Map();this.materials=new Map()
    this.pointer={x:0,y:0};this.px=this.py=0
    this.start=performance.now()
    this.effects=[]
    this.ready=false
    this.hover=-1
    const webgl=dom.getContext('webgl2',{alpha:true,antialias:true})
    if(!webgl) {this.flat=true;fonts.then(()=>this.fallback());return}
    this.render=new T.WebGLRenderer({canvas:dom,context:webgl,alpha:true,antialias:true})
    this.render.autoClear=false
    this.room=new T.Scene()
    this.room.background=new T.Color(0x1d0b08)
    this.room.fog=new T.FogExp2(0x25100c,.031)
    this.hud=new T.Scene()
    this.camera=new T.PerspectiveCamera(43,1,.1,65)
    this.eye=new T.PerspectiveCamera(36,1,1,12000)
    this.base=geometry()
    this.cardEdge=new T.MeshBasicMaterial({color:0xd2a15c})
    this.shadowTex=halo('0,0,0')
    this.world=new T.Group();this.room.add(this.world)
    this.ray=new T.Raycaster()
    this.resize()
    this.makeBar()
    const artBase=import.meta.env.BASE_URL+'art/'
    this.artwork=new T.TextureLoader().load(artBase+'cast.webp')
    this.artwork.colorSpace=T.SRGBColorSpace
    this.artwork.flipY=false
    this.artwork.anisotropy=8
    new GLTFLoader().load(artBase+'players.glb',g=>{
      this.cast=g.scene
      models.forEach((name,i)=>rigFace(this.cast.getObjectByName(name+'Head'),i))
      this.cast.traverse(obj=>{
        if(!obj.isMesh)return
        const m=obj.material
        if(m.name==='Tailoring'){
          m.map=this.artwork;m.emissiveMap=this.artwork
          m.emissive.setRGB(.47,.395,.37)
          m.color.setScalar(.56)
          m.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader
              .replace('#include <map_fragment>', 'vec4 dye = texture2D(map,vMapUv);vec3 dyed=mix(vec3(.17,.064,.029),dye.rgb,smoothstep(.26,.87,dye.a));diffuseColor.rgb*=dyed;')
              .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=dyed;')
          }
          m.roughness=.92
          m.needsUpdate=true
        }
        m.side=T.FrontSide
      })
      if(this.mode==='play')this.placePeople(this.waiting||[])
    })
    addEventListener('resize',()=>this.resize())
    addEventListener('pointermove',e=>{
      this.pointer={x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2}
      if(e.pointerType==='touch')return
      this.ray.setFromCamera(this.pointer,this.eye)
      const obj=this.ray.intersectObjects(this.cards.map(c=>c.mesh),false)[0]?.object
      this.hover=this.cards.findIndex(c=>c.mesh===obj)
      document.body.classList.toggle('overcard',!!obj)
    })
    addEventListener('pointerdown',e=>{
      if(!this.ready || e.target.closest('button,dialog,input,a,.modal'))return
      this.ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},this.eye)
      const obj=this.ray.intersectObjects(this.cards.map(c=>c.mesh),false)[0]?.object
      if(obj) this.cards.find(c=>c.mesh===obj).spin=performance.now()
    })
    fonts.then(()=>{
      this.ready=true
      this.setCards(this.hand)
      this.makeDeck()
      this.animate(performance.now())
    })
  }
  resize(){
    this.w=innerWidth;this.h=innerHeight
    const a=this.w/this.h
    this.narrow=a<=1
    this.render.setPixelRatio(Math.min(devicePixelRatio,1.8,2100/this.w))
    this.render.setSize(this.w,this.h,false)
    this.eye.aspect=this.camera.aspect=a
    this.eye.position.z=this.h/(2*Math.tan(PI/10))
    this.eye.updateProjectionMatrix();this.camera.updateProjectionMatrix()
    this.world.scale.x=a*.775
    this.fitProps()
    if(this.people.length) this.placePeople()
  }
  fitProps(){
    if(!this.props)return
    const sx=this.world.scale.x
    for(const {o,pos,centers,raw} of this.props){
      const k=Math.min(sx*1.45,1)
      for(let j=0;j<pos.count;j++)pos.setXYZ(j,centers[j]+(raw[3*j]-centers[j])*k/sx,raw[3*j+1]*k,raw[3*j+2])
      pos.needsUpdate=true;o.geometry.computeBoundingSphere()
    }
  }
  makeBar(){
    this.room.add(new T.HemisphereLight(0xffd6b0,0x8f6b50,.67))
    const key=new T.DirectionalLight(0xffdfac,1.25)
    key.position.set(-5,8,3);this.room.add(key)
    const rim=new T.DirectionalLight(0xff862f,3.8)
    rim.position.set(-2,2,-6);this.room.add(rim)
    this.back=new T.Scene()
    this.back.background=new T.Color(0x240e08)
    this.back.add(new T.HemisphereLight(0xffbf83,0x673329,.65))
    this.backTarget=new T.WebGLRenderTarget(640,360)
    this.backTarget.texture.colorSpace=T.SRGBColorSpace
    // A small, defocused background pass keeps all game information in focus.
    this.blurTarget=new T.WebGLRenderTarget(640,360)
    this.blurScene=new T.Scene()
    this.blurCamera=new T.OrthographicCamera(-1,1,1,-1,0,2)
    this.blur=new T.ShaderMaterial({
      uniforms:{sceneTex:{value:this.backTarget.texture},px:{value:new T.Vector2()}},
      vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 uv0; uniform sampler2D sceneTex; uniform vec2 px;
        void main(){
          vec3 col=vec3(0.);
          for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++)
            col+=texture2D(sceneTex,uv0+1.32*vec2(float(x),float(y))*px).rgb * float((x==0?2:1)*(y==0?2:1))/16.;
          gl_FragColor=vec4(col*.78+vec3(.009,.003,.001),1.);
        }`
    })
    this.blurScene.add(new T.Mesh(new T.PlaneGeometry(2,2),this.blur))
    this.room.background=this.blurTarget.texture
    this.backGroup=new T.Group();this.back.add(this.backGroup)
    const addLight=(x,y,z,power,shade)=>{
      const l=new T.PointLight(shade,power,17,2)
      l.position.set(x,y,z);this.room.add(l);return l
    }
    this.top=addLight(0,6,0,59,0xffecd4)
    this.warm=addLight(-5,2,1,18,0xffa553)
    this.cool=addLight(6,3,-2,18,0xffbd72)
    addLight(0,2,-8.7,8,0xff852b)
    const fog=halo('255,152,61')
    this.bulbs=[]
    for (const x of [-10,-4.85,4.85,10]) {
      const s=new T.Sprite(new T.SpriteMaterial({map:fog,blending:T.AdditiveBlending,opacity:.88,depthWrite:false}))
      s.position.set(x,Math.abs(x)>6?1.97:2.39,-7.27)
      s.scale.set(4.8,3.7,1)
      this.bulbs.push(s);this.backGroup.add(s)
    }
    for (const [x,z,r] of [[-5.24,.3,1.25],[5.5,.2,1.2],[-4.44,1.51,1.55],[4.26,1.62,1.85],[3.46,2.36,.57],[0,-.6,1.86]]) {
      const m=new T.Mesh(new T.PlaneGeometry(r*1.7,r*1.5),new T.MeshBasicMaterial({transparent:true,map:this.shadowTex,opacity:.93,depthWrite:false}))
      m.rotation.x=-PI/2;m.position.set(x,.02,z)
      this.world.add(m)
    }
    const texture=felt()
    texture.anisotropy=8
    new GLTFLoader().load(import.meta.env.BASE_URL+'art/tavern.glb',g=>{
      g.scene.traverse(o=>{
        if(!o.isMesh)return
        const m=o.material
        if(m.name==='Velvet'){
          const pos=o.geometry.attributes.position,uv=[]
          for(let j=0;j<pos.count;j++)uv.push(.5+pos.getX(j)/12.6,.5-pos.getZ(j)/12.6)
          o.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
          m.color.setRGB(.61,.78,.88);m.map=texture
        }
        if(m.name==='Crystal'){
          m.transparent=true;m.opacity=.38;m.depthWrite=false;m.side=T.DoubleSide
        }
        if(m.name==='Filament')m.emissiveIntensity=1.45
        if(m.name==='Brass')m.metalness=.26
      })
      const bar=g.scene.getObjectByName('BackBar')
      const lights=g.scene.getObjectByName('Pendants')
      this.backGroup.add(bar,lights)
      bar.traverse(obj=>{
        if(!obj.isMesh)return
        if(obj.material.name==='Filament'){
          obj.material=obj.material.clone()
          obj.material.emissiveIntensity=.21
        }
      })
      lights.position.y=-.1
      this.world.add(g.scene);this.loaded=true
      // Scale the positions on different screens but preserve round tumblers and chips.
      this.props=[]
      for(const name of ['Lowball','Amber','Reserve','Counters']){
        const object=g.scene.getObjectByName(name)
        object.traverse(o=>{
          if(!o.isMesh)return
          const pos=o.geometry.attributes.position
          const centers=Array.from({length:pos.count},(_,i)=>{
            const x=pos.getX(i),z=pos.getZ(i)
            if(name!=='Counters')return x>0?5.52:-5.24
            const all=[[3.98,1.64],[4.69,1.36],[4.55,2.12],[-4.62,1.17],[-4,1.73],[-4.7,1.95],[3.55,2.33]]
            const dist=([a,b])=>(a-x)**2+(z-b)**2
            return all.sort((a,b)=>dist(a)-dist(b))[0][0]
          })
          this.props.push({o,pos,centers,raw:pos.array.slice()})
        })
      }
      this.fitProps()
      const glass=g.scene.getObjectByName('Lowball')
      if(glass.material) {
        glass.material.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', 'float glint=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);outgoingLight+=vec3(.88,.6,.29)*glint;diffuseColor.a=clamp(.12+glint,0.,.84);\n#include <opaque_fragment>')
        }
      }
    })
  }
  makeDeck(){
    this.deck=new T.Group()
    for(let i=0;i<12;i++){
      const card=this.card('back')
      card.position.y=.009+i*.033
      card.rotation.order='YXZ'
      card.rotation.x=-PI/2;card.rotation.y=-.14+Math.sin(i*9)*.018
      this.deck.add(card)
    }
    this.deck.position.z=-.52
    this.room.add(this.deck)
  }
  face(n){
    if(!this.materials.has(n)){
      const tex=new T.CanvasTexture(art(n));tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
      this.textures.set(n,tex)
      this.materials.set(n,new T.MeshStandardMaterial({map:tex,roughness:.65,metalness:.04}))
    }
    return this.materials.get(n)
  }
  card(n){return new T.Mesh(this.base,[this.face(n),this.face('back'),this.cardEdge])}
  setCards(cards){
    if(!cards.length)this.bustAt=0
    const previous=this.hand
    this.hand=cards
    if(this.flat)return this.fallback()
    if(!this.ready)return
    if(this.cards.length && cards.length===this.cards.length && cards.every((n,i)=>n===this.cards[i].n))return
    const added=this.mode==='play'&&cards.length===previous?.length+1
    this.cards.forEach(c=>{this.hud.remove(c.mesh,c.shadow);c.shadow.material.dispose()})
    this.hover=-1
    this.cards=cards.map((n,i)=>{
      const mesh=this.card(n)
      const shadow=new T.Sprite(new T.SpriteMaterial({map:this.shadowTex,opacity:.79,transparent:true,depthWrite:false}))
      this.hud.add(mesh,shadow)
      return {mesh,shadow,n,i,lift:0,spin:-9999,land:added&&i===cards.length-1?performance.now():-9999}
    })
  }
  fallback(){
    const wrap=document.querySelector('#flat')
    wrap.innerHTML=this.hand.map((n,i)=>'<img style="--i:'+(i-(this.hand.length-1)/2)+'" src="'+thumb(n)+'">').join('')
    document.body.classList.add('flat')
  }
  show(mode){
    if(this.mode===mode)return
    this.mode=mode
    this.start=performance.now()
    this.setCards(mode==='play'?[]:front)
    if(this.flat)return
    for(const fx of this.effects) this.hud.remove(fx.mesh)
    this.effects=[]
    this.placePeople([])
  }
  placePeople(faces=this.people.map(p=>p.face)){
    if(this.flat)return
    this.waiting=faces
    if(!this.cast)return
    if(this.lastSize===this.w+'/'+this.h && this.people.map(p=>p.face).join()===faces.join())return
    this.lastSize=this.w+'/'+this.h
    for(const p of this.people)this.room.remove(p.obj)
    const count=faces.length
    const compact=this.narrow && count>4
    this.people=faces.map((face,i)=>{
      const arc=count>4?1.04:count===4?.92:count===3?.73:.49
      const angle=count===1?0:arc*(2*i/(count-1)-1)
      const name=models[face]
      const obj=this.cast.getObjectByName(name).clone(true)
      const head=obj.getObjectByName(name+'Head'),paw=obj.getObjectByName(name+'Paw')
      const x=7.22*Math.sin(angle)*this.world.scale.x,z=-7.22*Math.cos(angle)
      const size=Math.min(3.68,Math.max(.76,this.w/this.h*12.75/(count+.83)))
      obj.scale.setScalar(size)
      obj.position.set(x,size*.49-.19,z)
      paw.position.y+=.094
      paw.scale.y=.78
      obj.visible=true
      this.room.add(obj)
      return {face,obj,size,head,paw,angle,compact,tilt:0,base:obj.position.y}
    })
  }
  inspect(el,face,pose=''){
    if(this.flat){el.innerHTML='';return}
    this.focus={el,face,yaw:0,rot:0,pose,start:performance.now()}
    if(!this.portrait){
      const render=new T.WebGLRenderer({antialias:true,alpha:true})
      render.setSize(600,450,false)
      const camera=new T.PerspectiveCamera(26,4/3,.1,15)
      camera.position.set(0,.055,2.31)
      camera.lookAt(0,.04,0)
      const scene=new T.Scene()
      scene.add(new T.HemisphereLight(0xfff0d9,0xb39f89,1.28))
      const key=new T.DirectionalLight(0xffe4c5,2.2)
      key.position.set(-3,4,5);scene.add(key)
      const rim=new T.DirectionalLight(0xff9c3a,4)
      rim.position.set(3,4,-2);scene.add(rim)
      const glass=toastGlass()
      scene.add(glass)
      this.portrait={render,scene,camera,glass,key,rim}
      const cv=render.domElement
      cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);this.focus.start=e.clientX}
      cv.onpointermove=e=>{
        if(!cv.hasPointerCapture(e.pointerId))return
        this.focus.yaw=clamp((e.clientX-this.focus.start)*.007,-.56,.56)
      }
      cv.onlostpointercapture=()=>{this.focus.yaw=0}
    }
    this.portrait.render.setSize(pose?1200:600,pose?900:450,false)
    el.append(this.portrait.render.domElement)
  }
  preview(t){
    const {focus:f,portrait:r}=this
    if(!f || !f.el.isConnected || !this.cast)return
    if(r.face!==f.face){
      if(r.obj)r.scene.remove(r.obj)
      r.face=f.face
      const name=models[f.face]
      r.obj=this.cast.getObjectByName(name).clone(true)
      r.head=r.obj.getObjectByName(name+'Head')
      r.paw=r.obj.getObjectByName(name+'Paw')
      const [hx,hy,wx,wy]=hands[f.face]
      r.grip=new T.Vector3(hx-wx-5,wy-hy-20,73).multiplyScalar(1/444)
      r.obj.position.set(0,0,0)
      r.scene.add(r.obj)
    }
    f.rot+=(f.yaw-f.rot)*.11
    r.obj.rotation.y=f.rot+.065*Math.sin(t*.001)
    r.head.rotation.y=.062*Math.sin(t*.0014)
    r.head.rotation.x=.038*Math.cos(t*.0018)
    r.paw.rotation.z=.032*Math.cos(t*.0023)
    const age=t-f.start,win=f.pose==='win',lost=f.pose==='loss'
    const drop=lost?ease((age-200)/1250):0,cheer=win?ease(age/670):0
    const lift=cheer*(.85+.15*Math.sin(t*.007))
    r.glass.visible=win
    r.key.color.setHex(lost?0xa6caed:0xffe4c5)
    r.rim.color.setHex(lost?0x84afff:0xff9c3a)
    r.rim.intensity=win?7:4
    r.obj.position.y=-drop*.054+lift*.046
    r.obj.rotation.x=drop*.16-lift*.048
    r.head.rotation.x+=drop*.39-lift*.21
    r.head.rotation.y+=drop*.16*Math.sin(age*.007)*Math.exp(-age*.00045)
    r.head.rotation.z=-drop*.2+lift*.13
    r.paw.rotation.x=drop*.45-lift*.36
    r.paw.rotation.z+=lift*.31-drop*.22
    if(win){
      r.paw.localToWorld(r.glass.position.copy(r.grip))
      r.glass.position.x+=.134
      r.glass.position.y+=.04
      r.glass.position.z+=.04
      r.glass.scale.set(-1,1,1)
      r.glass.rotation.set(.07,-.1,-.04+.15*lift)
    }
    express(r.head,t,drop-.54*lift,drop*.62)
    r.render.render(r.scene,r.camera)
  }
  react(id,mood){
    const tag=document.querySelector('.seat[data-player="'+id+'"]')
    const p=tag && this.people?.[Number(tag.id.slice(4))]
    if(p){p.mood=mood;p.when=performance.now()}
  }
  fly(card,kind,who,hold=0){
    if(this.flat || !this.ready || this.mode!=='play')return
    const mesh=this.card(card)
    this.hud.add(mesh)
    this.effects.push({mesh,who,kind,hold,count:this.hand.length+1,start:performance.now()})
    const tag=document.querySelector('[data-player="'+who+'"]')
    if(tag?.id.startsWith('seat')){
      const p=this.people[Number(tag.id.slice(4))]
      if(p){p.move=performance.now()+hold;p.busted=kind==='bust'}
    }
  }
  frameFx(t){
    this.effects=this.effects.filter(f=>{
      const bust=f.kind==='bust', save=f.kind==='save'
      const age=t-f.start
      const rate=clamp((age-f.hold)/(bust?720:save?740:465))
      if(rate>=1){this.hud.remove(f.mesh);return false}
      const turn=ease(rate*2.4),d=(bust||save)?0:clamp((rate-.56)/.44)**2
      const lift=.64*ease(age/(f.hold+115))*Math.min(1,f.hold/310)
      const s=lift+(1-lift)*turn
      const target=document.querySelector('.seat[data-player="'+f.who+'"]')?.getBoundingClientRect()
      const size=Math.min(this.h*.124,this.w/Math.max(3.6,f.count*.85+.65)*1.03)
      const endX=target?target.left+target.width*.5-this.w*.5:size*(f.count-1)*.384
      const endY=target?this.h*.5-target.bottom:-this.h*.225
      const q=Math.min(1,this.w/this.h*1.9)
      f.mesh.scale.setScalar(this.h*(.064+.083*s)*q*(1-d)+(target?.047*this.h:size*.9)*d)
      f.mesh.position.set(endX*d,this.h*(.013-.036*s)+endY*d,this.h*(.08+.18*s-.12*d))
      f.mesh.rotation.set(1.15*(s-1),PI*(1-turn)+lift*(1-turn)*.16*Math.sin(age*.008),.16-.21*s+.24*d+(bust&&rate>.68?Math.sin(t*.077)*.077:0))
      return true
    })
  }
  animate(t){
    requestAnimationFrame(now=>this.animate(now))
    if(document.hidden)return
    this.preview(t)
    const play=this.mode==='play', w=this.w,h=this.h, dt=t-this.start
    this.px+=(this.pointer.x-this.px)*.055;this.py+=(this.pointer.y-this.py)*.055
    this.render.clear()
    if(!this.key){
      this.key=new T.DirectionalLight(0xfff1cf,2.3);this.key.position.set(-3,6,7)
      this.hud.add(this.key,new T.HemisphereLight(0xffffff,0xffe7ce,1.84))
    }
    // Keep the illustrated saloon, portraits and playable HUD until both models arrive.
    if(play && this.loaded && this.cast && this.artwork.image){
      const inSeat=1-ease(dt/1450), sway=this.px
      const heat=this.focusHeat=(this.focusHeat||0)*.943+clamp(((this.heat||0)-2)/4)*.057
      const beat=heat**2*Math.max(0,Math.cos(t*.011))**8
      this.camera.position.set(sway*.79+Math.sin(t*.00042)*.048,4.84+inSeat*1.16+this.py*.12,10.5+inSeat*1.3-heat*.31-beat*.03)
      this.camera.lookAt(sway*.023,.35,-inSeat*.56)
      this.director?.camera(this,t)
      this.camera.updateMatrixWorld()
      this.top.intensity=65+Math.sin(t*.004)*2-heat*9+beat*3
      this.warm.position.x=-5*this.world.scale.x
      this.cool.position.x=5*this.world.scale.x
      this.deck.scale.setScalar(this.narrow?.66:1)
      this.bulbs.forEach((b,i)=>{b.material.opacity=.89+.06*Math.sin(t*.003+i)})
      this.people.forEach((p,i)=>{
        const obj=p.obj
        if(p.compact){
          const second=i>=4
          const cols=second?this.people.length-4:4
          const row=second?.217:.347
          const depth=second?19:16.4
          const height=2*depth*Math.tan(this.camera.fov*PI/360)
          const x=((i%4+.5)/cols-.5)*.94
          const size=Math.min(.104,w/h*.205)*height
          obj.scale.setScalar(size)
          obj.position.set(x*height*w/h,(.5-row)*height,-depth).applyMatrix4(this.camera.matrixWorld)
        }
        obj.lookAt(this.camera.position)
        obj.rotation.order='YXZ'
        obj.rotateY(.025*Math.sin(t*.00087+i*4))
        if(!p.compact)obj.rotateX(.065)
        if(!p.compact)obj.position.y=p.base+.016*Math.sin(t*.002+i)
        const tag=document.getElementById('seat'+i)
        if(!tag)return
        if(i===0 && tag.parentElement.classList.contains('standby'))tag.parentElement.classList.remove('standby')
        const v=obj.position.clone();v.y=-.04;v.project(this.camera)
        tag.style.left=(p.compact?50+94*((i%4+.5)/(i<4?4:this.people.length-4)-.5):50+50*v.x)+'%'
        tag.style.top=(p.compact?i<4?37.5:24.5:50-50*v.y)+'%'
        const active=tag.classList.contains('current'),out=tag.classList.contains('out')
        p.tilt+=((out?.29:active?-.04:.08)-p.tilt)*.083
        const age=t-(p.move||-5000)
        const recoil=p.busted && age>620?Math.sin(clamp((age-620)/620)*Math.PI):0
        const reach=Math.sin(PI*clamp(age/740))
        const ms=t-(p.when||-4000),m=p.mood
        const gesture=ease(ms/280)*(1-ease((ms-1120)/940))
        const sigh=m===5?gesture:0,joy=[0,3,4].includes(m)?gesture:0
        const shock=m===2?gesture:0,laugh=m===6?gesture:0
        const nod=(m===4||m===7||m===1)?gesture*Math.sin(ms*.009):0
        const down=tag.dataset.status==='bust'
        const sad=p.sad=(p.sad||0)*.91+.09*Math.max(sigh,down?.77:0)
        express(p.head,t+i*1163,sad-joy*.6,Math.max(sad*.53,laugh*.8))
        p.head.rotation.x=p.tilt-.35*recoil+.1*reach+.033*Math.sin(t*.0017+i*2)+sigh*.26-.33*shock+.19*nod-.11*joy+.088*laugh*Math.sin(ms*.024)
        p.head.rotation.y=.102*Math.sin(t*.00053+i*4.7)-p.angle*.058+sigh*.23*Math.sin(ms*.009)
        p.head.rotation.z=.025*Math.sin(t*.00099+i)+p.tilt*.22-.21*sad+.21*joy+.25*gesture*(m===1?1:0)
        p.paw.rotation.x=-.21*reach+.084*recoil-.065*(active?1:0)+.046*Math.sin(t*.0021+i)+sad*.37-joy*.55-shock*.35
        p.paw.rotation.z=.037*Math.cos(t*.0016+i)+.24*joy+.17*nod
        this.director?.pose(p,i,tag,t)
      })
      this.backGroup.scale.x=this.world.scale.x
      const reduce=Math.max(1,Math.round(w/3.15))
      this.backTarget.setSize(reduce,Math.round(h/3.15))
      this.render.setRenderTarget(this.backTarget)
      this.render.clear()
      this.render.render(this.back,this.camera)
      this.blurTarget.setSize(reduce,Math.round(h/3.15))
      this.blur.uniforms.px.value.set(1/reduce,3.15/h)
      this.render.setRenderTarget(this.blurTarget)
      this.render.render(this.blurScene,this.blurCamera)
      this.render.setRenderTarget(null)
      this.render.render(this.room,this.camera)
      this.render.clearDepth()
    }
    if(play)this.frameFx(t)
    const count=this.cards.length
    const spread=play?Math.min(1,6.5/count):1
    const size=play?Math.min(h*.124,w/(Math.max(3.6,count*.85+.65))*1.03):Math.min(h*.164,w*(this.narrow?.182:.132))
    const padding=play?.83:.735
    const roll=play?.064:.223
    this.cards.forEach(({mesh,shadow,i},idx)=>{
      const data=this.cards[idx]
      const k=idx-(count-1)/2,enter=play?1:ease((dt-80-i*62)/750)
      data.lift+=((this.hover===idx?(play?.64:1):0)-data.lift)*.18
      const lift=data.lift
      const turn=clamp((t-data.spin)/660)
      const fall=this.bustAt?ease((t-this.bustAt-idx*36)/560):0
      const bounce=Math.sin(PI*clamp((t-data.land)/275))
      const angle=-k*roll*spread
      const bx=size*(k*padding*enter+Math.sign(k)*lift*.03)
      const by=(play?-h*.232:h*(this.narrow?.011:.013))-k*k*size*(play?.015*spread:.085)+size*lift*.2-(1-enter)*size
      const z=(play?i*.011:(2-Math.abs(k))*.085)*size+lift*size*.47
      mesh.position.set(bx*(1-.16*fall),by+size*(.12*bounce-.16*fall),z)
      mesh.scale.setScalar(size*(1+.045*bounce-.12*fall))
      mesh.rotation.order='ZXY'
      mesh.rotation.set(-.09+this.py*.048+(1-enter)*.5,Math.sin(t*.0012+i)*.034+this.px*.086+PI*fall+2*PI*(turn*turn*(3-2*turn)),angle*enter+this.px*.016,'ZXY')
      shadow.position.set(bx,by-size*.54,z-size*.14)
      shadow.scale.set(size*1.86,size*1.13,1)
    })
    this.render.render(this.hud,this.eye)
  }
}
