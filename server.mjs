import http from 'node:http'
import { stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { networkInterfaces } from 'node:os'
import { randomBytes, randomInt } from 'node:crypto'
import { createGzip } from 'node:zlib'
import { WebSocketServer } from 'ws'
import { duration } from './scoring.mjs'
import { Table, seat } from './game.mjs'

const port = Number(process.env.PORT || 5173)
const prod = process.argv.includes('--dist')
const root = resolve(process.env.DIST_DIR || 'dist')
const vite = prod ? null : await (await import('vite')).createServer({
  server: { middlewareMode: true, hmr: false }, appType: 'spa'
})
const lan = process.env.HOST === '127.0.0.1' ? null : Object.values(networkInterfaces()).flat().find(n =>
  n.family === 'IPv4' && !n.internal && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))?.address
const mime = { '.html':'text/html; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2',
  '.webp':'image/webp', '.glb':'model/gltf-binary', '.svg':'image/svg+xml', '.png':'image/png' }
const server = http.createServer(async (req,res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    if (path === '/lan' && ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) {
      return res.end(lan || '')
    }
    if (vite) return vite.middlewares(req,res)
    const f = resolve(root, '.' + (path === '/' ? '/index.html' : decodeURIComponent(path)))
    if (!f.startsWith(root + sep) || !mime[extname(f)] || !(await stat(f)).isFile()) throw Error()
    res.setHeader('Content-Type', mime[extname(f)])
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const stream = createReadStream(f)
    if (/gzip/.test(req.headers['accept-encoding']) && /\.(js|css|glb)$/.test(f)) {
      res.setHeader('Content-Encoding','gzip')
      stream.pipe(createGzip({level:3})).pipe(res)
    } else stream.pipe(res)
  } catch { res.writeHead(404); res.end('404') }
})
const ws = new WebSocketServer({ noServer:true, maxPayload: 2048 })
server.on('upgrade',(req,socket,head) => {
  if (req.url !== '/play' || ws.clients.size >= 1500) return socket.destroy()
  try {
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return socket.destroy()
    ws.handleUpgrade(req, socket, head, client => ws.emit('connection',client))
  } catch { socket.destroy() }
})
const rooms = new Map()
// A reusable invitation resolves to one live room. No saved games or permanent seats.
const tables = new Map()
const token = () => randomBytes(18).toString('hex')
const send = (s,msg) => { if (s.readyState === 1) s.send(JSON.stringify(msg)) }
const names = ['赤尾','黑桃','白露','老麦','灰爵','阿墨','夜巡','露比']
function code() {
  let c
  do { c = String(randomInt(100000,1000000)) } while (rooms.has(c))
  return c
}
function fanout(r, msg) { for (const {sock} of r.users.values()) if (sock) send(sock,msg) }
function broadcast(r) { fanout(r, {type:'state', state:r.view(), now:Date.now()}) }
function freeFace(r, wish) {
  return [...Array(8).keys()].map(i => (wish+i)%8).find(f=> !r.players.some(p=>p.face===f))
}
function addBot(r) {
  if (r.players.length >= 8) throw Error('座位已满')
  const f = freeFace(r,randomInt(8))
  r.players.push(seat(token().slice(0,8),names[f],f,true))
}
function transfer(r) {
  const p = r.players.find(p => !p.bot && p.online)
  if (p && !r.player(r.host)?.online) r.host = p.id
}
function schedule(r, last) {
  clearTimeout(r.timer)
  const now = Date.now()
  if (last !== undefined) {
    const fresh = r.events.filter(e => e.seq > last)
    r.readyAt = now + fresh.reduce((a,e)=>a+duration(e),0)
    r.deadline = r.readyAt + r.turnSeconds*1000
  }
  if (r.phase === 'play' && r.players.some(p => p.online && !p.bot)) {
    const p = r.player(r.actor)
    const manual = p.online && !p.bot
    if (r.solo && manual) r.deadline = 0
    const end = manual ? r.deadline : Math.max(now,r.readyAt) + (p.bot ? 730 : 3300)
    if (end) r.timer = setTimeout(() => {
      const before = r.seq
      r.auto(manual)
      schedule(r,before)
    }, Math.max(50,end-now))
  }
  broadcast(r)
}
function bind(sock,r,id,secret) {
  const u = r.users.get(id)
  if (u.sock && u.sock !== sock) {
    u.sock.room = null
    u.sock.close(4001,'replaced')
  }
  u.sock = sock
  clearTimeout(u.expire)
  clearTimeout(r.cleanup)
  sock.room = r
  sock.id = id
  r.player(id).online=true
  transfer(r)
  send(sock,{ type:'seat', code:r.code, id, secret, table:u.table })
  schedule(r)
}
function remove(r,id) {
  const u=r.users.get(id)
  if (!u) return
  clearTimeout(u.expire)
  r.users.delete(id)
  const p = r.player(id)
  if (r.phase === 'lobby') r.players.splice(r.players.indexOf(p),1)
  // Keep the final standings intact if someone leaves during the presentation.
  else if (r.phase === 'end') { p.online=false; p.departed=true }
  else { p.bot=true; p.online=true }
  if (r.host===id) r.host=null
  transfer(r)
  if (!r.users.size) return dispose(r)
  schedule(r)
}
function dispose(r) {
  clearTimeout(r.cleanup)
  clearTimeout(r.timer)
  for (const u of r.users.values()) clearTimeout(u.expire)
  rooms.delete(r.code)
  if (r.table) tables.delete(r.table)
}
function join(sock,m) {
  const name = String(m.name||'').trim().replace(/[\u0000-\u001f\u007f<>\u202a-\u202e]/g,'').slice(0,12) || '无名客'
  const face = Number.isInteger(m.face) && m.face>=0 && m.face<8 ? m.face : 0
  let r=rooms.get(String(m.code))
  if (m.type === 'resume') {
    if (!r || !r.users.has(m.id) || r.users.get(m.id).secret!==m.secret) return send(sock,{type:'expired'})
    return bind(sock,r,m.id,m.secret)
  }
  const table=m.type==='join' ? m.table : undefined
  if (table!==undefined) {
    if (typeof table!=='string' || !/^[a-z0-9]{16}$/.test(table)) throw Error('无效的牌桌链接')
    r=tables.get(table)
  }
  const p=seat(token().slice(0,8),name,face)
  if (m.type === 'create' || m.type === 'solo' || (table && !r)) {
    if (rooms.size>=500) throw Error('牌桌已满，请稍后再试')
    r=new Table(code(),p,m.type==='solo')
    if (table) { r.table=table; tables.set(table,r) }
    rooms.set(r.code,r)
    r.users=new Map()
    if (r.solo) {
      for(let i=0;i<3;i++) addBot(r)
      r.start()
      schedule(r,0)
    }
  } else {
    if (!r || r.solo) throw Error('没找到这个房间，请核对房间号')
    if (r.phase!=='lobby') throw Error('这桌已经开局')
    if (r.players.length>=8) throw Error('座位已满')
    p.face=freeFace(r,face)
    if (r.players.some(v=>v.name===name)) p.name=name.slice(0,9)+'·'+(p.face+1)
    r.players.push(p)
  }
  const secret=token()
  r.users.set(p.id,{secret,table})
  bind(sock,r,p.id,secret)
}

ws.on('connection',sock => {
  sock.alive=true
  sock.on('pong',()=>sock.alive=true)
  sock.on('error',()=>sock.terminate())
  let count=0, start=Date.now(), reactionAt=0, joins=0, joinWindow=0
  sock.on('message',raw=>{
    try {
      if (Date.now()-start>1000) {start=Date.now();count=0}
      if (++count>20) return
      const m=JSON.parse(raw)
      const r=sock.room, id=sock.id
      let a=m.type
      if (!r) {
        if (['create','solo','join','resume'].includes(a)) {
          if (Date.now()-joinWindow>=60000) {joinWindow=Date.now(); joins=0}
          if (++joins>15) throw Error('操作太频繁，请稍后再试')
          join(sock,m)
        }
        return
      }
      if (a==='leave') {
        sock.room=null
        send(sock,{type:'left'})
        remove(r,id)
        return
      }
      if (a==='react') {
        if (Date.now()-reactionAt>1200 && Number.isInteger(m.icon) && m.icon>=0 && m.icon<8) {
          reactionAt=Date.now()
          fanout(r,{type:'react',id,icon:m.icon})
        }
        return
      }
      // Social cues never advance the table or extend a decision deadline.
      if (a==='knock') {
        const now=Date.now(),u=r.users.get(id)
        if(r.phase==='play' && r.seq===m.seq &&
          id!==r.actor && !r.pending && now>=r.readyAt && now<r.deadline &&
          now-(u.lastTap||0)>=4300 && now-(r.lastTap||0)>=1050){
          r.lastTap=u.lastTap=now
          fanout(r,{type:'knock',id,actor:r.actor,seq:r.seq})
        }
        return
      }
      const before=r.seq
      if (['hit','stay','target'].includes(a)) {
        if (m.seq!==r.seq || Date.now()<r.readyAt) return broadcast(r)
        r.act(id,a,m.id)
      } else {
        if (r.host!==id) throw Error('只有房主可以操作')
        if (r.phase==='end' && (a==='lobby'||a==='start')){
          r.players=r.players.filter(p=>!p.departed)
          if(r.players.length<3)a='lobby'
        }
        if (a==='start' && ['lobby','end'].includes(r.phase)) r.start()
        else if (a==='next' && r.phase==='between') r.nextRound()
        else if (a==='lobby' && r.phase==='end') {
          r.phase='lobby'
          r.players.forEach(p=>Object.assign(p,{score:0,hand:[],status:'in'}))
          r.round=0; r.events=[]; r.lucky=null; r.winner=null
        } else if (r.phase==='lobby') {
          if (a==='bot') addBot(r)
          else if (a==='remove' && r.player(m.id)?.bot) r.players=r.players.filter(p=>p.id!==m.id)
          else if (a==='goal' && [60,100,200].includes(m.goal)) r.goal=m.goal
          else if (a==='pace' && [15,30].includes(m.seconds)) r.turnSeconds=m.seconds
          else if (a==='variant') r.variant=!r.variant
        }
      }
      schedule(r,r.seq===before ? undefined : before)
    } catch(err) { send(sock,{type:'error',message:err.message}) }
  })
  sock.on('close',()=>{
    const r=sock.room,id=sock.id
    if (!r) return
    const u=r.users.get(id)
    if (!u || sock!==u.sock) return
    u.sock=null
    r.player(id).online=false
    transfer(r)
    // Allow the host to switch to a messaging app while sharing an empty lobby.
    const empty=![...r.users.values()].some(u=>u.sock)
    if (r.phase==='lobby') u.expire=setTimeout(()=>remove(r,id),empty?300000:25000)
    if (empty) r.cleanup=setTimeout(()=>dispose(r),300000)
    schedule(r)
  })
})
setInterval(()=>{
  for (const s of ws.clients) {
    if (!s.alive) s.terminate()
    else {s.alive=false; s.ping()}
  }
},15000).unref()
server.listen(port,process.env.HOST || '0.0.0.0',()=>console.log('FLIP 7 • http://localhost:'+port,lan ? 'LAN http://'+lan+':'+port : ''))
