import {WebSocket} from 'ws'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const url=new URL('play',process.env.URL||'http://127.0.0.1:7199/')
url.protocol=url.protocol==='https:'?'wss:':'ws:'
const peers=[]
async function until(condition){
  const deadline=Date.now()+20000
  while(!condition()){
    if(Date.now()>deadline)throw Error('Timeout: '+condition)
    await wait(16)
  }
}
async function join(){
  const ws=new WebSocket(url)
  const p={ws,raps:[],send:(type,extra)=>ws.send(JSON.stringify({type,...extra}))}
  const code=peers[0]?.state.code
  peers.push(p)
  ws.on('open',()=>p.send(code?'join':'create',{name:'玩家'+peers.length,code}))
  ws.on('message',data=>{
    const m=JSON.parse(data)
    if(m.type==='seat')p.id=m.id
    if(m.type==='state')p.state=m.state
    if(m.type==='knock')p.raps.push(m)
    if(m.type==='error')throw Error(m.message)
  })
  await until(()=>p.state)
}
try{
  for(let i=0;i<4;i++)await join()
  const host=peers[0]
  assert.equal(host.state.turnSeconds,30)
  host.send('pace',{seconds:15})
  await until(()=>peers.every(p=>p.state.turnSeconds===15))
  host.send('start')
  await until(()=>host.state.phase==='play')
  const actor=()=>peers.find(p=>p.id===host.state.actor)
  while(host.state.pending){
    const {seq,readyAt,targets}=host.state
    await wait(Math.max(0,readyAt-Date.now()+80))
    actor().send('target',{id:targets.at(-1),seq})
    await until(()=>host.state.seq!==seq)
  }
  const {seq,readyAt,deadline}=host.state
  assert.equal(deadline-readyAt,15000)
  await wait(Math.max(0,readyAt-Date.now()+75))
  const spectator=peers.find(p=>p!==actor())
  actor().send('knock',{seq})
  spectator.send('knock',{seq:seq-1})
  await wait(130)
  assert.ok(peers.every(p=>!p.raps.length))
  spectator.send('knock',{seq})
  await until(()=>peers.every(p=>p.raps.length===1))
  for(const p of peers)p.send('knock',{seq})
  await wait(200)
  for(const p of peers){
    assert.deepEqual(p.raps,[{type:'knock',id:spectator.id,actor:actor().id,seq}])
    assert.equal(p.state.seq,seq)
    assert.equal(p.state.deadline,deadline)
  }
  actor().send('hit',{seq})
  await until(()=>peers.every(p=>p.state.seq>seq))
  console.log('PASS: 4 clients selected 15 seconds and heard one knock, repeat and stale taps ignored, deadline and turn unchanged')
}finally{peers.forEach(p=>p.ws.close())}
