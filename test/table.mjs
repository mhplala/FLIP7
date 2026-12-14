import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
const url=(process.env.URL || 'http://localhost:5173/').replace('http','ws').replace(/\/$/,'')+'/play'
const until=async fn=>{
  const limit=Date.now()+24000
  while(!fn()){if(Date.now()>limit)throw new Error('Timed out: '+fn);await sleep(20)}
}
async function player(type,i,code) {
  const p={ws:new WebSocket(url)}
  p.send=(type,more)=>p.ws.send(JSON.stringify({type,...more}))
  p.ws.on('open',()=>p.send(type,{name:'来客'+i,face:i%8,code}))
  p.ws.on('message',raw=>{
    const m=JSON.parse(raw)
    if(m.type==='seat')p.id=m.id
    if(m.type==='state')p.s=m.state
    if(m.type==='error')p.error=m.message
    if(m.type==='react')p.react=m
  })
  await until(()=>p.s || p.error)
  return p
}
const players=[await player('create',0)]
try {
  const host=players[0]
  for(let i=1;i<8;i++)players.push(await player('join',i,host.s.code))
  await until(()=>players.every(p=>p.s.players.length===8))
  const extra=await player('join',8,host.s.code)
  extra.ws.close()
  assert.match(extra.error,/已满/)
  players[1].send('start')
  await until(()=>players[1].error)
  assert.match(players[1].error,/房主/)
  players[2].send('react',{icon:4})
  await until(()=>players.every(p=>p.react?.icon===4))
  console.log('8/8 connected, 9th rejected, host authority, reactions delivered')
  host.send('start')
  await until(()=>host.s.phase==='play')
  const invalid=players.find(p=>p.id!==host.s.actor && !p.error)
  await sleep(Math.max(0,host.s.readyAt-Date.now()+40))
  invalid.send('hit',{seq:host.s.seq})
  await until(()=>invalid.error)
  assert.match(invalid.error,/回合/)
  for(let i=0;i<65 && host.s.phase==='play';i++){
    const {seq,actor,pending,targets,readyAt}=host.s
    await sleep(Math.max(0,readyAt-Date.now()+15))
    const p=players.find(p=>p.id===actor)
    p.send(pending?'target':p.s.players.find(v=>v.id===actor).hand.length?'stay':'hit',{id:targets[0],seq})
    await until(()=>players.every(p=>p.s.seq>seq))
  }
  assert.equal(host.s.phase,'between')
  for(const p of players)assert.deepEqual(p.s,host.s)
  console.log('PASS: 8 clients synchronized through settlement, non-actor rejected')
} finally {for(const p of players)p.ws.close()}
