import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const base=process.env.URL||'http://localhost:5173/'
const sizes=[[1440,900],[1280,720],[1024,768],[820,1180],[844,390],[390,844],[360,800],[320,568],[1920,810]]
try{
 const page=await b.newPage()
 page.setDefaultTimeout(45000)
 let release
 const paused=new Promise(done=>{release=done})
 if(process.env.DELAY_MODELS){
   await page.route('**/*.glb',async route=>{await paused;await route.continue()})
 }
 await page.goto(base)
 await page.waitForSelector('.conn.on')
 const issues=[]
 async function check(what,selectors){
   for(const [width,height] of sizes){
     await page.setViewportSize({width,height})
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
     const found=await page.evaluate(selectors=>{
       const results=[],boxes=[]
       for(const s of selectors){
         for(const el of document.querySelectorAll(s)){
           if(getComputedStyle(el).visibility==='hidden')continue
           const {left,right,top,bottom,width,height}=el.getBoundingClientRect()
           if(width<=0||height<=0)continue
           const key=s+(el.id||'')
           if(left < -2 || right>innerWidth+2 || top < -2 || bottom>innerHeight+2)results.push('clipped: '+key)
           for(const b of boxes){
             const w=Math.min(b.right,right)-Math.max(b.left,left)
             const h=Math.min(b.bottom,bottom)-Math.max(b.top,top)
             if(w>2 && h>2)results.push([b.key,key,Math.round(w),Math.round(h)])
           }
           boxes.push({left,right,top,bottom,key})
         }
       }
       return results
     },selectors)
     if(found.length)issues.push({what,width,height,found})
   }
 }
 await page.waitForTimeout(1300)
 await check('title',['header .profile','nav','.brand','.choices','footer'])
 await page.setViewportSize({width:1280,height:720})
 await page.click('[data-a=create]')
 for(let i=0;i<7;i++)await page.locator('[data-a=bot]').first().click()
 await page.click('[data-a=start]')
 await page.waitForSelector('.seat')
 if(process.env.DELAY_MODELS){
   await page.waitForSelector('.opponents.standby')
   await check('before models',['.left','nav','.centerbar','.seat','.tableNote','.turn','.self','.moves','.handInfo','.emotes'])
   await page.setViewportSize({width:1024,height:640})
   await page.screenshot({path:'/private/tmp/f7-standby.jpg'})
   release()
 }
 await page.waitForSelector('.opponents:not(.standby) .seat')
 await page.waitForTimeout(5400)
 if(process.env.DELAY_MODELS)await page.screenshot({path:'/private/tmp/f7-seated.jpg'})
 await check('play',['.left','nav','.centerbar','.seat','.tableNote','.turn','.self','.moves','.handInfo','.emotes','.targetlist'])
 console.log('Checked title and full table on',sizes.length,'sizes')
 console.log(JSON.stringify(issues))
 assert.equal(issues.length,0)
}finally{await b.close()}
