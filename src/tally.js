import { breakdown } from '../scoring.mjs'
import { icon as I } from './icons.js'
import { sfx } from './fx.js'

const ranked = (players,delta=0) => [...players].sort((a,b)=>(b.score-b.pts*delta)-(a.score-a.pts*delta))
const share=(score,goal)=> Math.min(100,score*100/goal).toFixed(2)+'%'
export function scoreboard(game,me,avatar,esc,final=false) {
  const rows=ranked(game.players)
  const old=ranked(game.players,1)
  const place=(p,list)=>list.findIndex(v=>v.score===p.score)+1
  return '<div class="scores ledger"><div class="heading"><span>玩家</span><span>得分明细</span><span>本轮</span><span>总分</span></div>'+
    rows.map((p,i)=>{
      const detail=breakdown(p,game.lucky)
      const parts=detail.nums.length||detail.double?['<strong>'+detail.sum+'</strong>']:[]
      if(detail.double)parts.push('<i>×2</i>')
      for (const extra of detail.extras)parts.push('<i>+'+extra+'</i>')
      if(detail.bonus)parts.push('<i>'+I('clover')+'5</i>')
      if(detail.seven)parts.push('<i class="sevenAward">+15 七张</i>')
      const gain=p.pts,from=p.score-(final?gain:0)
      const rank=place(p,rows)
      const out=p.status==='bust'
      const calc=out?'<em>'+I('heart-crack')+'爆牌</em>':parts.join('')||'0'
      return '<div class="entry '+(p.id===me?'mine ':'')+(rank===1?'first ':'')+(out?'busted':'')+'" data-id="'+p.id+'" data-gain="'+gain+'" data-total="'+p.score+'" data-offset="'+(old.indexOf(p)-i)+'">'+
        '<div class="identity"><span class="rank">'+(rank===1&&p.score>0?I('crown'):rank)+'</span>'+avatar(p.face)+
        '<span class="identityText"><b>'+esc(p.name)+'</b>'+(p.id===me?'<small>你</small>':'')+(p.status==='ice'?I('snowflake'):'')+'</span></div>'+
        '<div class="math">'+calc+'</div>'+
        '<span class="earned">+'+gain+'</span><b class="bank">'+p.score+'</b>'+
        '<div class="race"><i style="width:'+share(from,game.goal)+'"></i><u style="left:'+share(from,game.goal)+';width:'+share(p.score-from,game.goal)+'"></u></div>'+
      '</div>'
    }).join('')+'</div>'
}
let played,skip
export function skipCount(){skip?.()}
export function countUp(game,root,settled){
  const key=game.code+'-'+game.seq
  if(played===key || matchMedia('(prefers-reduced-motion: reduce)').matches)return settled()
  played=key
  const rows=[...root.querySelectorAll('.entry')].map((node,i)=>({
    node, total:Number(node.dataset.total), gain:Number(node.dataset.gain),
    delta:Number(node.dataset.offset), bank:node.querySelector('.bank'),
    earned:node.querySelector('.earned'),bar:node.querySelector('.race u'),
    delay:240+i*75
  }))
  const now=performance.now()
  const finishAt=rows.at(-1).delay+1210
  const button=root.querySelector('[data-a=skip]')
  const reduced=rows.every(r=>r.gain===0)
  let lastTick=0,done=false,ring=false
  root.classList.add('counting')
  const finish=()=>{
    if(done)return
    done=true;skip=null
    root.classList.remove('counting')
    button.hidden=true
    for(const r of rows){
      r.node.style.transform=''
      r.node.style.opacity=''
      r.bar.style.transform=''
      r.bank.textContent=r.total
      r.earned.textContent='+'+r.gain
      r.node.classList.add('landed')
    }
    if(!reduced&&!game.winner)sfx('cash')
    if(root.isConnected)settled()
  }
  skip=finish
  button.hidden=false
  const clamp=x=>Math.max(0,Math.min(1,x))
  function frame(){
    if(done)return
    if(!root.isConnected){if(skip===finish)skip=null;return}
    const ms=performance.now()-now
    if(ms>=finishAt+560)return finish()
    let active=false
    for(const r of rows){
      const time=ms-r.delay
      const a=clamp(time/420),b=clamp((time-480)/695)
      const move=clamp((ms-finishAt)/475)
      r.node.style.opacity=clamp((time+135)/230)
      r.node.style.transform='translateY('+(r.delta*(1-move*move*(3-2*move))*100)+'%)'
      r.earned.textContent='+'+Math.round(r.gain*(1-(1-a)**2))
      const counted=1-(1-b)**3
      r.bank.textContent=r.total-r.gain+Math.round(r.gain*counted)
      r.bar.style.transform='scaleX('+counted+')'
      if(r.gain && time>0 && b<1)active=true
      if(b>0 && !r.node.classList.contains('banking')){
        r.node.classList.add('banking')
        if(r.gain)r.earned.animate([{transform:'translateX(0)',opacity:1},{transform:'translateX(85%) scale(.72)',opacity:0},{transform:'none',opacity:0,offset:.78},{opacity:1}],{duration:500})
      }
      if(b===1)r.node.classList.add('landed')
    }
    if(active && ms-lastTick>94){sfx('tick',Math.min(12,Math.floor(ms/124)));lastTick=ms}
    if(!ring&&ms>finishAt){sfx(reduced?'sad':'stay');ring=true}
    requestAnimationFrame(frame)
  }
  frame()
}
