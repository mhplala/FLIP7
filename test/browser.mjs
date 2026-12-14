import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const url=process.env.URL || 'http://localhost:5173/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
const errors=[]
async function open(w,h){
  const p=await browser.newPage({viewport:{width:w,height:h}})
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('.conn.on')
  return p
}
const btn=(p,a)=>p.locator('[data-a="'+a+'"]:enabled').first()
const click=async (p,a)=>btn(p,a).click()
try{
  const [a,b,c]=await Promise.all([open(1024,640),open(844,390),open(390,844)])
  await click(a,'profile')
  await a.locator('#nickname').fill('银杏')
  await click(a,'save')
  await click(a,'create')
  const code=await a.locator('.code').innerText()
  await click(a,'invite')
  const shared=await a.locator('#url').inputValue()
  assert.equal(new URL(shared).searchParams.get('room'),code)
  assert.equal(new URL(shared).pathname,new URL(url).pathname)
  if(!['localhost','127.0.0.1'].includes(new URL(url).hostname)){
    assert.equal(shared,url+'?room='+code)
    assert.equal(a.url(),shared)
  }
  await click(a,'close')
  await click(b,'join')
  await b.fill('#number',code)
  await b.fill('#nickname','阿柒')
  await click(b,'enter')
  await b.waitForSelector('.roster')
  await c.goto(shared,{waitUntil:'domcontentloaded'})
  await c.waitForSelector('.conn.on')
  assert.equal(await c.locator('#number').inputValue(),code)
  await c.fill('#nickname','秋天')
  await click(c,'enter')
  await a.waitForFunction(()=>document.querySelectorAll('.guest').length===3)
  console.log('PASS: 3 separate Chrome contexts, code and invite link')
  await click(a,'goal')
  await click(a,'start')
  const pages=[a,b,c]
  for(const p of pages)await p.waitForSelector('.opponents .seat')
  await a.screenshot({path:'/private/tmp/f7-3p.jpg'})
  console.log('PASS: 3 players at table')
  async function advanceRound(){
    for(let i=0;i<160;i++){
      const results=await Promise.all(pages.map(p=>p.evaluate(()=>{
        const $=s=>document.querySelector(s)
        if($('.results'))return 'finished'
        if($('.dealing'))return 'busy'
        const move=$('button[data-a="target"]') || $('button[data-a="stay"]:enabled') || $('button[data-a="hit"]:enabled')
        if(move){move.click();return 'move'}
        return 'idle'
      })))
      if(results.every(s=>s==='finished'))return
      await a.waitForTimeout(185)
    }
    throw Error('round timed out: '+await Promise.all(pages.map(p=>p.locator('body').innerText())))
  }
  await advanceRound()
  await Promise.all(pages.map(p=>p.waitForSelector('.scorecard:not(.counting) .scores')))
  const allScores=await Promise.all(pages.map(p=>p.locator('.scores').innerText()))
  const clean=t=>t.replace(/[你\s]/g,'')
  assert.deepEqual(allScores.map(clean),Array(3).fill(clean(allScores[0])))
  console.log('PASS: first round scores identical',allScores[0])
  await a.screenshot({path:'/private/tmp/f7-result.jpg'})
  await click(a,'next')
  await a.waitForFunction(()=>!document.querySelector('.results'))
  await c.reload()
  await c.waitForSelector('.opponents .seat')
  assert.match(await c.locator('.round').innerText(),/2/)
  console.log('PASS: reload and reconnect')
  await advanceRound()
  await a.close()
  await b.waitForSelector('[data-a=next]')
  await click(b,'next')
  await b.waitForFunction(()=>!document.querySelector('.results'))
  await click(c,'leave')
  await click(c,'exit')
  await c.waitForSelector('.menu .gold')
  console.log('PASS: host transfer and explicit leave')
  assert.deepEqual(errors,[])
}finally{console.log('Errors:',errors);await browser.close()}
