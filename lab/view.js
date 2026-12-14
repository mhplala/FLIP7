export function rehearse(stage,push){
  document.body.classList.add('demo')
  const start=document.createElement('section')
  start.id='rehearsal'
  start.innerHTML='<div><small>七翻酒馆　 /　镜头预演</small><h1>轮到灰爵了</h1><p>拖动桌面转头。爆牌后，点头像跟看手牌，<br>猜朋友的选择，或敲桌催他出手。</p><button class="bevel gold" disabled>准备牌桌…</button><a href="./">进入可玩版</a></div>'
  document.body.append(start)
  const frames=__REHEARSAL__.slice()
  const dispatch=({state,ms})=>push({...state,readyAt:Date.now()+ms,deadline:Date.now()+ms+30000})
  dispatch(frames.shift())
  const readyAt=performance.now()
  const ready=()=>{
    if(!(stage.flat || (stage.loaded && stage.cast && stage.ready)) && performance.now()-readyAt<10000)return requestAnimationFrame(ready)
    const btn=start.querySelector('button')
    btn.disabled=false;btn.textContent='开始预演'
    btn.onclick=()=>{
      start.remove()
      const advance=()=>{
        const frame=frames.shift()
        if(!frame)return
        setTimeout(()=>{ dispatch(frame);setTimeout(advance,frame.ms) },frame.wait)
      }
      advance()
    }
  }
  ready()
}
