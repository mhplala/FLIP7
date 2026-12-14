import { chromium } from 'playwright-core'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:Number(process.argv[2])||1440,height:Number(process.argv[3])||900}})
p.on('pageerror',e=>console.log('ERROR',e))
p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,350))})
await p.goto(process.env.URL || 'http://localhost:5173/')
await p.waitForTimeout(2000)
console.log(await p.evaluate(()=>[document.querySelector('.conn')?.textContent,document.body.className,document.querySelector('canvas')?.width]))
const shot=async name=>p.screenshot({path:'/private/tmp/f7-'+name+(process.argv[2]||'')+'.jpg',quality:90})
await shot('home')
if(process.argv[4]==='play'){
await p.locator('[data-a=solo]').click({timeout:3200})
await p.waitForTimeout(3800)
await shot('play')
console.log((await p.locator('body').innerText()).slice(0,380))
}else if(process.argv[4]==='lobby'){
await p.locator('[data-a=create]').click()
await p.waitForTimeout(700)
await shot('lobby')
for(let i=0;i<7;i++)await p.locator('[data-a=bot]').first().click()
await p.locator('[data-a=start]').click()
await p.waitForTimeout(6300)
await shot('eight')
}
}finally{await browser.close()}
