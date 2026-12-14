import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const server=process.env.URL||'http://localhost:5173/'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
try {
 const page=await b.newPage({viewport:{width:1300,height:780}})
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
 const shot=async n=>page.screenshot({path:'/private/tmp/f7-'+n+'.jpg',quality:92})
 await page.goto(server)
 await page.waitForSelector('.conn.on')
 await page.locator('.profile').click()
 await page.waitForSelector('.viewer canvas')
 await page.waitForTimeout(850)
 await shot('profile')
 await page.locator('[data-a=pick]').nth(5).click()
 await page.waitForTimeout(400)
 await shot('owl')
 await page.locator('[data-a=save]').click()
 await page.locator('[data-a=solo]').click()
 await page.waitForSelector('.seat')
 let gotBust=false,gotTarget=false
 for(let i=0;i<650;i++){
   const event=await page.evaluate(()=>{
     const $=s=>document.querySelector(s)
     if($('#impact.bust div') && Number(getComputedStyle($('#impact.bust div')).opacity)>.06)return 'bust'
     if($('.dealing'))return
     if($('.targetlist'))return 'target'
     if($('.results .gold')){$('.results .gold').click();return 'round'}
     if($('[data-a=hit]:enabled')){$('[data-a=hit]:enabled').click();return 'hit'}
   })
   if(event==='bust'&&!gotBust){
     gotBust=true
     await shot('bust')
     console.log('bust effect triggered')
   }
   if(event==='target'){
     if(!gotTarget)await shot('target')
     gotTarget=true
     await page.locator('[data-a=target]').first().click({timeout:3500})
     console.log('action selection')
   }
   if(gotBust&&gotTarget)break
   await page.waitForTimeout(100)
 }
 console.log('bust',gotBust,'target',gotTarget)
 assert.ok(gotBust)
 assert.deepEqual(errors,[])
} finally {console.log(errors);await b.close()}
