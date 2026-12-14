// Frame-stepped recording of the interactive rehearsal. Audio is the same Web
// Audio graph rendered offline, with the clock following the captured frames.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir=await mkdtemp(join(tmpdir(),'seven-film-'))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const FPS=24,seconds=29
const url=process.env.URL||'http://127.0.0.1:7199/'
const silent=join(dir,'picture.mp4'),song=join(dir,'mix.raw')
const errors=[]
console.log('Capture',dir)
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const origin=new Date('2026-01-01T12:00:00Z')
 await p.clock.install({time:origin})
 await p.addInitScript(seconds=>{
   window.AudioContext=class extends OfflineAudioContext{
     constructor(){
       super(2,seconds*44100,44100)
       this.epoch=performance.now()
       window.mix=this
     }
     get state(){return 'running'}
     get currentTime(){return Math.max(0,(performance.now()-this.epoch)/1000)}
   }
   const observed=new WeakMap()
   window.align=()=>{
     const now=performance.now()
     for(const a of document.getAnimations()){
       if(!observed.has(a)){
         observed.set(a,now)
         a.pause()
       }
       a.currentTime=now-observed.get(a)
     }
   }
 },seconds)
 await p.goto(new URL('?demo',url).href)
 await p.waitForSelector('#rehearsal button:enabled')
 await p.clock.pauseAt(new Date(+origin+13000))
 await p.evaluate(()=>{
   document.dispatchEvent(new PointerEvent('pointerdown'))
   document.querySelector('#rehearsal button').click()
 })
 const enc=spawn('ffmpeg',['-v','error','-f','image2pipe','-framerate',String(FPS),'-vcodec','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-crf','17','-preset','veryfast',silent],{stdio:['pipe','inherit','inherit']})
 const closed=once(enc,'close')
 const cues=[[4.6,'[data-a=knock]'],[7.4,'[data-a=guess][data-id=hit]'],[19.8,'[data-a=guess][data-id=stay]'],[23.2,'[data-a=guess][data-id=stay]']]
 let elapsed=0
 for(let i=0;i<seconds*FPS;i++){
   const t=Math.round(i*1000/FPS)
   if(i)await p.clock.fastForward(t-elapsed)
   elapsed=t
   if(cues[0]?.[0]<=t/1000){
     const [,sel]=cues.shift()
     await p.evaluate(s=>document.querySelector(s)?.click(),sel)
   }
   await p.evaluate(()=>window.align())
   const buf=await p.screenshot({type:'jpeg',quality:93,timeout:5000})
   if(!enc.stdin.write(buf))await once(enc.stdin,'drain')
   if(i%(FPS*4)===0)console.log(i/FPS,await p.locator('.turn').innerText())
 }
 enc.stdin.end()
 if((await closed)[0]!==0||errors.length)throw Error(errors.join(',')||'encode error')
 const hasResult=await p.locator('.scorecard').count()
 if(!hasResult)throw Error('Missing settlement')
 const data=await p.evaluate(async()=>{
   const track=await window.mix.startRendering()
   const l=track.getChannelData(0),r=track.getChannelData(1)
   const raw=new Float32Array(l.length*2)
   for(let i=0;i<l.length;i++){raw[2*i]=l[i];raw[2*i+1]=r[i]}
   const bytes=new Uint8Array(raw.buffer)
   let out=''
   for(let i=0;i<bytes.length;i+=24000)out+=btoa(String.fromCharCode(...bytes.subarray(i,i+24000)))
   return out
 })
 await writeFile(song,Buffer.from(data,'base64'))
 const mux=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',silent,'-f','f32le','-ar','44100','-ac','2','-i',song,'-c:v','copy','-c:a','aac','-b:a','192k','-af','afade=t=in:d=0.12,afade=t=out:st=28:d=0.98','-movflags','+faststart','previews/table-camera.mp4'],{stdio:'inherit'})
 if((await once(mux,'close'))[0]!==0)throw Error('mux failed')
 console.log('Saved previews/table-camera.mp4')
}finally{await browser.close()}
