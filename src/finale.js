import { icon } from './icons.js'

const rand=(a,b)=>a+Math.random()*(b-a)
const palette=['#ffbf30','#ffde80','#fff1b8','#fc7444','#6fd8b1','#ffd259']
function shower(canvas,won){
  const ctx=canvas.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const start=performance.now()
  let drops=[],last=0
  function frame(now){
    if(!canvas.isConnected)return
    const w=innerWidth,h=innerHeight,t=(now-start)*.001
    const dt=Math.min(.05,t-last)
    last=t
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h
      drops=Array.from({length:won?208:116},(_,i)=>({
        burst:won&&i<128,x:rand(0,w),y:rand(-h,h),phase:rand(0,6.28),
        size:rand(.0035,.011)*Math.min(w,h),spin:rand(3,10),speed:rand(.17,.38),
        color:palette[i%palette.length],a:rand(.28,1),
        side:i%2,launch:rand(.05,.53),v:rand(.91,1.64),u:rand(.09,.49)
      }))
    }
    ctx.clearRect(0,0,w,h)
    for(const p of drops){
      if(p.burst&&!reduced){
        const s=t-p.launch
        if(s<0||s>3.5)continue
        p.x=w*(p.side?1-p.u*s:p.u*s)
        p.y=h*(.78-p.v*s+.54*s*s)
      }else{
        p.y+=dt*h*p.speed*(won?1:2.42)
        p.x+=dt*(won?Math.sin(t*3+p.phase)*43:-h*p.speed*.28)
        if(p.y>h+21||p.x<0){p.y=-21;p.x=rand(0,w)}
      }
      const centre=Math.abs(p.x/w-.5)<.2 && p.y/h>.2 && p.y/h<.8
      ctx.globalAlpha=p.a*(centre?.22:1)
      if(won){
        ctx.save()
        ctx.translate(p.x,p.y)
        ctx.rotate(p.phase+t*p.spin)
        ctx.scale(Math.cos(p.spin*t+p.phase),1)
        ctx.fillStyle=p.color
        ctx.fillRect(-p.size*.5,-p.size,p.size,p.size*2)
        ctx.restore()
      }else{
        ctx.strokeStyle='rgba(170,211,238,.32)'
        ctx.lineWidth=.8
        ctx.beginPath()
        ctx.moveTo(p.x,p.y)
        ctx.lineTo(p.x-1.7,p.y+p.speed*48)
        ctx.stroke()
      }
    }
    if(!reduced)requestAnimationFrame(frame)
  }
  frame(start)
}

export function showFinale(parent,game,me,stage,pose){
  const won=pose==='win'
  const self=game.players.find(p=>p.id===me)
  const champion=game.players.find(p=>p.id===game.winner)
  const rank=game.players.filter(p=>p.score>self.score).length+1
  const gap=won?self.score-Math.max(...game.players.filter(p=>p!==self).map(p=>p.score)):champion.score-self.score
  const root=document.createElement('section')
  root.className='finale '+pose
  root.setAttribute('role','dialog')
  root.setAttribute('aria-label',won?'赢得冠军':'对局结束')
  root.innerHTML='<div class="rays"></div><canvas class="weather"></canvas>'+
    '<div class="curtainCall"><div class="crest">'+icon(won?'crown':'heart-crack')+'</div>'+
    '<div class="soloist"></div>'+
    '<div class="outcome"><h1>'+(won?'你赢了':gap<=10?'惜败':'这局输了')+'</h1></div>'+
    '<div class="resultNumber"><span>第 '+rank+' 名</span><b>'+self.score+'</b><span>总分</span></div>'+
    '<p></p><button class="bevel '+(won?'gold':'dark')+'" data-a="review">查看战报 '+icon('chevron-right')+'</button></div>'
  root.querySelector('p').textContent=won?'第 '+game.round+' 轮夺冠　领先第二名 '+gap+' 分':
    champion.name+' 以 '+champion.score+' 分夺冠　相差 '+gap+' 分'
  parent.querySelector('.scorecard').inert=true
  parent.append(root)
  const portrait=root.querySelector('.soloist')
  if(stage.flat){
    portrait.innerHTML='<span class="portrait"><i style="--col:'+self.face%4+';--row:'+Math.floor(self.face/4)+'"></i></span>'
  }else stage.inspect(portrait,self.face,pose)
  shower(root.querySelector('.weather'),won)
  root.querySelector('button').focus({preventScroll:true})
}
