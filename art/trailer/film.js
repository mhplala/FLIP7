import * as T from 'three'
import { Stage } from '../../src/scene.js'
import { art } from '../../src/cards.js'
import { optics } from './optics.js'

const W=1920,H=1080,pi=Math.PI,clamp=t=>Math.max(0,Math.min(1,t)),out=t=>1-(1-clamp(t))**3
const mix=(a,b,t)=>a+(b-a)*clamp(t),sine=t=>(1-Math.cos(pi*clamp(t)))*.5
let rng=2456
const random=()=>((rng=(rng*1664525+1013904223)>>>0)/4294967296)
const vec=(...p)=>new T.Vector3(...p)
const screen=document.querySelector('#film'),c=screen.getContext('2d',{alpha:false})
const layer=document.createElement('canvas')
class MovieStage extends Stage { animate(){} }
const stage=new MovieStage(layer)
const {camera,room,world,backGroup,render}=stage
const logo=new Image()
logo.src='/art/logo.webp'
await logo.decode()
while(!stage.ready||!stage.loaded||!stage.cast||!stage.artwork.image)await new Promise(resolve=>setTimeout(resolve,45))
await document.fonts.ready
render.setPixelRatio(1);render.setSize(W,H,false)
camera.aspect=W/H
stage.world.scale.x=1
stage.fitProps()
stage.show('play')
stage.placePeople([3,2,0,4,5])
const people=stage.people,shoot=optics(W,H)
room.fog.density=.026
const accent=new T.PointLight(0xffc659,16,16)
room.add(accent)
const hair=new T.DirectionalLight(0xffd9a1,1.7)
hair.position.set(3,3,-5);room.add(hair)
const ranks=[1,3,5,7,9,12,10]
function deal(number){
  const mesh=stage.card(number),shade=new T.Mesh(new T.PlaneGeometry(2.5,2.9),
    new T.MeshBasicMaterial({map:stage.shadowTex,transparent:true,opacity:.96,depthWrite:false}))
  shade.rotation.x=-pi/2
  room.add(mesh,shade)
  return {mesh,shade}
}
const pieces=ranks.map(deal),nine=deal(9)
const dust=Array.from({length:172},()=>[random()*W,random()*H,random()*6.28,random(),random()])
const sparks=Array.from({length:412},()=>[random()*2*pi,random()**.8*1420,random()*12+1,12*random()-6,random(),random()])
const nineArt=art(9)
function flare(x,y,r,col,k=1){
  c.save()
  c.globalCompositeOperation='lighter';c.globalAlpha=clamp(k)
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(.3,col+'52');g.addColorStop(1,col+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  c.restore()
}
function streak(x,y,level){
  flare(x,y,208,'#ff7318',level*.38)
  c.save()
  c.translate(x,y);c.scale(5,.12);flare(0,0,180,'#ffba57',level)
  c.restore()
}
function motes(t,level=.7){
  c.save();c.globalCompositeOperation='lighter'
  for(const [x,y,f,d,s] of dust){
    c.globalAlpha=(.55+.45*Math.cos(f+t*2))*level*(.15+d*.84)
    c.fillStyle='#ffb051';c.beginPath()
    c.arc(x+17*Math.sin(f+t*.72),H-(y+t*(14+s*24))%H,.85+2.35*d**3,0,pi*2);c.fill()
  }
  c.restore()
}
function explosion(x,y,age,won=false){
  if(age<0)return
  const d=1-Math.exp(-2.9*age)
  flare(x,y,820,won?'#ffad24':'#ff4312',1-clamp(age*3.6))
  for(let i=0;i<sparks.length;i++){
    const [a,r,s,f,q,k]=sparks[i]
    const u=x+Math.cos(a)*r*d,v=y+Math.sin(a)*r*.68*d-290*age+380*age**2
    c.save();c.translate(u,v);c.rotate(a+age*f)
    c.globalAlpha=clamp(1.58-age-k*.52)
    if(!won && i<69){
      const size=s*3
      c.scale(Math.cos(age*f*2),1)
      c.beginPath();c.moveTo(-size,-size*.6);c.lineTo(size,-size);c.lineTo(size*q,size);c.lineTo(-size,size*.3);c.closePath();c.clip()
      c.drawImage(nineArt,Math.floor(q*394),Math.floor(k*610),96,96,-size,-size,size*2,size*2)
    }else{
      c.globalCompositeOperation='lighter'
      c.fillStyle=k>.65?'#fff3ad':won?'#f9ad36':'#fb4e10'
      c.fillRect(0,0,s*(won?.55:.32),s*1.54)
    }
    c.restore()
  }
}
function vignette(x,y,w,h,alpha=.74){
  c.save();c.translate(x,y);c.scale(w,h)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'rgba(9,3,2,'+alpha+')');g.addColorStop(1,'#07010100')
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function type(text,x,y,size,progress=1,opts={}){
  if(progress<=0)return
  c.save()
  const pct=out(progress)
  c.globalAlpha=clamp(progress*2.2)
  c.translate(x,y+(1-pct)*38)
  const z=opts.punch?1+.65*(1-pct):.945+.055*pct
  c.scale(z,z)
  const f=opts.small?'700 '+size+'px "PingFang SC",sans-serif':'900 '+size+'px "Songti SC","STSong",serif'
  c.font=opts.font||f;c.textBaseline='middle';c.textAlign='center'
  c.letterSpacing=(opts.spacing??(.075*size))+size*.14*(1-pct)+'px'
  c.shadowColor='#080301';c.shadowBlur=24;c.shadowOffsetY=8
  if(opts.small){
    c.fillStyle='#fff1d4';c.fillText(text,0,0)
  }else{
    const g=c.createLinearGradient(0,-.57*size,0,size*.51)
    const palette=opts.red?['#fff1af','#ff8654','#ec3017','#ff8651']:['#fffcdb','#ffda8a','#ec9427','#fff0b6']
    for(let i=0;i<4;i++)g.addColorStop([0,.43,.79,1][i],palette[i])
    c.strokeStyle=opts.red?'#6c1c10':'#6f300a';c.lineWidth=size*.028
    c.strokeText(text,0,.032*size)
    c.shadowBlur=0;c.shadowOffsetY=0
    c.fillStyle=g;c.fillText(text,0,0)
  }
  c.restore()
}
function rule(x,y,width,progress){
  c.save();c.globalAlpha=clamp(progress*2)
  c.translate(x,y)
  const dx=width*out(progress)/2
  for(const side of [-1,1]){
    const g=c.createLinearGradient(0,0,dx*side,0)
    g.addColorStop(0,'#ffc256');g.addColorStop(1,'#ffa65300')
    c.fillStyle=g;c.fillRect(side*19,-1.25,side*dx,2.5)
  }
  c.rotate(pi/4);c.fillStyle='#ffd78a';c.fillRect(-6,-6,12,12);c.restore()
}
function lens(eye,at,fov,roll=0){
  camera.position.set(...eye);camera.fov=fov;camera.updateProjectionMatrix()
  camera.lookAt(...at);camera.rotateZ(roll);camera.updateMatrixWorld()
  return camera.position.distanceTo(vec(...at))
}
function pose(p,t,i,close=false){
  const phase=t*1.46+i
  const {obj,head,paw}=p
  obj.visible=true
  obj.rotation.set(0,-p.angle*.69+.045*Math.sin(phase),0)
  obj.position.y=p.base+.031*Math.sin(phase)
  head.rotation.set(.11+.066*Math.sin(t*1.44+i),.095*Math.cos(phase*.74),.061*Math.sin(i+t*1.41))
  paw.rotation.set(-.19+.1*Math.cos(phase),0,.05*Math.cos(phase*1.62))
  if(close){
    head.rotation.y+=.18*Math.cos(t*3)
    head.rotation.z-=.09
    paw.rotation.z+=.12*(1+Math.sin(t*2.7))
  }
  head.traverse(o=>{
    if(!o.morphTargetInfluences)return
    o.morphTargetInfluences[0]=clamp(1-Math.abs((t+i*.47)%3.16-1.65)/.086)
    o.morphTargetInfluences[1]=i===2?-.55:.2
  })
}
const put=(card,x,y,z,s,rx,ry,rz)=>{
  const {mesh,shade}=card
  mesh.visible=shade.visible=true
  mesh.position.set(x,y,z);mesh.scale.setScalar(s);mesh.rotation.set(rx,ry,rz,'YXZ')
  shade.position.set(x,.026,z);shade.scale.setScalar(s*(1+y*.22));shade.material.opacity=.94/(1+y*1.96)
}
function row(t){
  for(let i=0;i<6;i++){
    const f=clamp((t-.397*i)/.48)
    if(!f)continue
    const left=1-out(f),air=1-f
    const x=(i-2.5)*1.091
    put(pieces[i],x+left*2.3,.05+air*(1.81+f*1.55),.87+Math.abs(x)*.04-left*2.6,1.015,-pi/2+air*.46,(-.054*x)+left,air*-.22)
  }
}
const zoom=t=>Math.sin(t*1.2)*.031
const black=(k)=>{c.save();c.globalAlpha=clamp(k);c.fillStyle='#050202';c.fillRect(0,0,W,H);c.restore()}
const cutTimes=[0,2.25,2.95,3.55,4.25,6.25,9.25,11.25,13.75,15.9,17.2,18.3,20.5,23.75,27.5]
window.cinema=async(t,preview=false)=>{
  const cut=cutTimes.findLastIndex(d=>d<=t)
  const u=t-cutTimes[cut]
  let focus=5,blur=14,exposure=1.04,dim=0
  const replay=cut===9||cut===12
  if(replay){
    const clock=cut===9?18.84+u:(u<1.32?1.22+u*1.7:u<2.31?Math.min(6.39,4.56+(u-1.32)*2.22):6.61+(u-2.31)*1.36)
    const shot=new Image()
    shot.src='/replay/'+Math.round(clock*60)+'.jpg'
    await shot.decode()
    const scale=cut===9?1.48+u*.036:u>=2.31?1.49+(u-2.31)*.021:u<1.32?1.05:1.21
    const hh=W*.6*scale
    c.drawImage(shot,(W-W*scale)/2,H/2-hh*(cut===9?.426:u>=2.31?.421:.5),W*scale,hh)
    if(cut===9)black(sine((u-.9)/.4))
  }else{
    stage.deck.visible=cut===0||cut===4||cut===6
    stage.top.intensity=56
    accent.position.set(2,4,-3);accent.intensity=22;accent.color.setHex(0xffad4d)
    hair.intensity=2.15
    people.forEach((p,i)=>pose(p,t,i,[1,2,3,6].includes(cut)))
    for(const a of [...pieces,nine])a.mesh.visible=a.shade.visible=false
    if(cut===0){
      const p=u/2.25
      focus=lens([-6.35+2.54*p,1.14-.64*p,4.88-.87*p],[-4.96+.41*p,.68-.24*p,.52+.66*p],29-5*p,-.056+.08*p)
      blur=32;exposure=.84
      accent.position.set(-5.74,1.34,-.51);accent.intensity=7
      dim=1-out(u/.78)
    }else if(cut<=3){
      const n=[0,1,0,3][cut],p=people[n],q=p.obj.position
      const sign=n===3?-1:1
      const at=[q.x+.32*sign,q.y+.56,q.z+.91]
      focus=lens([q.x+sign*(1.92-u*.85),q.y+.19+u*.28,q.z+5.54-u*.63],at,24.5-3.7*u,.054*sign)
      accent.position.set(q.x+1.4,q.y+1,q.z+3.8);accent.intensity=5
      p.head.rotation.x+=.18-.3*out(u/.58)
      blur=34
    }else if(cut===4){
      const p=out(u/2.2)
      focus=lens([-.7+p*.84,1.27+p*2.82,3.36+p*5.8],[0,1.24,-5.7],30+7*p,zoom(t))
      blur=8
    }else if(cut===5){
      const d=sine(u/2.75)
      row(u+.06)
      focus=lens([-2.97+2.97*d,2.29+5.18*d,4.95-1.54*d],[-2.1+2.1*d,0,.41],31,-.14+.14*d)
      blur=12;accent.position.set(-3.7+u*2.2,2.6,.82);accent.intensity=6.25
    }else if(cut===6){
      const p=people[2]
      people[1].obj.visible=false
      p.head.rotation.y=-.19+.28*sine(u/1.62)
      p.head.rotation.x=.11-.245*sine(u/1.4)
      focus=lens([1.84-u*.72,2.34-.36*u,-.21-u*.62],[-1.19+u*.26,2.12,-6.23],29-u*1.57,-.02)
      accent.position.set(1.35,3.68,-4);accent.intensity=7
      blur=36
    }else if(cut===7||cut===8||cut===10||cut===11){
      const red=cut===8
      const lift=cut===7?out(u/.81):1
      const turn=cut===7?.4*sine(u/2.45):red?.4+.6*out(u/.48):cut===10?.4+.6*out(u/.78):1
      const back=cut===7
      const zoom=back?out(u/2.75):red?1:cut===10?1-u*.11:.89-u*.28
      const aim=back?-.86*out(u/1.13):0
      const y=.21+lift*1.32
      const x=back?.46*out(u/1.13):0
      row(4)
      focus=lens([.59-zoom*.45,2.55-zoom*.54,6.6-zoom*2.69],[aim,1.42,0],38-zoom*4,.04*Math.sin(t*3))
      if(!red||u<.63)put(red?nine:pieces[6],x,y,.01,1,-(1-lift)*pi/2-.16,pi*(1-turn),.07*Math.sin(t*3))
      accent.color.setHex(red?0xff2a0a:0xffc040)
      accent.position.set(0,2.12,1.61);accent.intensity=red?13:3.64
      blur=24
      if(back)dim=.87*sine((u-2.21)/.29)
    }else{
      const d=out(u/1.18)
      focus=lens([.4-.1*u,2.64+.06*u,8.4-.16*u],[0,1.87,0],38,0)
      for(const p of people)p.obj.visible=false
      for(let i=0;i<7;i++){
        const k=i-3,spread=out((u-.042*i)/.81)
        const x=k*spread*.96,fall=Math.abs(k)**2*.018*spread
        put(pieces[i],x,1.24-fall-(1-d)*2,.42-Math.abs(k)*.068,1.09,-.07,(1-spread)*pi+Math.sin(t+i)*.046,-k*.12*spread)
      }
      blur=39;exposure=.77;accent.position.set(0,2.1,2.2);accent.intensity=6
    }
    shoot(stage,t,focus,blur,exposure)
    c.drawImage(layer,0,0,W,H)
    motes(t)
    if(cut===0)streak(910+u*175,418-101*u,.54*Math.sin(pi*u/2.25))
    if(cut===4){
      vignette(960,907,1040,310)
      type('今夜，谁敢翻到最后？',960,837,87,(u-.24)/.62)
    }
    if(cut===5){
      let sum=0
      for(let i=0;i<6;i++)if(u>=i*.397+.31)sum+=ranks[i]
      if(sum){
        const pos=960+466*(1-sine((u-.8)/1.05))
        vignette(pos,222,464,218)
        type(sum+' 分',pos,224,92,clamp((u-.28)/.14))
      }
    }
    if(cut===6){
      vignette(491,518,700,659,.9)
      type('收手？',499,455,161,u/.48)
      rule(456,598,578,(u-.17)/.6)
      type('稳拿 37 分',456,686,54,(u-.32)/.44,{small:true})
    }
    if(cut===7){
      vignette(512,529,871,802,.88)
      type('第七张',495,419,87,(u-.34)/.45,{spacing:17})
      rule(495,533,658,(u-.47)/.54)
      type('翻不翻？',536,669,144,(u-.86)/.42,{punch:true})
      streak(1288,540,Math.max(0,1-Math.abs(u-1.94)/.22))
    }
    if(cut===8){
      explosion(955,512,u-.63)
      if(u>.64){
        vignette(960,533,960,647,.78)
        type('爆 牌',960,474,203,(u-.65)/.37,{red:true,punch:true})
        type('数字重复　本轮归零',960,699,57,(u-.83)/.36,{small:true})
      }
    }
    if(cut===10)streak(960,458,1-clamp(u*2.4))
    if(cut===11){
      explosion(960,456,u,true)
      vignette(960,752,1100,328,.88)
      type('七张不同',960,741,105,u/.38,{punch:true})
      type('额外 +15 分',960,865,54,(u-.27)/.37,{small:true,spacing:6})
    }
    if(cut===13){
      vignette(960,242,1200,385,.86)
      const p=out((u-.14)/.72),w=(863+152*(1-p))*(1+u*.012)
      c.save();c.globalAlpha=p;c.shadowColor='#280b01';c.shadowBlur=41;c.shadowOffsetY=9
      c.drawImage(logo,960-w/2,257-w/6,w,w/3);c.restore()
      type('七 翻 酒 馆',960,435,62,(u-.41)/.59,{spacing:6})
      streak(446+clamp((u-.61)/1.18)*1044,358,Math.max(0,Math.sin(pi*clamp((u-.61)/1.18)))*.8)
      vignette(960,900,1344,223,.95)
      type('3–8 人联机　 ·　 浏览器即玩　 ·　 目标 200 分',960,887,42,(u-.68)/.54,{small:true,spacing:3})
      dim=sine((u-3.22)/.53)
    }
    black(dim)
  }
  c.fillStyle='#050303';c.fillRect(0,0,W,96);c.fillRect(0,984,W,96)
  if(preview){
    const scaled=document.createElement('canvas');scaled.width=640;scaled.height=360
    scaled.getContext('2d').drawImage(screen,0,0,640,360)
    return scaled.toDataURL('image/jpeg',.93)
  }
  return screen.toDataURL('image/jpeg',.945)
}
