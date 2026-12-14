import {numbers,points} from '../scoring.mjs'

// In-round totals are provisional. Only finished opponents can lock a score.
export const lockedScore=p=>p.score+(p.status==='in'||p.status==='bust'?0:p.pts)
export function tableLeader(players){
  const top=Math.max(...players.map(p=>p.score))
  const leaders=players.filter(p=>p.score===top)
  return top>0 && leaders.length===1?leaders[0]:null
}

export function decision(players,me,goal,lucky=null){
  const p=players.find(v=>v.id===me)
  if(!p||p.status!=='in'||!p.hand.length)return null
  const opponents=players.filter(v=>v!==p)
  const allDone=opponents.every(v=>v.status!=='in')
  const locked=opponents.filter(v=>v.status!=='in')
    .sort((a,b)=>lockedScore(b)-lockedScore(a))[0]
  const rival=locked?lockedScore(locked):0
  const bank=p.score+p.pts
  const wins=allDone && bank>=goal && bank>rival
  const tie=allDone && bank>=goal && bank===rival
  const crisis=rival>=goal && bank<rival
  const values=numbers(p)
  let minimum=null,clutch=false
  if(values.length===6){
    // A conservative guarantee over all distinct seventh numbers, including 0.
    // Other live hands also score immediately if the round ends on a seven.
    const options=Array.from({length:13},(_,i)=>i).filter(n=>!values.includes(n))
    minimum=p.score+Math.min(...options.map(n=>points({...p,hand:[...p.hand,n]},lucky)))
    clutch=minimum>=goal && minimum>Math.max(...opponents.map(v=>v.score+v.pts))
  }
  const name=locked?Array.from(locked.name).slice(0,5).join(''):''
  let title=''
  if(wins)title='收手即可夺冠'
  else if(tie)title='收手并列 · 进入加赛'
  else if(clutch)title=crisis?'凑七即可逆转夺冠':'凑七即可夺冠'
  else if(crisis)title='还差 '+(rival-bank+1)+' 分反超'
  else if(bank>=goal)title='收手达标 · 等待全桌结算'
  return {bank,rival,name,wins,tie,crisis,clutch,minimum,title}
}

// Called at the face-up frame only. Do not include a bonus if it was not scored.
export function highlight(players,p,previous,card,goal){
  const count=numbers(p).length
  if(count===7||p.status!=='in')return null
  const delta=p.pts-previous
  const bank=p.score+p.pts
  const prior=bank-delta
  const best=Math.max(...players.filter(v=>v!==p).map(lockedScore))
  if(card==='life')return {text:'第二次机会',delta:0,tier:1}
  if(delta<=0)return null
  let text='',tier=1
  if(prior<=best && bank>best && best>=goal){text='收手可反超';tier=3}
  else if(prior<goal && bank>=goal && bank>=best){text='收手可达标';tier=3}
  else if(card==='x2'){text='数字分翻倍';tier=2}
  else if(count===6 && typeof card==='number'){text='只差一张';tier=2}
  else if(delta>=10||card==='+8')text=typeof card==='number'?'好牌':'额外加分'
  if(!text)return null
  return {text,delta,tier,bank}
}
