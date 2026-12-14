import { Stage } from './scene.js'
import { createView } from './view.js'
import { decision, highlight } from './stakes.js'
import { label, value, thumb, color } from './cards.js'
import { icon as I } from './icons.js'
import { unlock, toggle, sfx, burst, soundOn, volume, volumeSet, pressure, intake, endingSound } from './fx.js'
import { showFinale } from './finale.js'
import { numbers, points, duration } from '../scoring.mjs'
import { scoreboard, countUp, skipCount } from './tally.js'
import QRCode from 'qrcode'

const $=s=>document.querySelector(s)
const app=$('#app'), shade=$('#shade'), stage=new Stage($('#webgl'))
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const names=['赤尾','黑桃','白露','老麦','灰爵','阿墨','夜巡','露比']
const statuses={bust:'爆牌',ice:'冻结',seven:'凑齐七张',stay:'收手',in:'在场'}
const icons=['🍻','😏','😱','🔥','👏','😩','🤭','😮‍💨']
const quips=['干杯！','我就知道','不会吧！','再翻一张！','好牌！','又爆了…','差点笑出声','好险…']
let shown=null,reviewed=false
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const base=new URL(import.meta.env.BASE_URL,location.origin)
const seatKey=base.pathname==='/flip7club/'?'seven.club.seat':'seven.seat'
const playUrl=new URL('play',base)
playUrl.protocol=location.protocol==='https:'?'wss:':'ws:'
const fresh=new URL(location.href).searchParams.get('room')?.replace(/\D/g,'').slice(0,6)
const sharedTable=new URL(location.href).searchParams.get('table')?.match(/^[a-z0-9]{16}$/)?.[0]
let profile=JSON.parse(localStorage.getItem('seven.player')||'null')||{name:'玩家'+Math.floor(1000+Math.random()*9000),face:0}
let session=JSON.parse(sessionStorage.getItem(seatKey)||'null')
let game,me,ws,online=false,retry=0,modal='',lan='',timer,anim=[],locked=false,log=[],busy=false,joining=''
let skew=0,chosen=profile.face
// Only the local preview contains a rehearsed deal.
const rehearsal=import.meta.env.MODE==='cinema' && new URL(location.href).searchParams.has('demo')
const director=createView({stage,reduce,send,toast,sfx,icon:I,rehearsal})
if(sharedTable ? sharedTable!==session?.table : fresh && fresh!==session?.code)session=null
if(location.hostname==='localhost'||location.hostname==='127.0.0.1')fetch(new URL('lan',base)).then(r=>r.text()).then(a=>{if(/^\d+\.\d+\.\d+\.\d+$/.test(a))lan=a}).catch(()=>{})
const lobbyUrl=()=>{
  const url=new URL(base)
  if(session?.table)url.searchParams.set('table',session.table)
  else url.searchParams.set('room',game.code)
  return url
}
const invite=()=>{
  const url=lobbyUrl()
  if(lan) url.hostname=lan
  return url.href
}
function toast(text){
  const el=$('#message')
  el.textContent=text;el.classList.add('show')
  clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),2450)
}
function send(type,extra={}){
  if(rehearsal){
    if(type==='knock')director.knock(me,game.actor,game.seq)
    else if(type==='react')reaction(me,extra.icon)
    else if(type==='leave')location.assign(base)
    return
  }
  if(ws?.readyState!==1){toast('正在重新连接，请稍候');return}
  ws.send(JSON.stringify({type,...extra}))
}
function connect(){
  ws=new WebSocket(playUrl)
  ws.onopen=()=>{
    retry=0;online=true
    if(session)send('resume',session)
    else if(joining){send(joining,profile);joining=''}
    render()
  }
  ws.onmessage=e=>{
    const m=JSON.parse(e.data)
    switch(m.type){
      case 'seat':
        session={id:m.id,code:m.code,secret:m.secret,table:m.table};me=m.id
        sessionStorage.setItem(seatKey,JSON.stringify(session));closeModal()
        break
      case 'expired':case 'left':
        const reopen=m.type==='expired' && session?.table
        reset()
        if(reopen)openModal('table',reopen)
        else if(m.type==='expired')toast('房间已关闭')
        break
      case 'state':sync(m.state,m.now);break
      case 'error':busy=false;toast(m.message);break
      case 'react':reaction(m.id,m.icon);break
      case 'knock':director.knock(m.id,m.actor,m.seq);break
    }
  }
  ws.onclose=e=>{
    online=false;busy=false
    if(e.code===4001){reset();toast('牌局已在另一个页面打开')}
    render()
    setTimeout(connect,Math.min(4200,500*1.6**retry++))
  }
}
function clearAnim(){anim.forEach(clearTimeout);anim=[]}
function reset(){
  clearAnim();session=game=me=shown=null;
  $('#reactions').replaceChildren();$('#impact').replaceChildren();log=[];busy=locked=false
  closeModal();sessionStorage.removeItem(seatKey);history.replaceState(null,'',base)
  render()
}
function sync(next,now){
  skew=now-Date.now();busy=false
  const prev=game
  game=next
  // Only share the room code or table link, never the per-tab seat credential.
  if(!rehearsal && (!prev || prev.phase!==game.phase)){
    history.replaceState(null,'',game.phase==='lobby'?lobbyUrl():base)
  }
  if(!prev || next.round!==prev.round) {
    log=[]
    $('#reactions').replaceChildren();$('#impact').replaceChildren()
  }
  if(prev && prev.seq===next.seq && next.phase===prev.phase){
    if(!locked)render()
    return
  }
  clearAnim()
  const events=next.events.filter(ev=>ev.seq>(prev?.seq||0))
  director.resolveGuess(prev,events)
  const time=Math.max(0,next.readyAt-now)
  locked=!!(time && events.length && next.phase!=='lobby')
  // Do not tip the card or new score until the mesh actually turns over.
  const opening=events.some(e=>e.kind==='begin')
  shown=locked ? next.players.map(p=>{
    const before=prev?.players.find(b=>b.id===p.id)
    return opening||!before ? {...p,score:p.score-(next.phase==='play'?0:p.pts),hand:[],pts:0,status:'in'} : {...before}
  }) : null
  render()
  if(!locked)return
  const later=(fn,ms)=>anim.push(setTimeout(fn,ms))
  const total=events.reduce((a,e)=>a+duration(e),0)
  let at=time-total
  for(const e of events){
    const p=game.players.find(p=>p.id===e.id)
    const delay=e.hold||0
    if(!p){at+=duration(e);continue}
    const name=e.id===me?'你':p.name
    const turnOver=(animate=true)=>{
      const player=shown?.find(x=>x.id===e.id)
      if(!player || !e.hand)return
      const previous=player.pts
      player.hand=e.hand;player.status=e.status;player.pts=points(player,game.lucky)
      climate()
      const target=$('[data-player="'+p.id+'"]')
      if(target?.classList.contains('seat')){
        target.querySelector('.nameplate').innerHTML=plate(player)
        target.querySelector('.minis').innerHTML=player.hand.map(pip).join('')
        target.classList.toggle('out',player.status!=='in')
        target.dataset.status=player.status
      }else if(p.id===me){
        $('.handInfo').innerHTML=myScore(player)
        stage.setCards([...player.hand])
        if(player.status==='bust')stage.bustAt=performance.now()+145
      }
      if(animate && !opening && e.kind==='draw' && e.id===me){
        const bonus=highlight(shown,player,previous,e.card,game.goal)
        if(bonus)director.reward(bonus)
      }
      if(animate && !reduce.matches && previous!==player.pts){
        const delta=player.pts-previous
        const el=p.id===me?$('.handInfo') : target?.querySelector('.roundPts')
        el?.animate([{scale:'1'},{scale:'1.18',color:delta<0?'#ffa37a':'#fff5bd'},{scale:'1'}],{duration:430})
      }
    }
    const reveal=['draw','save','bust'].includes(e.kind)?delay+(e.kind==='draw'?465:510):0
    if(at+reveal < -100){turnOver(false);at+=duration(e);continue}
    later(()=>{
      const kind=e.kind
      if(!opening)director.cue(kind,e.id,e.from,shown)
      if(['draw','bust','save'].includes(kind)){
        stage.fly(e.card,kind,e.id,delay)
        intake(delay);sfx('draw')
        if(delay)later(()=>sfx('draw'),delay+95)
        if(kind==='bust')later(()=>burst(kind,e.card,'爆 牌',name+' 抽到重复的 '+e.card+'，本轮归零'),delay+645)
        if(kind==='save')later(()=>burst(kind,e.card,'化险为夷',name+' 消耗了第二次机会'),delay+440)
      }else if(kind==='seven')burst('seven',null,'FLIP 7',name+' 凑齐了七张数字牌  +15')
      else if(kind==='ice')burst('ice',null,'冻 结',name+' 锁定本轮得分')
      else if(kind!=='finish')sfx(kind)
    },Math.max(0,at))
    later(()=>{
      const kind=e.kind
      turnOver()
      director.revealed(e,shown)
      if(kind==='bust'){
        stage.react(p.id,5)
        if(p.bot)reaction(p.id,5,['怎么又是 '+e.card+'…','就差一点…','全没了…'][p.face%3])
        else if(p.id===me){
          const rival=game.players.find(x=>x.bot && x.status==='in')
          if(rival)later(()=>reaction(rival.id,6,'我可不敢了'),470)
        }
      }else if(kind==='save'||kind==='ice'||kind==='seven'){
        const mood={save:7,ice:2,seven:4}[kind]
        stage.react(p.id,mood)
        if(p.bot)reaction(p.id,mood,{save:'好险…',ice:'这就冻住了？',seven:'七张！'}[kind])
      }else if(kind==='draw' && e.hand?.filter(c=>typeof c==='number').length===6){
        const rival=game.players.find(x=>x.bot&&x.id!==p.id)
        if(rival)reaction(rival.id,2,'还差一张！')
      }else if(kind==='stay')stage.react(p.id,1)
      const source=e.from===me?'你':game.players.find(v=>v.id===e.from)?.name
      const info={draw:'翻出 '+label(e.card),bust:'撞号 '+e.card+'，爆牌',save:'抵消了重复数字 '+e.card,stay:'选择收手',three:'被'+source+'指定连翻三张',ice:'被'+source+'冻结',life:'获得第二次机会',seven:'凑齐七张'}
      if(info[kind]){
        log.unshift(name+' '+info[kind])
        if($('#event'))$('#event').textContent=log[0]
      }
    },Math.max(0,at+reveal))
    at+=duration(e)
  }
  later(()=>{locked=false;shown=null;render();if(game.phase==='play' && game.actor===me)sfx('ok')},time+18)
}
function avatar(n){
  return '<span class="portrait"><i style="--col:'+n%4+';--row:'+Math.floor(n/4)+'"></i></span>'
}
const button=(a,txt,icon,cls='',props='')=>'<button data-a="'+a+'" class="'+cls+'" '+props+'>'+I(icon)+'<span>'+txt+'</span></button>'
const ico=(a,icon,title,cls='')=>'<button data-a="'+a+'" class="circle '+cls+'" aria-label="'+title+'" title="'+title+'">'+I(icon)+'</button>'
const decor=text=>'<div class="decor"><i></i><span>'+text+'</span><i></i></div>'
const top=left=>'<header>'+left+'<nav>'+button('rules','玩法说明','book-open','guide')+ico('sound',soundOn()?'volume-2':'volume-x','音乐与音效')+ico('full',document.fullscreenElement?'shrink':'fullscreen','全屏','full')+'</nav></header>'
function home(){
  return top('<button class="profile" data-a="profile">'+avatar(profile.face)+'<strong>'+esc(profile.name)+'</strong>'+I('pencil')+'</button>')+
  '<main class="menu"><div class="brand"><img class="logo" src="'+base.pathname+'art/logo.webp" alt="FLIP 7">'+decor('七翻酒馆')+'</div>'+
  '<div class="choices"><div class="pair">'+button('create','创建房间','plus','bevel gold')+button('join','加入房间','door-open','bevel red')+'</div>'+
  '<div class="solo">'+decor(button('solo','单人试玩','dices'))+'</div></div></main>'+
  '<footer><span class="conn '+(online?'on':'')+'"><b></b>'+(online?'已连接':'连接中…')+'</span><span>'+I('users')+'3–8 人联机</span></footer>'
}
function lobby(){
  const host=game.host===me
  return top(button('leave','离开房间','arrow-left','guide'))+
  '<main class="lobby"><img class="sign" src="'+base.pathname+'art/logo.webp" alt="FLIP 7"><section class="panel">'+
  '<div class="roomhead"><div><small>房间号</small><button data-a="copy" class="code">'+game.code+I('copy')+'</button></div>'+
  button('invite','邀请好友','qr-code','line')+'</div>'+
  '<div class="roster">'+Array.from({length:8},(_,i)=>{
    const p=game.players[i]
    if(!p)return '<button class="empty" data-a="'+(host?'bot':'invite')+'">'+I('plus')+'<small>'+(host?'添加电脑':'邀请好友')+'</small></button>'
    return '<div class="guest" data-player="'+p.id+'">'+avatar(p.face)+'<strong>'+esc(p.name)+'</strong><small>'+(p.online?(game.host===p.id?I('crown')+'房主':p.bot?'电脑':'已入座'):'离线')+(p.id===me?' · 你':'')+'</small>'+(host&&p.bot?'<button class="delete" data-a="remove" data-id="'+p.id+'" aria-label="移除电脑">'+I('x')+'</button>':'')+'</div>'
  }).join('')+'</div><div class="config"><div>目标分'+[200,100,60].map(g=>'<button class="'+(game.goal===g?'active':'')+'" data-a="goal" data-id="'+g+'" '+(!host?'disabled':'')+'>'+(g===200?'200 标准':g+' 快局')+'</button>').join('')+'</div>'+
  '<div class="pace">'+I('timer')+'每手'+[30,15].map(s=>'<button class="'+((game.turnSeconds??30)===s?'active':'')+'" data-a="pace" data-id="'+s+'" '+(!host?'disabled':'')+'>'+s+' 秒</button>').join('')+'</div>'+
  '<button class="rule '+(game.variant?'active':'')+'" data-a="variant" '+(!host?'disabled':'')+'>'+I('clover')+'幸运 +5<i></i></button></div>'+
  '<div class="lobbyfoot"><span>'+I('users')+game.players.length+' / 8 <small>至少 3 人</small></span>'+
  (host?button('start','开始游戏','play','bevel gold',game.players.length<3?'disabled':''):'<em>等待房主开局…</em>')+'</div></section></main>'
}
function pip(n){
  return '<span class="pip" style="--ink:'+color(n)+'" title="'+label(n)+'"><span>'+value(n)+'</span></span>'
}
function summary(){
  const end=game.phase==='end'
  const line='第 '+game.round+' 轮结算'
  return '<div class="results"><div class="panel scorecard">'+decor(line)+
    '<div class="goalnote">'+I('trophy')+' 目标 '+game.goal+' 分</div>'+scoreRows(true)+'<div class="resultfoot">'+
    (game.host===me?(end&&!game.solo?button('lobby','返回房间','','line'):'')+button(end?'start':'next',end?'再玩一局':'下一轮',end?'rotate-ccw':'chevron-right','gold bevel'):'等待房主继续…')+
    '</div><button hidden data-a="skip">跳过动画</button></div></div>'
}
function settled(){
  const title=$('.scorecard .decor>span')
  const winner=game.players.find(p=>p.id===game.winner)
  if(game.phase==='end'){
    title.innerHTML=I('trophy')+esc(winner?.name||'已离席')+' 夺冠'
    if(!reviewed && winner){
      closeModal()
      const pose=winner.id===me?'win':'loss'
      endingSound(pose)
      showFinale($('.results'),game,me,stage,pose)
    }
  }else if(game.players.some(p=>p.score>=game.goal)){
    title.textContent='并列第一 · 继续加赛'
    $('.goalnote').textContent='最高同分 '+Math.max(...game.players.map(p=>p.score))+' 分'
    sfx('ok')
  }
}
const scoreRows=(final=false)=>scoreboard(shown?{...game,players:shown}:game,me,avatar,esc,final)
function plate(p){
  const known=p.status==='in'
  const status=!p.online?'托管':known?'本轮':statuses[p.status]
  return '<span class="nametag"><span>'+esc(p.name)+'</span>'+(p.bot?I('bot'):'')+'</span>'+
    '<span class="pairScore"><span class="roundPts"><small>'+status+'</small><b>'+p.pts+'</b></span>'+
    '<i></i><span class="sumPts"><small>总分</small><b>'+p.score+'</b></span></span>'
}
function myScore(p){
  const count=numbers(p).length
  return '<span class="compactTotal">总分 <b>'+p.score+'</b></span><span class="myRound">'+(p.status==='in'?'本轮':statuses[p.status])+' <b>'+p.pts+'</b> 分</span>'+
    '<div class="pips">'+Array.from({length:7},(_,i)=>'<i class="'+(i<count?'lit':'')+'"></i>').join('')+'</div>'
}
function climate(){
  const live=game?.phase==='play'||locked
  const players=shown||game?.players||[]
  const level=live?Math.max(0,...players.filter(p=>p.status==='in').map(p=>numbers(p).length)):0
  const self=players.find(p=>p.id===me)
  const local=self?.status==='in'?numbers(self).length:0
  const danger=!locked&&game?.phase==='play'&&local>=4&&game.actor===me&&!game.pending
  const factor=self?.hand.includes('life')?1:0
  const value=Math.max(0,level-(local===level?factor:0))
  stage.heat=reduce.matches?0:value
  pressure(value)
  document.body.dataset.heat=String(value)
  document.body.dataset.risk=danger?String(local):'0'
}
function play(){
  const visible=shown||game.players
  const self=visible.find(p=>p.id===me)
  const mine=visible.indexOf(self)
  const rest=visible.slice(mine+1).concat(visible.slice(0,mine))
  stage.placePeople(rest.map(p=>p.face))
  const actor=visible.find(p=>p.id===game.actor)
  const myTurn=game.actor===me && !locked && game.phase==='play'
  const pending=game.pending
  const legal=p=>myTurn && pending && game.targets.includes(p.id)
  const action=p=>legal(p)?'target':'peek'
  const count=self.hand.filter(n=>typeof n==='number').length
  const tense=count>=4 && myTurn && !pending
  const hot=tense && !self.hand.includes('life')
  const outlook=myTurn&&!pending?decision(visible,me,game.goal,game.lucky):null
  const stakes=outlook&&(tense||outlook.title||outlook.bank>=game.goal-25)
  const labelTurn=locked?'发牌中…':myTurn?(outlook?.title||(pending?label(pending)+' · 选人':tense?(count===6?'再凑 1 张 · 奖励 15 分':'已翻 '+count+' 张 · 还要继续吗？'):'轮到你了')):actor?esc(actor.name)+(pending?' 正在选择目标':' 正在考虑…'):'正在结算'
  const detail=stakes?'收手后 <b>'+outlook.bank+'</b>'+
    (outlook.name?'<span>'+esc(outlook.name)+' 已锁 <b>'+outlook.rival+'</b></span>':'')+
    (outlook.minimum!==null?'<span>凑七 ≥ <b>'+outlook.minimum+'</b></span>':''):esc(log[0]||'本轮记录')
  const opp=rest.map((p,i)=>'<button id="seat'+i+'" data-player="'+p.id+'" data-id="'+p.id+'" data-a="'+action(p)+'" data-status="'+p.status+'" class="seat '+(p.status!=='in'?'out ':'')+(legal(p)?'selectable ':'')+(!locked && actor===p?'current ':'')+'">'+avatar(p.face)+
    '<div class="nameplate">'+plate(p)+'</div><div class="minis">'+p.hand.map(pip).join('')+'</div></button>').join('')
  return top('<div class="left">'+ico('leave','log-out','离开牌桌')+'<div class="round">第 <b>'+game.round+'</b> 轮<small>'+(game.solo?'单人试玩':'房间 '+game.code)+'</small></div></div>')+
    '<div class="centerbar">'+button('scores',game.goal+' 分','trophy','scorebtn')+(game.variant?'<span title="持有幸运数字并安全收手，额外加 5 分">'+I('clover')+'幸运 '+game.lucky+' <b>+5</b></span>':'')+'</div>'+
    '<div class="opponents standby n'+rest.length+'">'+opp+'</div>'+
    '<div class="tableNote '+(stakes?'stakes':'')+'"><button id="event" data-a="log">'+detail+'</button><span class="deckLabel">'+game.left+' 张</span></div>'+
    '<div class="turn '+(myTurn?'active':'')+'">'+decor(labelTurn)+(!locked && game.deadline>0?'<span id="countdown"></span>':'')+'</div>'+
    '<div class="bottombar"><button class="self '+(legal(self)?'selectable':'')+'" data-player="'+me+'" data-a="'+action(self)+'" data-id="'+me+'">'+avatar(self.face)+
    '<div>'+esc(self.name)+'<small>总分 '+self.score+'</small></div></button>'+
    '<div class="handInfo">'+myScore(self)+'</div>'+
    (myTurn&&pending?'<div class="targetlist"><span>点选发光的牌友</span>'+(legal(self)?button('target','选自己','user-round','bevel gold','data-id="'+me+'"'):'')+'</div>':
    '<div class="moves">'+button('stay',outlook?.wins?'收手夺冠':'收手','hand','bevel '+(outlook?.wins?'gold':'dark'),myTurn&&self.hand.length?'':'disabled')+button('hit',outlook?.clutch?'冲七':'翻牌',hot?'heart-pulse':'layers','bevel '+(hot?'red pulse':'gold'),myTurn?'':'disabled')+'</div>')+
    ico('react','smile','发送表情','emotes')+'</div>'+
    (!locked && game.phase!=='play'?summary():'')
}
function render(){
  const mode=!game?'home':game.phase==='lobby'?'lobby':'play'
  if(game?.phase!=='end'){reviewed=false;endingSound('')}
  document.body.dataset.mode=mode
  document.body.classList.toggle("dealing",locked)
  document.body.classList.toggle('choosing',!!(game?.pending && game.actor===me && !locked))
  stage.show(mode)
  climate()
  if(mode==='play' && locked && game.events.findLast(e=>e.kind==='begin')?.seq>stage.roundStart)stage.setCards([])
  stage.roundStart=game?.seq||0
  if(mode==='play' && !locked){
    const hand=[...game.players.find(p=>p.id===me).hand]
    if(game.phase==='play' && game.pending && game.actor===me)hand.push(game.pending)
    if(game.players.find(p=>p.id===me).status==='bust')stage.bustAt ||= 1
    else stage.bustAt=0
    stage.setCards(hand)
  }
  app.innerHTML=(mode==='home'?home():mode==='lobby'?lobby():play())+
    (!online&&game?'<div class="lost">连接中断，正在重连…</div>':'')
  director.update(game,me,shown,locked)
  tick()
  const card=$('.scorecard')
  if(card){
    if(['peek','scores','react','log'].includes(modal))closeModal()
    countUp(game,card,settled)
  }
}
function tick(){
  const c=$('#countdown')
  if(c)c.textContent=Math.max(0,Math.ceil((game.deadline-Date.now()-skew)/1000))+'s'
}
setInterval(tick,250)
function reaction(id,i,text=quips[i]){
  const target=$('[data-player="'+id+'"]')
  if(!target||$('.results'))return
  stage.react(id,i)
  const b=target.getBoundingClientRect(),d=document.createElement('div')
  const prev=document.getElementById('react-'+id)
  prev?.remove()
  d.id='react-'+id;d.className='bubble'
  const centre=b.left+b.width/2
  const wide=innerWidth>innerHeight
  const x=wide&&id!==me?centre+(centre<innerWidth*.65?1:-1)*Math.min(b.width*.72,innerWidth*.089):centre
  d.innerHTML='<strong>'+icons[i]+'</strong><span>'+esc(text)+'</span>'
  d.style.left=Math.max(80,Math.min(innerWidth-80,x))+'px'
  d.style.top=(id===me?b.top-35:Math.max(66,b.top-innerHeight*(wide?.112:.024)))+'px'
  $('#reactions').appendChild(d)
  setTimeout(()=>d.remove(),2250)
}
function closeModal(){modal='';shade.innerHTML='';shade.className=''}
function openModal(a,id){
  let title,body,wide=false
  switch(a){
    case 'sound':
      title='音乐与音效'
      body='<div class="mixer">'+[['music','背景音乐','music'],['fx','游戏音效','volume-2']].map(([k,title,icon])=>
        '<label>'+I(icon)+title+'<output>'+volume(k)+'%</output><input type="range" min="0" max="100" data-volume="'+k+'" value="'+volume(k)+'"></label>').join('')+
        button('mute',soundOn()?'全部静音':'开启声音',soundOn()?'volume-x':'volume-2','line')+'</div>'
      break
    case 'profile':
      title='你的座位';chosen=profile.face
      body='<div class="viewer"></div><div class="faces">'+names.map((n,i)=>'<button aria-label="'+n+'" data-a="pick" data-id="'+i+'" class="'+(chosen===i?'picked':'')+'">'+avatar(i)+'</button>').join('')+'</div>'+
        '<label>昵称<input id="nickname" maxlength="12" autocomplete="off" value="'+esc(profile.name)+'" placeholder="输入昵称"></label>'+button('save','确认','check','bevel gold')
      break
    case 'table':case 'join':
      title=a==='table'?'好友牌桌':'加入房间'
      body=(a==='table'?'<p>第一位入座的玩家是房主。下次约局，仍可使用同一条链接。</p>':
        '<label>房间号<input id="number" autocomplete="off" inputmode="numeric" placeholder="6 位数字" maxlength="6" value="'+(id||'')+'"></label>')+
        '<label>昵称<input id="nickname" maxlength="12" autocomplete="off" value="'+esc(profile.name)+'"></label>'+
        button('enter','入座','door-open','bevel gold',a==='table'?'data-id="'+esc(id)+'"':'')
      break
    case 'rules':
      title='玩法说明';wide=true
      body='<div class="rules"><p>3–8 人轮流行动。每人先拿一张牌，轮到你时可以<b>翻牌</b>，手上有牌才能<b>收手</b>保分。标准局目标 <b>200 分</b>。</p>'+
        '<div class="rulecards">'+[7,7,'life','ice','three','x2','+6'].map(c=>'<img src="'+thumb(c)+'" alt="'+label(c)+'">').join('')+'</div>'+
        '<p><b>撞号就爆牌</b>　翻出已有的数字，本轮得 0 分。数字从 0 到 12，除了 0 只有一张，数字几就有几张。</p>'+
        '<p><b>凑齐 7 个不同数字</b>　额外加 15 分，立即结束本轮，全桌一起结算。所有人都收手或出局也会结算。</p>'+
        '<p><b>第二次机会</b>　抵消一次撞号，第二张须转赠。<br><b>冻结</b>　指定一人立即收手，可选自己。<br><b>连翻三张</b>　指定一人连续拿三张，爆牌或凑七立即停止。第二次机会可当场使用，暂存的冻结和连翻在安全翻完后再处理。</p>'+
        '<p><b>算分</b>　先合计数字，×2 只翻倍数字总和，再加奖励牌和凑七奖励。仅自选房规开启幸运数字时，持有当轮幸运数字且没爆牌再加 5 分。</p>'+
        '<p>上一轮剩牌继续使用，抽光才重洗弃牌。轮末有人达到目标分时总分最高者赢，并列第一就加赛。联机默认每手 30 秒，房主可选 15 秒。超时自动收手，空手自动翻牌。</p>'+
        '<p>等待时可敲桌。爆牌、收手或冻结后可点名牌跟看手牌，猜行动者会翻牌还是收手。猜测只对自己可见，不影响得分。拖动桌面可以转头，右上角眼睛开关自动运镜。</p></div>'
      break
    case 'invite':
      title='邀请好友'
      body='<div class="invite"><canvas id="qr"></canvas><strong>'+game.code+'</strong><p>扫码入座，或分享下方链接</p><input readonly id="url" value="'+esc(invite())+'">'+(lan || /^(10\.|192\.168\.|localhost|127\.)/.test(location.hostname)?'<small>请连接到同一局域网</small>':'')+'</div>'+button('copylink','复制链接','link','bevel gold')
      break
    case 'leave':
      title='离开牌桌？'
      body='<p>'+(game.solo?'离开后本次试玩将结束。':game.phase==='play'?'离开后由电脑接替你的座位。':'你将退出当前房间。')+'</p><div class="pair">'+button('close','取消','','line')+button('exit','离开','log-out','bevel red')+'</div>'
      break
    case 'peek':{
      const p=(shown||game.players).find(p=>p.id===id)
      if(!p)return
      title=esc([...p.name].slice(0,7).join(''))+' · '+p.pts+' 分'
      body='<div class="viewer"></div><div class="viewcards">'+p.hand.map(c=>'<img src="'+thumb(c)+'" alt="'+label(c)+'">').join('')+'</div><p>'+statuses[p.status]+'　总分 '+p.score+'</p>'
      break
    }
    case 'scores':wide=true;title='目标 '+game.goal+' 分';body=scoreRows();break
    case 'log':title='牌桌记录';body='<div class="logs">'+log.map(l=>'<p>'+esc(l)+'</p>').join('')+'</div>';break
    case 'react':title='牌桌表情';body='<div class="faces emojis">'+icons.map((v,i)=>button('emoji',v+'<small>'+quips[i]+'</small>','','','data-id="'+i+'"')).join('')+'</div>';break
    default:return
  }
  modal=a
  shade.innerHTML='<section role="dialog" aria-modal="true" class="panel modal '+(wide?'wide':'')+'">'+ico('close','x','关闭')+decor(title)+body+'</section>'
  shade.className='shown'
  if(a==='invite')QRCode.toCanvas($('#qr'),invite(),{width:194,margin:2,color:{dark:'#211209',light:'#ffeed0'}})
  if(a==='join'||a==='table')$(id?'#nickname':'#number').select()
  if(a==='profile')stage.inspect($('.viewer'),chosen)
  if(a==='peek')stage.inspect($('.viewer'),game.players.find(p=>p.id===id).face)
}
async function copy(text){
  try{await navigator.clipboard.writeText(text)}catch{
    const el=document.createElement('textarea');el.value=text;document.body.appendChild(el);el.select()
    const success=document.execCommand('copy');el.remove()
    if(!success){toast('请长按复制');return}
  }
  toast('已复制')
}
document.addEventListener('pointerdown',unlock)
document.addEventListener('keydown',unlock)
document.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.volume
  if(!k)return
  if(!soundOn()){toggle();audioLabel()}
  volumeSet(k,el.value)
  el.previousElementSibling.textContent=el.value+'%'
})
document.addEventListener('change',e=>{if(e.target.dataset.volume==='fx')sfx('ok')})
function audioLabel(){
  const btn=$('[data-a=sound]')
  if(btn)btn.innerHTML=I(soundOn()?'volume-2':'volume-x')
  const mute=$('[data-a=mute]')
  if(mute)mute.innerHTML=I(soundOn()?'volume-x':'volume-2')+(soundOn()?'全部静音':'开启声音')
}
document.addEventListener('click',async e=>{
  if(e.target===shade)return closeModal()
  const b=e.target.closest('[data-a]')
  if(!b||b.disabled)return
  const {a,id}=b.dataset
  if(director.click(a,id))return
  if(a!=='sound')sfx('tap')
  switch(a){
    case 'close':closeModal();break
    case 'pick':
      chosen=Number(id)
      $('.picked')?.classList.remove('picked')
      b.classList.add('picked');stage.inspect($('.viewer'),chosen)
      break
    case 'save':case 'enter': {
      const name=$('#nickname').value.trim()
      if(!name)return toast('先取个昵称吧')
      profile={name,face:a==='save'?chosen:profile.face}
      localStorage.setItem('seven.player',JSON.stringify(profile))
      if(a==='enter'){
        if(id){send('join',{...profile,table:id});break}
        const code=$('#number').value.trim()
        if(!/^\d{6}$/.test(code))return toast('请输入 6 位房间号')
        send('join',{...profile,code})
      }else {closeModal();render()}
      break
    }
    case 'create':case 'solo':
      if(!online){joining=a;toast('正在连接牌桌…');return}
      send(a,profile);break
    case 'copy':copy(game.code);break
    case 'copylink':copy(invite());break
    case 'emoji':{
      closeModal()
      const i=Number(id)
      send('react',{icon:i})
      if(game?.solo && i!==5){
        const bot=game.players.find(p=>p.bot && p.status==='in')
        const room=game.code
        if(bot)setTimeout(()=>{if(game?.code===room)reaction(bot.id,[0,1,7,1,0,7,6,4][i])},820)
      }
      break
    }
    case 'mute':toggle();audioLabel();break
    case 'skip':skipCount();break
    case 'review':
      reviewed=true;endingSound('')
      $('.finale')?.remove()
      $('.scorecard').inert=false
      break
    case 'full':
      try {if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{toast('当前浏览器不支持全屏')}break
    case 'goal':send(a,{goal:Number(id)});break
    case 'pace':send(a,{seconds:Number(id)});break
    case 'start':case 'next':case 'lobby':case 'bot':case 'variant':case 'remove':
      send(a,{id});break
    case 'hit':case 'stay':case 'target':
      if(busy||locked)return
      busy=true;send(a,{id,seq:game.seq});break
    case 'exit':send('leave');break
    default:openModal(a,id)
  }
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeModal()
  if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT')shade.querySelector('.gold')?.click()
})
document.addEventListener('fullscreenchange',()=>{const el=$('.full');if(el)el.innerHTML=I(document.fullscreenElement?'shrink':'fullscreen')})
render()
if(rehearsal){
  online=true
  me='cat'
  const {rehearse}=await import('../lab/view.js')
  rehearse(stage,state=>sync(state,Date.now()))
}else{
  connect()
  if(sharedTable && !session)openModal('table',sharedTable)
  else if(fresh && !session)openModal('join',fresh)
}
