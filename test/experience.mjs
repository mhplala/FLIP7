// Reproducible closing hands, using Table and the normal wire format.
// Only this browser intercepts the socket. No seed or test controls in the app.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Table,seat,points} from '../game.mjs'
import {duration} from '../scoring.mjs'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
const page=await browser.newPage({viewport:{width:1360,height:820}})
page.setDefaultTimeout(12000)
page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE',e.message)})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,210))})
const shot=name=>page.screenshot({path:'/private/tmp/f7-'+name+'.jpg',quality:93})
const click=a=>page.locator('[data-a="'+a+'"]').first().click()
let socket
await page.routeWebSocket('**/play',ws=>{socket=ws;ws.onMessage(data=>{
  const m=JSON.parse(data)
  if(m.type==='react')ws.send(JSON.stringify({type:'react',id:'0',icon:m.icon}))
})})
const names=['赤尾','白露','老麦','灰爵','黑桃','阿墨','夜巡','露比']
let seq=0
function make(n=4){
  const t=new Table('876543',seat('0',names[0],0))
  t.seq=++seq;t.turn=0;t.phase='play';t.round=10
  for(let i=1;i<n;i++)t.players.push(seat(String(i),names[i],[0,2,3,4,1,5,6,7][i],true))
  t.players.forEach((p,i)=>Object.assign(p,{hand:[[1,3,5,7,9,12],[10,4,'x2','+6'],[8,11,5],[9,10,6],[11,9,6,'life'],[8,10,12,'+10'],[12,9,5,8],[2,4,8]][i],
    score:[156,170,159,131,141,140,148,129][i],status:i===0?'in':i===3?'bust':i===2?'ice':'stay'}))
  t.pack=[1,2,3,4,5,6,7,8,10]
  return t
}
function send(t){
  const now=Date.now()
  t.readyAt=now+t.events.reduce((a,e)=>a+duration(e),0)
  t.deadline=now+30000
  seq=t.seq
  socket.send(JSON.stringify({type:'state',state:t.view(),now}))
}
async function score(t,skip=false){
  await page.waitForSelector('.scorecard.counting')
  assert.equal(await page.locator('.finale').count(),0)
  if(skip)await click('skip')
  await page.waitForSelector('.scorecard:not(.counting)',{state:'attached'})
  for(const p of t.players)assert.equal(await page.locator('.entry[data-id="'+p.id+'"] .bank').textContent(),String(p.score))
}
try{
  await page.goto(process.env.URL||'http://localhost:5173/')
  await page.waitForSelector('.conn.on')
  await click('sound')
  await page.locator('[data-volume=music]').fill('67')
  await page.locator('[data-volume=fx]').fill('52')
  await click('mute')
  await click('mute')
  assert.deepEqual(await page.evaluate(()=>['music','fx','sound'].map(k=>localStorage.getItem('seven.'+k))),['67','52','on'])
  await click('close')
  socket.send(JSON.stringify({type:'seat',id:'0',code:'876543',secret:'test'}))
  let t=make()
  send(t)
  await page.waitForSelector('body[data-risk="6"] .pulse')
  await page.waitForTimeout(2100)
  await shot('six')
  await click('react')
  await page.locator('[data-a=emoji][data-id="5"]').click()
  await page.waitForSelector('.bubble')
  socket.send(JSON.stringify({type:'react',id:'2',icon:2}))
  await page.waitForTimeout(480)
  await shot('quips')
  t.act('0','hit')
  assert.equal(t.winner,'0')
  send(t)
  await page.waitForSelector('.dealing')
  await page.waitForTimeout(320)
  assert.equal(await page.locator('.myRound b').innerText(),'37')
  assert.equal(await page.locator('.finale').count(),0)
  await score(t)
  await page.waitForSelector('.finale.win')
  await page.waitForTimeout(1670)
  await shot('win')
  await click('review')
  await shot('ledger')
  assert.equal(await page.locator('.entry.first .bank').innerText(),'218')
  console.log('PASS: mix, reactions, suspense, seven-card +15, 218 vs 204, final rankings')
  t=make(8);send(t)
  await page.waitForTimeout(1750)
  await shot('packed')
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(600)
  await shot('packed-mobile')
  await page.setViewportSize({width:1360,height:820})
  await page.waitForTimeout(420)
  t.pack.push(9)
  t.act('0','hit')
  assert.equal(t.winner,'1')
  send(t)
  await page.waitForSelector('#impact.bust div')
  await page.waitForTimeout(190)
  await shot('burst')
  await score(t)
  await page.waitForSelector('.finale.loss')
  await page.waitForTimeout(1950)
  await shot('loss')
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(520)
  await shot('loss-mobile')
  assert.match(await page.locator('.finale p').innerText(),/相差 48/)
  await click('review')
  await shot('ledger-mobile')
  assert.equal(await page.locator('.mine .earned').innerText(),'+0')
  console.log('PASS: bust, loss, score gap and eight seats')
  t=make()
  t.players[0].score=204-points(t.players[0])
  send(t)
  await page.waitForSelector('body[data-risk="6"]')
  t.act('0','stay');send(t)
  await score(t,true)
  assert.match(await page.locator('.scorecard .decor').innerText(),/并列/)
  assert.equal(await page.locator('.finale').count(),0)
  console.log('PASS: skip, 204-204 overtime, no premature celebration')
  assert.deepEqual(errors,[])
}finally{console.log('Errors',errors);await browser.close()}
