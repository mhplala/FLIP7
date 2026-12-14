import { chromium } from 'playwright-core'
import { Table,seat } from '../game.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
try {
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 let wire
 const t=new Table('678991',seat('0','白露',2))
 t.phase='play';t.turn=1;t.round=2
 const names=['赤尾','黑桃','老麦','灰爵','阿墨','夜巡','露比']
 for(let i=0;i<7;i++)t.players.push(seat(String(i+1),names[i],[0,1,3,4,5,6,7][i]))
 t.players.forEach((p,i)=>Object.assign(p,{score:189-2*i,hand:[9,10,12]}))
 function send(){
   const now=Date.now()
   t.seq++;t.deadline=now+30000;t.readyAt=now
   wire.send(JSON.stringify({type:'state',state:t.view(),now}))
 }
 await p.routeWebSocket('**/play',w=>wire=w)
 await p.goto(process.env.URL||'http://127.0.0.1:7199/')
 await p.waitForSelector('.conn.on')
 wire.send(JSON.stringify({type:'seat',code:t.code,id:'0',secret:'test'}))
 send()
 await p.waitForSelector('.opponents:not(.standby)')
 await p.waitForTimeout(3000)
 const labels=()=>p.locator('.seat:visible').count()
 const displays=()=>p.locator('.seat').evaluateAll(tags=>tags.map(b=>[b.id,b.style.left,b.style.visibility]))
 const centre=()=>p.locator('#seat3').evaluate(el=>parseFloat(el.style.left))
 console.log('during wait',await displays())
 assert.equal(await labels(),7)
 const x=await centre()
 await p.mouse.move(980,400)
 await p.mouse.down()
 await p.mouse.move(650,405,{steps:12})
 await p.mouse.up()
 await p.waitForTimeout(430)
 assert.ok(Math.abs(await centre()-x)>7)
 t.turn=0;t.pending={owner:'0',card:'ice'}
 send()
 await p.waitForTimeout(650)
 assert.equal(await p.locator('.seat[data-a=target]:visible').count(),7)
 assert.ok(Math.abs(await centre()-50)<3)
 console.log('PASS: drag to look and recenter before choosing a target')
 for(const [width,height] of [[390,844],[844,390],[320,568],[1280,800]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(260)
   console.log(width,await labels())
   assert.equal(await labels(),7)
 }
 await p.emulateMedia({reducedMotion:'reduce'})
 t.pending=null;t.turn=1;t.players[1].hand=[1,2,3,7,9,10];send()
 await p.waitForTimeout(2600)
 assert.equal(await labels(),7)
 assert.deepEqual(errors,[])
 console.log('PASS: reduced motion on a six-card hand')
}finally{await browser.close()}
