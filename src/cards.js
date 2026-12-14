import '@fontsource/oswald/latin-700.css'
import '@fontsource/rye/latin-400.css'

export const fonts = Promise.all([document.fonts.load('700 30px Oswald'),document.fonts.load('30px Rye')])
const titles = 'ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN ELEVEN TWELVE'.split(' ')
const inks = ['#655c83','#1c8386','#d08b0a','#c53d36','#188ab5','#309569','#af367c','#cb2823','#378543','#db601f','#8e498b','#2469b4','#5d506a']
export const desc={ice:'冻结',three:'连翻三张',life:'第二次机会',x2:'数字翻倍'}
export const label = n => desc[n] || String(n)
export const value = n => ({ice:'❄',three:'Ⅲ',life:'♥',x2:'×2'})[n] ?? String(n)
export const color = n => inks[n] || ({ice:'#246991',three:'#922e25',life:'#14725d',x2:'#603677'})[n] || '#bd4323'
const cache = new Map()
export function art(n) {
  if(cache.has(n))return cache.get(n)
  const cv=document.createElement('canvas')
  cv.width=500;cv.height=720
  const c=cv.getContext('2d')
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  const back=n==='back', ink=color(n), dark='#352116', gold='#bb8437'
  const special=typeof n==='string'
  const face=back?'#841e13':special?({ice:'#a4e0f3',life:'#a1e2cd',three:'#ffcf56',x2:'#e0bcf2'})[n] || '#ffb353':'#fff1ce'
  const line=(x,y,X,Y,w,stroke)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=stroke;c.lineWidth=w;c.stroke()
  }
  const path=(pts,fill,stroke,w=1)=>{
    c.beginPath()
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    c.closePath()
    if(fill){ c.fillStyle=fill;c.fill() }
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  }
  const gem=(x,y,w,h,fill,stroke)=>path([x,y-h,x+w,y,x,y+h,x-w,y],fill,stroke,2)
  const border=(i,clr,w)=>{
    const x=500-i,y=720-i,d=34
    path([i,i+d,i+d,i,x-d,i,x,i+d,x,y-d,x-d,y,i+d,y,i,y-d],null,clr,w)
  }
  const radial=c.createRadialGradient(244,275,10,250,336,460)
  radial.addColorStop(0,back?'#b73924':special?face:'#fffced');radial.addColorStop(.72,face)
  radial.addColorStop(1,back?'#470f0a':special?'#d69141':'#e6c392')
  c.fillStyle=radial;c.fillRect(0,0,500,720)
  // The hairlines are printed into the texture, so they catch the moving foil light.
  c.save()
  c.globalAlpha=back?.24:.105
  for(let i=0;i<96;i++) {
    const a=i*Math.PI/48
    path([250,345,250+560*Math.cos(a),345+560*Math.sin(a),250+560*Math.cos(a+.023),345+560*Math.sin(a+.023)],back?'#340c09':gold)
  }
  c.restore()
  c.beginPath();c.roundRect(6,6,488,708,23);c.strokeStyle=back?'#ffcf7b':'#c19658';c.lineWidth=6;c.stroke()
  border(26,back?'#f9ba64':dark,5);border(33,back?'#cf8348':gold,4);border(43,back?'#ffcc7c':dark,2)
  for (const dir of [0,1]) {
    c.save();if(dir){c.translate(500,720);c.rotate(Math.PI)}
    for (const cx of [0,500]) {
      c.save();c.translate(cx,351)
      if(cx)c.scale(-1,1)
      for(let i=0;i<12;i++){
        const a=-1.47+i*.245
        const x=Math.cos(a)*82,y=Math.sin(a)*107
        const b=a+.245
        path([0,0,x,y,Math.cos(a+.1225)*91,Math.sin(a+.1225)*116,Math.cos(b)*82,Math.sin(b)*107],i%2===0?(back?'#d89c49':ink):(back?'#974124':'#e1aa52'),back?'#602317':dark,2)
      }
      c.restore()
    }
    for(const x of [125,375]){
      gem(x,34,18,10,gold,dark);gem(x,34,7,4,face)
    }
    gem(250,34,61,29,back?'#c28d3f':ink,back?'#facb77':dark);gem(250,34,43,19,gold);gem(250,34,23,13,face)
    if (!back){
      c.fillStyle=face;c.fillRect(17,24,84,118)
      c.fillStyle=ink;c.font='700 65px Oswald';c.fillText(value(n),62,65,80);gem(62,120,13,16,ink)
      gem(438,78,13,16,ink)
    }
    c.restore()
  }
  if (back) {
    for (let i=0;i<2;i++) {
      c.save();if(i){c.translate(500,720);c.rotate(Math.PI)}
      for(let j=0;j<17;j++){
        const a=(j-8)*.12
        const end=[250+206*Math.sin(a),335-247*Math.cos(a)]
        line(250,350,...end,3,'#e5aa50');gem(...end,5,9,'#e5aa50')
      }
      c.restore()
    }
    gem(250,360,157,196,'#5b1c12','#ffda89');gem(250,360,137,166,'#922d1a',gold)
    c.fillStyle='#ffe092';c.font='170px Rye';c.fillText('7',250,371)
  } else {
    // Oversized engraved number with a stepped offset shadow and a cream keyline.
    const text=value(n), variant=/[❄♥Ⅲ]/u.test(text)
    c.save();c.translate(250,319)
    c.font=variant ? 'bold 290px "Arial Unicode MS",serif':'700 382px Oswald'
    const met=c.measureText(text)
    c.scale(Math.min(1.6,307/(met.actualBoundingBoxLeft+met.actualBoundingBoxRight || met.width)),1)
    const mid=(met.actualBoundingBoxAscent-met.actualBoundingBoxDescent)/2
    for(const [stroke,width,y] of [[dark,34,13],[dark,34,0],['#efc571',26,0],['#fff8de',21,0],[dark,12,0]]){
      c.strokeStyle=stroke;c.lineWidth=width;c.strokeText(text,0,mid+y)
    }
    c.fillStyle=ink;c.fillText(text,0,mid)
    c.save();c.globalAlpha=.25;c.strokeStyle='#fff7ac';c.lineWidth=3;c.strokeText(text,0,mid);c.restore()
    c.restore()
    const title=titles[n] || ({ice:'FREEZE',life:'SECOND CHANCE',three:'FLIP THREE',x2:'DOUBLE'})[n] || 'BONUS'
    path([13,538,487,538,472,574,487,610,13,610,28,574],'#e8bf75',dark,4)
    path([37,534,463,534,449,603,51,603],'#fff2cf',dark,4)
    line(51,542,449,542,3,gold);line(63,595,437,595,3,gold)
    c.fillStyle=dark;c.font='43px Rye';c.letterSpacing='6px'
    c.fillText(title,253,572,355)
    c.letterSpacing='0px'
    for(const y of [96,642]) {
      for(const d of [-1,1]){
        line(250+d*23,y,250+d*127,y,3,gold)
        gem(250+d*119,y,13,6,ink)
        gem(250+d*50,y,8,5,gold)
      }
      gem(250,y,12,17,ink)
    }
  }
  let seed=301
  const data=c.getImageData(0,0,500,720)
  for(let i=0;i<data.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const d=(seed/4294967296-.54)*24
    for(let j=0;j<3;j++) data.data[i+j]+=d
  }
  c.putImageData(data,0,0)
  cache.set(n,cv)
  return cv
}
const thumbs=new Map()
export function thumb(card) {
  if(!thumbs.has(card)){
    const cv=document.createElement('canvas');cv.width=180;cv.height=260
    cv.getContext('2d').drawImage(art(card),0,0,180,260)
    thumbs.set(card,cv.toDataURL('image/webp',.91))
  }
  return thumbs.get(card)
}
