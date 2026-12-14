import {chromium} from 'playwright-core'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const root=process.env.FILM_TMP||'/private/tmp/f7-film'
const replay=process.env.REPLAY||root+'/replay'
const mode=process.argv[2]||'contact'
await mkdir(root,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1920,height:1080}})
page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,700))})
page.on('pageerror',console.error)
await page.route('**/replay/*.jpg',async r=>r.fulfill({body:await readFile(join(replay,'shot'+r.request().url().split('/').pop())),contentType:'image/jpeg'}))
const start=Date.now()
try{
 await page.goto((process.env.URL||'http://localhost:5173/')+'art/trailer/')
 await page.waitForFunction(()=>!!window.cinema,{},{timeout:20000})
 const frame=async(t,preview)=>Buffer.from((await page.evaluate(([s,p])=>window.cinema(s,p),[t,preview])).split(',')[1],'base64')
 if(mode==='contact'){
   const times=[.83,1.99,2.59,3.28,3.95,5.49,6.98,7.96,8.94,10.45,12.8,14.28,14.72,16.63,18.12,19.56,21.11,22.27,23.6,25.6]
   for(const [i,t] of times.entries())await writeFile(join(root,'p'+i+'.jpg'),await frame(t,true))
 }else if(mode==='video'){
   const enc=spawn('ffmpeg',['-v','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-crf','16','-preset','veryfast','-movflags','+faststart','-y',join(root,'picture.mp4')],{stdio:['pipe','inherit','inherit']})
   for(let k=0;k<825;k++){
     if(!enc.stdin.write(await frame(k/30,false)))await once(enc.stdin,'drain')
     if(k%120===0)console.log('frame',k,'/ 825',Math.round((Date.now()-start)/1000)+'s')
   }
   enc.stdin.end()
   const [code]=await once(enc,'close')
   if(code!==0)throw Error('Encoding failed')
 }else if(mode==='sound'){
   const data=await page.evaluate(async()=>await (await import('./score.js')).score())
   await writeFile(join(root,'score.pcm'),Buffer.from(data,'base64'))
 }
 console.log(mode,'took',(Date.now()-start)/1000)
}finally{await browser.close()}
