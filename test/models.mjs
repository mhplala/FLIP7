import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage()
 await page.goto('http://localhost:5173/')
 const data=await page.evaluate(async()=>await(await import('/test/model-review.js')).review())
 await writeFile('/private/tmp/f7-models.jpg',Buffer.from(data.split(',')[1],'base64'))
}finally{await b.close()}
