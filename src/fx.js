import {art} from './cards.js'

import { startBand } from './music.js'

let ac, musicBus, effects, band, heat=0, ending=''
let enabled=localStorage.getItem('seven.sound')!=='off'
const levels={
  music:Number(localStorage.getItem('seven.music')??55),
  fx:Number(localStorage.getItem('seven.fx')??78)
}
export const volume=k=>levels[k]
export function volumeSet(k,v){
  levels[k]=Math.max(0,Math.min(100,Number(v)))
  localStorage.setItem('seven.'+k,levels[k])
  mix()
}
export function pressure(level){
  heat=level
  band?.pressure(level)
}
export function unlock(){
  if(!enabled || !window.AudioContext)return
  if(!ac){
    ac=new AudioContext()
    const limit=ac.createDynamicsCompressor()
    limit.threshold.value=-12;limit.ratio.value=5
    limit.connect(ac.destination)
    musicBus=ac.createGain();effects=ac.createGain()
    musicBus.gain.value=0;effects.gain.value=0
    musicBus.connect(limit);effects.connect(limit)
    band=startBand(ac,musicBus);band.pressure(heat);band.ending(ending)
    mix()
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{})
}
function mix(){
  if(!ac)return
  const t=ac.currentTime
  for(const [node,key] of [[musicBus,'music'],[effects,'fx']]){
    node.gain.cancelScheduledValues(t)
    node.gain.setTargetAtTime(enabled?levels[key]/100:0,t,.036)
  }
}
export function soundOn(){return enabled}
export function toggle(){
  enabled=!enabled
  localStorage.setItem('seven.sound',enabled?'on':'off')
  if(enabled){unlock();sfx('ok')}
  mix()
}
document.addEventListener('visibilitychange',()=>{
  if(!ac)return
  if(document.hidden)ac.suspend().catch(()=>{})
  else unlock()
})
export function intake(ms){
  if(!ac || !enabled || !ms)return
  const t=ac.currentTime,d=ms/1000
  musicBus.gain.setTargetAtTime(levels.music*.002,t,.05)
  musicBus.gain.setTargetAtTime(levels.music/100,t+d+.17,.18)
  tone(70,t,d+.13,.095,'sine',130)
  noise(t,d+.09,.09,900)
}
function tone(f,t,len,gain,type='sine',end=f){
  const osc=ac.createOscillator(),v=ac.createGain()
  osc.type=type
  osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+len)
  v.gain.setValueAtTime(.0001,t)
  v.gain.exponentialRampToValueAtTime(gain,t+.009)
  v.gain.exponentialRampToValueAtTime(.0001,t+len)
  osc.connect(v);v.connect(effects);osc.start(t);osc.stop(t+len+.02)
}
function noise(time,duration,gain,freq,filterType='bandpass',attack=.014){
  const buf=ac.createBuffer(1,Math.floor(ac.sampleRate*duration),ac.sampleRate)
  const samples=buf.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  const src=ac.createBufferSource(),v=ac.createGain(),b=ac.createBiquadFilter()
  b.type=filterType;b.frequency.value=freq;src.buffer=buf
  v.gain.setValueAtTime(0,time);v.gain.linearRampToValueAtTime(gain,time+attack)
  v.gain.exponentialRampToValueAtTime(.0001,time+duration)
  src.connect(b);b.connect(v);v.connect(effects);src.start(time)
}
export function endingSound(pose){
  if(ending===pose)return
  ending=pose
  band?.ending(pose)
  if(!pose||!ac||!enabled||document.hidden)return
  const t=ac.currentTime
  if(pose==='loss'){
    // Low table thump, exhale and a descending pair of felt piano notes.
    tone(90,t,.99,.22,'sine',38)
    noise(t+.26,1.87,.119,760,'lowpass',.41)
    tone(220,t+.44,1.4,.073,'triangle',211)
    tone(146.83,t+1.14,2.15,.083,'triangle')
    return
  }
  // A pair of clinking glasses, then a loose crowd of individual handclaps.
  for(const [at,base] of [[.17,1175],[.255,1568]]){
    for(const ratio of [1,1.57,2.39])tone(base*ratio,t+at,1.26/ratio,.06/ratio)
  }
  noise(t,2.45,.14,1550,'bandpass',.38)
  for(let i=0;i<9;i++){
    for(let at=.31+Math.random()*.52;at<3.25;at+=.21+Math.random()*.22){
      const gain=.19*(1-at/3.5)
      noise(t+at,.115,gain,1100+Math.random()*1000,'bandpass',.003)
      noise(t+at+.011,.073,gain*.74,2900,'highpass',.002)
    }
  }
}
export function sfx(name,step=0){
  if(!enabled||!ac||document.hidden)return
  const t=ac.currentTime
  if(name==='knock'){
    for(const dt of [0,.158]){
      noise(t+dt,.093,.26,940,'lowpass',.002)
      tone(194,t+dt,.14,.132,'sine',87)
      tone(368,t+dt,.075,.038,'triangle',259)
    }
  }else if(name==='treasure'){
    const notes=[587.33,880,1174.66,1479.98]
    notes.slice(0,step+1).forEach((f,i)=>{
      const at=t+i*.065
      noise(at,.043,.048,4700,'bandpass',.002)
      tone(f,at,.42,.05)
      tone(f*2.015,at,.18,.011)
    })
  }else if(name==='tick'){
    const pitch=450*2**(step/12)
    tone(pitch,t,.115,.065);tone(pitch*2.01,t,.07,.015)
  }else if(name==='cash'){
    ;[659,880,1318].forEach((f,i)=>tone(f,t+.062*i,.39,.067))
  }else if(name==='sad'){
    tone(260,t,.37,.074,'triangle',192);tone(188,t+.18,.38,.058,'triangle',130)
  }else if(name==='draw'){
    noise(t,.18,.21,4300);noise(t+.14,.09,.26,1700);tone(180,t+.14,.11,.12,'triangle',70)
  }else if(name==='bust'){
    noise(t,.85,.84,690,'lowpass');noise(t,.35,.4,4100)
    tone(180,t,.68,.45,'triangle',33);tone(88,t,.96,.29,'sine',23)
    for(let i=0;i<14;i++)noise(t+Math.random()*.55,.16,.26,900+Math.random()*4400)
  }else if(name==='ice'||name==='save'||name==='seven'||name==='ok'||name==='life'){
    const notes=name==='seven'?[523,659,784,988,1046,1318,1568]:name==='ice'?[2310,1650,1320]:[660,990]
    notes.forEach((f,i)=>{tone(f,t+i*.075,.54,.075);tone(2.004*f,t+i*.075,.18,.023)})
  }else if(name==='stay'){
    tone(350,t,.19,.12,'triangle',270);tone(220,t+.07,.22,.12)
  }else {
    tone(380,t,.075,.06,'triangle',180);noise(t,.042,.14,2400)
  }
}

const canvas=document.querySelector('#dust'),ctx=canvas.getContext('2d')
const motes=Array.from({length:74},()=>[Math.random(),Math.random(),Math.random()*1.6+.45,Math.random()*6])
let parts=[],last=performance.now()
const rand=(a,b)=>a+Math.random()*(b-a)
function frame(time){
  requestAnimationFrame(frame)
  const w=innerWidth,h=innerHeight,dt=Math.min(.044,(time-last)*.001)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  last=time
  ctx.clearRect(0,0,w,h)
  ctx.fillStyle='#ffda84'
  for(const [x,y,r,phase] of motes){
    ctx.globalAlpha=(Math.sin(time*.0015+phase)+1)*.21
    ctx.beginPath();ctx.arc(x*w+Math.sin(time*.00066+phase)*13,h-(y*h+time*.007*r)%h,r*.75,0,Math.PI*2);ctx.fill()
  }
  parts=parts.filter(p=>{
    p.age+=dt
    if(p.age>p.life)return false
    p.vy+=dt*p.gravity;p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.spin*dt
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a)
    ctx.globalAlpha=Math.min(1,(p.life-p.age)*3)
    if(p.image){
      ctx.scale(Math.cos(p.age*p.spin),1)
      ctx.beginPath();ctx.moveTo(-p.r,-p.r*.7);ctx.lineTo(p.r,-p.r);ctx.lineTo(.5*p.r,p.r);ctx.lineTo(-.7*p.r,p.r*.7);ctx.clip()
      ctx.drawImage(p.image,p.u,p.v,96,112,-p.r,-p.r,p.r*2,p.r*2)
    }else {
      ctx.fillStyle=p.color
      ctx.fillRect(-p.r/2,-p.r*.5,p.r,p.r*(p.star?1:2.8))
    }
    ctx.restore()
    return p.y<h+40
  })
  ctx.globalAlpha=1
}
requestAnimationFrame(frame)
export function burst(kind,card,title,caption){
  const bust=kind==='bust',seven=kind==='seven',ice=kind==='ice'
  const colors=bust?['#ffcd68','#ff6d15','#ff3712']:ice?['#baf8ff','#77e5ff','#fff']:['#ffba31','#fff194','#ffdd63','#ffe3b1']
  const el=document.querySelector('#impact')
  el.className=kind
  el.innerHTML='<div><b></b><span></span></div>'
  el.querySelector('b').textContent=title
  el.querySelector('span').textContent=caption
  if(bust)document.querySelector('#world').animate([{transform:'translateX(-8px)'},{transform:'translate(10px,7px)'},{transform:'translate(-8px,-5px)'},{transform:'translate(5px,3px)'},{transform:'none'}],{duration:310})
  const w=innerWidth,h=innerHeight
  for(let i=0;i<(seven?270:bust?168:58);i++){
    const a=rand(0,6.28),s=rand(.12,1.03)*h
    const p={age:0,life:rand(.47,1.34),x:w*.5+rand(-48,48),y:h*.51+rand(-70,70),r:rand(1.6,5.8),spin:rand(-15,15),a,
      vx:Math.cos(a)*s,vy:Math.sin(a)*s-(seven?460:180),gravity:h*1.5,color:colors[i%colors.length],star:i%3===0}
    if(i<35 && bust)Object.assign(p,{image:art(card),r:h*rand(.014,.032),u:i%5*96,v:Math.floor(i/5)*96})
    parts.push(p)
  }
  sfx(kind)
}
