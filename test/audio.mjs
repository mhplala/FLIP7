import { chromium } from 'playwright-core'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const p=await browser.newPage()
  const file=await readFile(new URL('../src/music.js',import.meta.url),'utf8')
  const data=await p.evaluate(async src=>{
    const {band}=await import(URL.createObjectURL(new Blob([src],{type:'text/javascript'})))
    const ac=new OfflineAudioContext(1,48000*24,48000),step=band(ac,ac.destination)
    const counts=[]
    for (const [i,heat,ending] of [[0,0,''],[1,6,''],[2,0,'win'],[3,0,'loss']]){
      let time=i*6+.02,k=0
      while(time<(i+1)*6)time+=step(k++,time,heat,ending)
      counts.push(k)
    }
    const samples=(await ac.startRendering()).getChannelData(0)
    const peak=samples.reduce((a,v)=>Math.max(a,Math.abs(v)),0)
    const rms=counts.map((_,i)=>Math.sqrt(samples.slice(i*288000,(i+1)*288000).reduce((n,v)=>n+v*v,0)/288000))
    const pcm=Int16Array.from(samples,v=>v*32767)
    const bytes=new Uint8Array(pcm.buffer)
    let encoded=''
    for(let i=0;i<bytes.length;i+=24000)encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+24000)))
    return {counts,peak,rms,encoded}
  },file)
  const {counts,peak,rms,encoded}=data
  assert.ok(peak<1&&rms.every(x=>x>.003)&&counts[0]<counts[1]&&counts[2]>counts[3])
  console.log('PASS: normal, tense, win, loss',{counts,peak,rms})
  await writeFile('/private/tmp/f7-preview.raw',Buffer.from(encoded,'base64'))
}finally{await browser.close()}
