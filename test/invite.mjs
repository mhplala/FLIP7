import { chromium } from 'playwright-core'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'

const root=new URL(process.env.URL || 'http://127.0.0.1:5173/')
const invite=new URL(root)
invite.searchParams.set('table',process.env.TEST_TABLE || randomBytes(8).toString('hex'))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
const button=(p,a)=>p.locator('[data-a="'+a+'"]').first()
async function open(w,h){
  const p=await browser.newPage({viewport:{width:w,height:h}})
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(invite.href,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('.conn.on')
  await p.waitForSelector('[role=dialog] #nickname')
  assert.equal(await p.locator('#number').count(),0)
  return p
}
async function enter(p,name){
  await p.fill('#nickname',name)
  await button(p,'enter').click()
  await p.waitForSelector('.roster')
  assert.equal(p.url(),invite.href)
  return p.locator('.code').innerText()
}
async function leave(p){
  await button(p,'leave').click()
  await button(p,'exit').click()
  await p.waitForSelector('.menu')
}
try{
  const [a,b,c]=await Promise.all([open(1120,740),open(390,844),open(844,390)])
  await b.screenshot({path:'/private/tmp/f7-friends.jpg'})
  const code=await enter(a,'甲')
  assert.match(code,/^\d{6}$/)
  assert.equal(await a.locator('[data-a=goal].active').getAttribute('data-id'),'200')
  assert.deepEqual(await Promise.all([enter(b,'乙'),enter(c,'丙')]),[code,code])
  await button(a,'start').and(a.locator(':enabled')).waitFor()
  await button(a,'invite').click()
  const copied=new URL(await a.inputValue('#url'))
  assert.equal(copied.search,invite.search)
  assert.equal(copied.pathname,root.pathname)
  if(!['127.0.0.1','localhost'].includes(root.hostname))assert.equal(copied.href,invite.href)
  await button(a,'close').click()
  await b.reload({waitUntil:'domcontentloaded'})
  await b.waitForSelector('.roster')
  assert.equal(await b.locator('.guest').count(),3)
  assert.equal(b.url(),invite.href)
  await leave(c)
  await leave(b)
  await leave(a)
  await c.goto(invite.href,{waitUntil:'domcontentloaded'})
  await c.waitForSelector('.conn.on')
  await enter(c,'新房主')
  assert.equal(await c.locator('.guest').count(),1)
  assert.match(await c.locator('.guest').innerText(),/房主/)
  await leave(c)
  assert.deepEqual(errors,[])
  console.log('PASS: reusable link, 200 points, simultaneous joins, invite, refresh, fresh room after all leave')
}finally{await browser.close()}
