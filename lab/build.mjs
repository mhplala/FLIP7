import { build } from 'vite'
import { Table,seat } from '../game.mjs'
import { duration } from '../scoring.mjs'

// Precompute a short, repeatable scene through the actual rules engine. No seeded
// deck, special room or playback endpoint exists on the multiplayer server.
const cast=[
  ['cat','白露',2,155,[4,7,12]],
  ['fox','赤尾',0,163,[10,3,8,4]],
  ['owl','阿墨',5,149,[5,11,8,12]],
  ['wolf','灰爵',4,187,[2,6,9,11]]
].map(([id,name,face,score,hand])=>({...seat(id,name,face),score,hand}))
const table=new Table('314159',cast[0])
Object.assign(table,{players:cast,phase:'play',round:10,turn:0,seq:10,
  pack:[10,8,2,3,1,4,9,8,5,'three',7]})
const frames=[]
function snapshot(wait,move,target){
  const before=table.seq
  if(move)table.act(table.actor,move,target)
  const state=structuredClone(table.view())
  const ms=state.events.filter(e=>e.seq>before).reduce((a,e)=>a+duration(e),0)
  frames.push({state,ms,wait})
}
snapshot(0)
snapshot(1250,'hit')
snapshot(7950,'hit')
snapshot(1600,'target','wolf')
snapshot(3900,'stay')
snapshot(3150,'stay')
await build({mode:'cinema',define:{__REHEARSAL__:JSON.stringify(frames)},build:{outDir:process.env.PREVIEW_OUT||'dist-cinema'}})
