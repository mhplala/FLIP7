import test from 'node:test'
import assert from 'node:assert/strict'
import {Table,seat,deck,points} from '../game.mjs'

function table(n=3) {
  const t=new Table('123456',seat('0','A',0))
  for(let i=1;i<n;i++)t.players.push(seat(String(i),'P'+i,i))
  t.phase='play'; t.turn=0
  return t
}

test('94 cards, with correct frequencies',()=>{
  const d=deck()
  assert.equal(d.length,94)
  for(let i=0;i<=12;i++)assert.equal(d.filter(n=>n===i).length,i||1)
  for(const c of ['life','ice','three'])assert.equal(d.filter(n=>n===c).length,3)
})
test('multiply only numbers and count lucky bonus once',()=>{
  const p={hand:[0,1,2,3,4,5,6,'x2','+6']}
  assert.equal(points(p,5),68)
  assert.equal(points({...p,status:'bust'},5),0)
})
test('shield then bust, including forced hand',()=>{
  const t=table()
  t.players[1].hand=[11,'life']; t.pack=[8,11,11,'three']
  t.act('0','hit')
  assert.throws(()=>t.act('2','target','0'))
  t.act('0','target','1')
  assert.deepEqual(t.players[1].hand,[11])
  assert.equal(t.players[1].status,'bust')
  assert.equal(t.actor,'2')
  assert.deepEqual(t.pack,[8])
})
test('resolve chained action cards after completing a three-card run',()=>{
  const t=table()
  t.pack=[7,8,9,5,'three','ice','three']
  t.act('0','hit')
  t.act('0','target','2')
  assert.deepEqual(t.players[2].hand,[5])
  assert.equal(t.actor,'2')
  assert.equal(t.pending.card,'ice')
  t.act('2','target','1')
  assert.equal(t.pending.card,'three')
  assert.throws(()=>t.act('2','target','1'))
  t.act('2','target','0')
  assert.equal(t.players[1].status,'ice')
  assert.deepEqual(t.players[0].hand,[9,8,7])
  assert.equal(t.actor,'2')
})
test('second life is passed, last player must self-freeze',()=>{
  const t=table()
  t.players[1].hand=[0];t.pack=['ice','life'];t.players[0].hand=['life']
  t.act('0','hit')
  assert.throws(()=>t.act('0','target','0'))
  t.act('0','target','2')
  assert.deepEqual(t.players[2].hand,['life'])
  t.act('1','stay');t.act('2','stay');t.act('0','hit')
  assert.equal(t.phase,'between')
})
test('seven ends round immediately, tied leaders continue and dealer rotates',()=>{
  const t=table()
  t.goal=60;t.round=1
  t.players[0].hand=[1,2,3,4,5,6];t.players[0].score=17
  t.players[1].score=52;t.players[1].hand=[8]
  t.pack=[7]
  t.act('0','hit')
  assert.equal(t.players[0].score,60)
  assert.equal(t.phase,'between')
  t.nextRound()
  assert.equal(t.events.findLast(e=>e.kind==='begin').id,'1')
})
test('3 to 8 players, 300 simulated matches finish, no hidden cards in client snapshot',()=>{
  for(let n=3;n<=8;n++)for(let i=0;i<50;i++){
    const t=table(n)
    t.start()
    assert.ok(!('pack' in t.view()))
    let actions=0
    while(t.phase!=='end'){
      assert.ok(++actions<3000)
      const count = t.pack.length+t.discard.length+t.players.flatMap(p=>p.hand).length+
        t.queue.filter(q=>q.card).length+Number(!!t.pending)
      assert.equal(count,94)
      if(t.phase==='between')t.nextRound()
      else t.auto()
    }
    assert.ok(t.player(t.winner).score>=t.goal)
  }
})

test('standard solo and multiplayer need 200, finish the round and compare everyone',()=>{
  for(const solo of [false,true]) {
    const t=new Table('123456',seat('a','A',0),solo)
    t.players.push(seat('b','B',1),seat('c','C',2))
    assert.equal(t.goal,200)
    assert.equal(t.variant,false)
    for(const [a,b,winner] of [[199,190,null],[200,199,'a'],[200,202,'b'],[200,200,null],[215,215,null]]) {
      t.phase='play';t.turn=0
      t.players.forEach((p,i)=>Object.assign(p,{hand:[5],status:'in',score:[a-5,b-5,0][i]}))
      t.act('a','stay')
      assert.equal(t.phase,'play')
      t.act('b','stay')
      t.act('c','stay')
      assert.equal(t.phase,winner?'end':'between')
      assert.equal(t.winner,winner)
    }
  }
})
test('remaining deck carries over, hand stays on table on mid-round reshuffle',()=>{
  const t=table();t.round=1;t.pack=[1,2,3,4];t.discard=[5,6]
  t.players[2].hand=[9]
  t.nextRound()
  assert.deepEqual(t.pack,[1])
  assert.deepEqual(t.discard,[5,6,9])
  t.act('1','hit')
  t.act('2','hit')
  assert.deepEqual([...t.pack,t.players[2].hand.at(-1)].sort(),[5,6,9])
})
test('empty hand cannot stay, modifier alone is sufficient',()=>{
  const t=table()
  assert.throws(()=>t.act('0','stay'),/有牌/)
  assert.equal(t.actor,'0')
  t.players[0].hand=['+4'];t.act('0','stay')
  assert.equal(points(t.players[0]),4)
})
test('a bust cancels the queued freeze and flip three',()=>{
  const t=table()
  t.players[1].hand=[7]
  t.pack=[1,7,'three','ice','three']
  t.act('0','hit');t.act('0','target','1')
  assert.equal(t.players[1].status,'bust')
  assert.equal(t.pending,null)
  assert.equal(t.actor,'2')
  assert.deepEqual(t.pack,[1])
  assert.equal(t.discard.length,4)
})
