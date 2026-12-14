// The server awards the total. The browser uses the same parts to explain it.
export const numbers = p => p.hand.filter(c => typeof c === 'number')
export function breakdown(p, lucky = null) {
  const nums=numbers(p)
  const sum=nums.reduce((a,b)=>a+b,0)
  const double=p.hand.includes('x2')
  const extras=p.hand.filter(c=>String(c).startsWith('+')).map(Number)
  const seven=nums.length===7
  const bonus=nums.includes(lucky)
  const raw=sum*(double?2:1)+extras.reduce((a,b)=>a+b,0)+(seven?15:0)+(bonus?5:0)
  return {nums,sum,double,extras,seven,bonus,raw,total:p.status==='bust'?0:raw}
}
export const points=(p,lucky)=>breakdown(p,lucky).total

// The same hold before revealing a safe number, an action or a duplicate.
export const holdFor = count => [0,0,0,90,240,440,760][Math.min(count,6)]
const lengths={draw:510,save:1180,bust:1650,seven:1500,ice:970,begin:240,three:450,life:420,stay:340}
export const duration = e => (lengths[e.kind]??140)+(e.hold||0)
