import test from 'node:test'
import assert from 'node:assert/strict'
import {points} from '../scoring.mjs'
import {decision,highlight,tableLeader} from '../src/stakes.js'

const player=(id,score,hand,status='in',lucky=null)=>({id,name:id,score,hand,status,pts:points({hand,status},lucky)})
const me=player('me',156,[1,3,5,7,9,12])
const fox=player('fox',170,[10,4,'x2','+6'],'stay')
test('a seventh distinct number can guarantee a comeback even with zero',()=>{
  const d=decision([me,fox],'me',200)
  assert.deepEqual([d.bank,d.rival,d.minimum,d.clutch,d.crisis,d.wins],[193,204,208,true,true,false])
  assert.equal(decision([me,fox,player('wolf',190,[10,8])],'me',200).clutch,false)
  assert.equal(decision([me,fox,player('wolf',180,[10,8])],'me',200).clutch,true)
})
test('only settled rivals allow a win or overtime prediction',()=>{
  const top={...me,score:168}
  assert.equal(decision([top,fox],'me',200).wins,true)
  assert.equal(decision([top,fox,player('owl',5,[1])],'me',200).wins,false)
  assert.equal(decision([{...top,score:167},fox],'me',200).tie,true)
  assert.equal(decision([top,fox],'fox',200),null)
  assert.equal(tableLeader([me,{...fox,score:156}]),null)
  assert.equal(tableLeader([me,fox]),fox)
})
test('minimum and reward reflect lucky number, zero, multiplier and bust',()=>{
  const self=player('a',145,[0,2,3,4,5,6,'x2','+4'],'in',6)
  assert.equal(decision([self,fox],'a',200,6).minimum,211)
  assert.equal(highlight([me,fox],me,25,12,200).delta,12)
  assert.equal(highlight([me,fox],{...me,status:'bust'},37,9,200),null)
  assert.equal(highlight([me,fox],me,37,'three',200),null)
})
