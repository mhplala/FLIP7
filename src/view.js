import './view.css'
import { Lens } from './lens.js'
import { numbers, breakdown } from '../scoring.mjs'
import { tableLeader } from './stakes.js'

const $=s=>document.querySelector(s)
const short=name=>Array.from(name||'').slice(0,6).join('')
const label=(sel,str)=>{const e=$(sel);if(e)e.textContent=str}
const seat=id=>Array.from(document.querySelectorAll('.seat')).find(e=>e.dataset.player===id)

export function createView({stage,reduce,send,sfx,icon,toast,rehearsal}){
  const lens=stage.director=new Lens(stage,reduce)
  document.body.classList.add('cinema')
  const response=document.createElement('output')
  response.id='verdict'
  const gain=document.createElement('output')
  gain.id='gain'
  document.body.append(response,gain)
  let run=null
  function stopGain(){
    gain.getAnimations().forEach(a=>a.cancel())
    gain.replaceChildren()
  }
  function crown(){
    const leader=tableLeader(roster)
    if(!leader)return
    const badge=leader===self?$('.self'):seat(leader.id)?.querySelector('.nametag')
    if(badge&&!badge.querySelector('.lead'))badge.insertAdjacentHTML('afterbegin','<i class="lead" title="总分领先">'+icon('crown')+'</i>')
  }
  let game,me,self,roster,locked,follow,watching,guess,chain=0,roundKey='',lastKnock=-5000
  let clear,readyTimer
  const player=id=>roster?.find(p=>p.id===id)
  const caption=str=>label('.turn .decor>span',str)
  const note=str=>{
    clearTimeout(clear)
    response.textContent=str;response.classList.add('appear')
    clear=setTimeout(()=>response.classList.remove('appear'),1950)
  }
  function watch(id){
    const subject=player(id)
    if(!subject || !watching)return
    stage.bustAt=0
    stage.setCards([...subject.hand])
    const bar=$('.tableNote')
    if(!bar)return
    if(locked){
      const score=$('.watchScore')
      if(score)score.textContent=short(subject.name)+'  ·  '+(subject.status==='bust'?'爆牌':'本轮')+' '+subject.pts+' 分'
      return
    }
    bar.classList.add('viewing')
    bar.innerHTML='<button data-a="unpin">'+icon('eye')+'<strong></strong><span></span></button>'
    label('.viewing strong',short(subject.name)+' · '+subject.pts+' 分')
    label('.viewing span',follow?'返回跟随':'点头像切换')
    for(const btn of document.querySelectorAll('.seat'))btn.classList.toggle('tracked',btn.dataset.player===id)
  }
  function actions(){
    const row=$('.moves')
    if(!row)return
    const canPredict=watching && !game.pending && player(game.actor)?.hand.length>0
    row.classList.add('spectate')
    row.innerHTML=(canPredict?['hit','stay'].map((move,i)=>
      '<button data-a="guess" data-id="'+move+'" class="call" aria-pressed="'+(guess?.move===move)+'" '+(guess?'disabled':'')+'>'+
      icon(guess?.move===move?'check':i?'hand':'layers')+(i?'猜收手':'猜翻牌')+'</button>').join(''):'')+
      '<button class="rap" data-a="knock">'+icon('hand')+'敲桌</button>'
    cooldown()
  }
  function cooldown(){
    clearTimeout(readyTimer)
    const btn=$('.rap')
    if(!btn)return
    const left=4300-(performance.now()-lastKnock)
    btn.disabled=left>0 || !!game.pending
    if(left>0)readyTimer=setTimeout(cooldown,left+8)
  }
  return {
    update(state,id,shown,busy){
      game=state; me=id;locked=busy;roster=shown||game?.players
      self=player(me)
      const active=!!self && (locked||game.phase==='play')
      if(rehearsal && !active && $('.resultfoot')){
        $('.resultfoot').innerHTML='<button data-a="again" class="line">重看预演</button><button data-a="practice" class="gold bevel">进入可玩版</button>'
      }
      const key=active?game.code+'/'+game.round:''
      if(!locked||key!==roundKey){
        run=null
        lens.hunt(false)
        document.body.classList.remove('hunted')
      }
      if(key!==roundKey){
        stopGain()
        roundKey=key;guess=null;follow=null;chain=0
        response.classList.remove('appear')
        lens.reset()
      }
      watching=active && self.status!=='in'
      document.body.classList.toggle('watching',watching)
      if(!active)return
      if(follow && player(follow)?.status!=='in')follow=null
      const actor=player(game.actor)
      lens.state(roster,me,locked?null:actor,follow,game.seq)
      crown()
      if(rehearsal)label('.round small','镜头预演')
      if(rehearsal && !locked && actor===self)document.querySelectorAll('.moves button').forEach(b=>b.disabled=true)
      if(!locked && actor && actor!==self){
        if(watching)watch(follow||actor.id)
        if(!game.pending)actions()
      }
      if(watching && (locked||game.pending) && $('.moves')){
        $('.moves').innerHTML='<div class="watchScore"></div>'
        if(locked && lens.id)watch(follow||lens.id)
        if(!locked)label('.watchScore','等待选择目标')
      }
      const sound=$('[data-a=sound]')
      sound?.insertAdjacentHTML('beforebegin','<button class="circle lens" data-a="lens" aria-label="自动运镜" title="自动运镜" aria-pressed="'+lens.auto+'">'+icon('eye')+'</button>')
    },
    click(a,id){
      if(rehearsal && a==='again')location.reload()
      else if(rehearsal && a==='practice')location.assign('./')
      else if(a==='lens'){
        lens.toggle()
        $('.lens').setAttribute('aria-pressed',String(lens.auto))
        toast(lens.auto?'自动运镜已开启':'自由视角 · 拖动桌面转头')
      }else if(a==='knock'){
        if(!locked && !game.pending && game.actor!==me && performance.now()-lastKnock>=4300){
          lastKnock=performance.now()
          cooldown()
          send('knock',{seq:game.seq})
        }
      }else if(a==='guess'){
        if(!watching||locked||guess)return true
        guess={seq:game.seq,id:game.actor,move:id}
        sfx('tick',1);actions()
      }else if(a==='unpin'||(a==='peek' && watching && id!==me && !locked)){
        if(a==='unpin' && !follow){toast('点选仍在场的牌友，跟着看他的牌');return true}
        if(a==='peek' && player(id)?.status!=='in')return false
        follow=a==='unpin'||follow===id?null:id
        lens.focus(follow)
        watch(follow||game.actor)
        sfx('tick',3)
      }else return false
      return true
    },
    knock(id,actor,seq){
      if(!game||game.seq!==seq||game.actor!==actor||locked||!player(id))return
      lens.tap(id,actor)
      sfx('knock')
      const node=id===me?$('.self'):seat(id)?.querySelector('.nameplate')
      if(node && !reduce.matches)node.animate([{translate:'0 0'},{translate:'0 4px'},{translate:'0 0'},{translate:'0 4px'},{translate:'0 0'}],{duration:330})
      note((id===me?'你':short(player(id).name))+' 敲了两下桌子')
    },
    resolveGuess(prev,events){
      if(!guess||!events.length)return
      const first=events[0]
      if(prev?.seq===guess.seq && first.seq===guess.seq+1 && first.id===guess.id &&
          ['draw','save','bust','stay'].includes(first.kind)){
        const right=(first.kind==='stay')===(guess.move==='stay')
        chain=right?chain+1:0
        note((right?(chain>1?'连中 '+chain+' 次':'猜中了'):'猜错了')+'  ·  '+short(player(first.id)?.name)+(first.kind==='stay'?' 收手了':' 选了翻牌'))
        if(right)sfx('tick',6)
      }
      guess=null
    },
    reward({text,delta,tier}){
      stopGain()
      const value=document.createElement('b')
      value.textContent=delta?'+'+delta:'✦'
      gain.append(value,text)
      gain.dataset.tier=tier
      sfx('treasure',tier)
      const frames=reduce.matches?[{opacity:1},{opacity:1}]:[
        {opacity:0,scale:.78,translate:'0 10px'},
        {opacity:1,scale:1.09,translate:'0 0',offset:.18},
        {opacity:1,scale:1,translate:'0 0',offset:.32},
        {opacity:1,scale:1,translate:'0 -2px',offset:.76},
        {opacity:0,scale:.98,translate:'0 -16px'}]
      const fx=gain.animate(frames,{duration:840+130*tier,easing:'ease-out'})
      fx.onfinish=()=>gain.replaceChildren()
    },
    cue(kind,id,from,shown){
      const p=shown?.find(v=>v.id===id)
      if(!p||kind==='finish')return
      stopGain()
      const name=id===me?'你':short(p.name)
      if(kind==='three'){
        run={id,leader:tableLeader(shown)?.id===id,index:0}
        lens.hunt(run.leader)
        document.body.classList.toggle('hunted',run.leader)
        lens.action(id,'three')
        if(id!==me)stage.react(id,2)
        caption((from===me?'你':short(player(from)?.name))+' 让'+(run.leader?'榜首':'')+' '+name+' 连翻三张')
      }else if(['draw','save','bust'].includes(kind)){
        // Choose the framing from the previously visible hand only.
        const six=numbers(p).length===6
        lens.action(id,six?'six':'draw')
        if(run?.id===id && run.index<3){
          caption((run.leader?'榜首 ':'')+name+' · 连翻 '+(++run.index)+'/3')
        }else caption(six?name+' 还差一张凑七':name+' 正在翻牌')
      }
      if(watching && !follow)watch(id)
    },
    revealed(e,shown){
      if(!shown||e.kind==='finish')return
      crown()
      if(e.kind==='bust'||e.kind==='seven'){
        lens.react(e.id,e.kind)
        const p=player(e.id)
        const lost=breakdown(p,game.lucky).raw
        const subject=(tableLeader(shown)===p?'榜首 ':'')+(e.id===me?'你':short(p.name))
        caption(subject+(e.kind==='bust'?' 爆牌'+(lost?' · 本轮失去 '+lost+' 分':''):' 凑齐七张'))
      }
      if(watching && (follow||lens.id)===e.id)watch(e.id)
    }
  }
}

