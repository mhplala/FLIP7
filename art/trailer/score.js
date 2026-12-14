// Original score and Foley for the 27.5 second cut. All cues use absolute film time.
export async function score(){
  const rate=48000
  const ctx=new OfflineAudioContext(2,27.5*rate,rate)
  const master=ctx.createDynamicsCompressor()
  master.threshold.value=-14;master.ratio.value=3.7;master.knee.value=9
  master.attack.value=.003;master.release.value=.18;master.connect(ctx.destination)
  let seed=123781
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const stereo=ctx.createConvolver(),tail=ctx.createBuffer(2,2.1*rate,rate)
  for(let i=0;i<2;i++){
    const s=tail.getChannelData(i)
    for(let j=0;j<s.length;j++){
      const first=(j>1000?1:0)
      s[j]=(rand()*2-1)*first*((1-j/s.length)**3.45)
    }
  }
  stereo.buffer=tail
  stereo.connect(master)
  const bus=ctx.createGain(),send=ctx.createGain()
  bus.connect(master);bus.connect(send);send.gain.value=.245;send.connect(stereo)
  const white=ctx.createBuffer(1,rate*5,rate),noise=white.getChannelData(0)
  for(let i=0;i<noise.length;i++)noise[i]=2*rand()-1
  const wave=partials=>ctx.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials))
  const brass=wave([0,.98,.84,.4,.54,.22,.15,.19,.14,.066,.035,.014,.012])
  const strings=wave([0,1,.4,.26,.19,.22,.13,.15,.05,.083,.05,.04,.02,.03,.02,.016])
  const key=wave([0,1,.47,.07,.02,.04,.01,.03])
  const bass=wave([0,1,.41,.21,.19,.075,.03,.02])
  const note=n=>440*2**((n-69)/12)
  function envelope(source,time,vol,dur,attack,pan,delay=0,channel=source,hold=0){
    const g=ctx.createGain(),st=ctx.createStereoPanner()
    st.pan.value=pan
    g.gain.setValueAtTime(0,time)
    g.gain.linearRampToValueAtTime(vol,time+attack)
    if(hold)g.gain.linearRampToValueAtTime(vol*.78,time+attack+hold)
    g.gain.exponentialRampToValueAtTime(.00001,time+dur)
    channel.connect(g);g.connect(st);st.connect(bus)
    source.start(time,delay);source.stop(time+dur+.01)
  }
  function tone(t,f,v,d,shape=null,p=0,a=.008,end=f,hold=0){
    const o=ctx.createOscillator()
    if(shape)o.setPeriodicWave(shape)
    o.frequency.setValueAtTime(f,t)
    if(f!==end)o.frequency.exponentialRampToValueAtTime(end,t+Math.min(.27,d*.58))
    envelope(o,t,v,d,a,p,0,o,hold)
  }
  function hiss(t,f,end,v,d,attack=.004,pan=0,Q=.9){
    const o=ctx.createBufferSource(),eq=ctx.createBiquadFilter()
    o.buffer=white;eq.type='bandpass';eq.Q.value=Q
    eq.frequency.setValueAtTime(f,t)
    eq.frequency.exponentialRampToValueAtTime(end,t+d*.94)
    o.connect(eq)
    envelope(o,t,v,d,attack,pan,rand()*(4.99-d),eq)
  }
  const impact=(t,v=1)=>{
    tone(t,126,.46*v,1.47,bass,0,.01,39)
    tone(t+.008,66,.21*v,1.98,null,0,.022,34)
    hiss(t,1350,147,.48*v,.91)
    hiss(t,240,71,.83*v,1.48,.017)
  }
  const whoosh=(t,d,v,pan)=>{
    hiss(t,162,1970,.21*v,d,d*.72,pan,.79)
    hiss(t,645,6744,.11*v,d*1.15,d*.62,-pan)
    tone(t,54,.051*v,d,bass,pan,d*.69,103)
  }
  const click=(t,pan,v=1)=>{
    hiss(t,6100,3600,.2*v,.115,.002,pan)
    hiss(t+.013,1618,535,.42*v,.125,.002,pan)
    tone(t+.004,407,.11*v,.112,key,pan,.002,155)
  }
  const bell=(t,n,v=1,p=0)=>{
    for(const [ratio,vol,d] of [[1,.09,1.9],[2.007,.041,.86],[2.993,.017,.57],[4.574,.022,.26]]){
      tone(t,n*ratio,vol*v,d,null,p,.002)
    }
  }
  const low=(t,n,v,d=.83)=>tone(t,note(n)*1.019,v,d,bass,-.03,.012,note(n))
  const piano=(t,ns,v,d=1.43,p=-.25)=>ns.forEach((n,i)=>{
    tone(t+.013*i,note(n),v,d,key,p,.009)
    tone(t+.013*i,note(n)*2.008,v*.21,.46,null,-p,.006)
  })
  const horn=(t,n,d,vol)=>{
    for(const p of [-.51,.44]){
      const f=note(n)*(1+p*.006)
      tone(t+rand()*.009,f*.913,vol,d,brass,p,.081,f,d*.29)
    }
  }
  const pad=(t,chord,d,v,attack=.42)=>{
    chord.forEach((n,i)=>{
      const f=note(n)
      for(const side of [-1,1]){
        const detuned=f*(1+side*.004)
        tone(t+i*.027,detuned*.985,v,d,strings,side*.67,attack,detuned,d*.28)
      }
    })
  }
  const drum=(t,v)=>{
    tone(t,154,.25*v,.38,bass,0,.003,54)
    hiss(t,2410,750,.126*v,.13)
  }
  // One clink and a roomful of space before the first cuts.
  hiss(.02,235,625,.168,4.2,.75,-.23)
  hiss(.09,834,650,.051,4.7,.68,.34)
  low(.12,26,.22,3.37)
  piano(.28,[50,57,60,65,76],.048,3.67)
  click(.66,-.28,.61);bell(.7,1382,1,-.24);bell(.81,1754,.47,.21)
  pad(.28,[38,45,48,53],2.6,.027,.79)
  whoosh(1.46,.89,1,.4)
  for(const [t,n] of [[2.25,38],[2.95,41],[3.55,43],[4.25,45]]){
    drum(t,.88);low(t,n,.168)
    piano(t,[n+12,n+19,n+24],.039,1.12)
    click(t+.028,rand()-.5,.52)
    whoosh(t-.23,.27,.42,rand()-.5)
  }
  pad(2.22,[38,41,45,52],2.31,.021,.43)
  for(const [i,n] of [69,72,74,77].entries())bell([2.25,2.95,3.55,4.25][i],note(n),.45,-.35+i*.22)
  impact(4.25,.85)
  pad(4.26,[38,53,57,60,64],2.34,.036,.25)
  horn(4.39,50,1.64,.055)
  for(let i=0;i<8;i++){
    const t=4.25+i*.25
    if(i%2===0)low(t,[38,41,45,49][i/2],.125)
    hiss(t,5900,4380,.048,.21,.01,.29)
  }
  // Six cards, each with a panned paper swish and a pitched landing.
  for(let i=0;i<6;i++){
    const at=6.25+.397*i,pan=(i-2.5)*.24
    hiss(at+.13,1400+i*240,6800,.088,.283,.201,pan)
    click(at+.391,pan,1.23)
    low(at+.38,[38,41,45,48,49,50][i],.164,.76)
    piano(at+.39,[[53,57],[57,60],[60,64],[62,65],[64,67],[65,69]][i],.072,.92,pan)
    bell(at+.403,note([65,69,72,74,76,77][i]),.88,pan)
  }
  pad(6.22,[38,45,53,57],3.4,.036,1.47)
  for(let j=0;j<15;j++)tone(6.25+.1985*j,note([50,57,62,65][j%4]),.055,.41,strings,j%2?.37:-.37,.032)
  hiss(7.64,560,4370,.099,1.67,1.49)
  impact(9.25,.79)
  bell(9.56,note(76),.87,.36)
  piano(9.69,[49,53,56,64],.041,2.01)
  pad(9.39,[37,44,52,56],2.83,.029,.92)
  whoosh(10.62,.8,.87,-.18)
  for(const [j,t] of [10.27,11.23,12.01,12.68,13.17].entries()){
    const f=58+j*4
    tone(t,132,.246,.438,bass,0,.009,f)
    tone(t+.168,109,.165,.27,null,0,.008,57)
    hiss(t+.004,298,138,.27,.18)
    hiss(t+.16,399,224,.19,.13)
  }
  hiss(11.31,215,3980,.075,1.94,1.66,-.1,1.8)
  for(const p of [-.52,.52])tone(11.25,445+p,.035,2.12,strings,p,1.86,466+p)
  // Hit, shatter, short minor tail, then reverse into the alternate reveal.
  click(13.81,.06)
  whoosh(13.78,.68,.77,.35)
  impact(14.38,1.23)
  hiss(14.38,5150,1150,.31,1.21)
  for(let j=0;j<25;j++)click(14.4+rand()**2*.63,rand()*1.76-.88,rand()*.72)
  pad(14.39,[26,33,38,41,48],1.84,.043,.19)
  hiss(15.68,391,1228,.106,2.13,.48)
  piano(15.91,[38,50,57,65],.067,2.04)
  piano(16.33,[64,52],.052,1.42)
  whoosh(16.49,.98,1.22,-.25)
  bell(17.32,880,.7,.18)
  click(17.68,.06)
  hiss(17.26,334,7830,.235,1.16,.94)
  impact(18.3,1)
  // The same root in major, with a brass answer for the end card.
  for(const [i,root] of [38,35,31,33,38,35,31,33,38,45,38].entries()){
    const t=18.3+i*.545
    drum(t,i%2===0?.94:.59)
    low(t,root,.172,1.06)
    hiss(t+.273,4100,2134,.075,.28,.006,.37)
    if(i%2===1){
      hiss(t,7600,1247,.19,.38)
      tone(t,328,.099,.27,key,-.15,.007,177)
    }
    const n=[62,66,69,73,74,71,67,69,66,69,74][i]
    piano(t,[n-12,n],.065,.99)
    bell(t+.025,note(n),.86,.38)
    if(i%2===0)horn(t,n-12,.8,.049)
  }
  pad(18.31,[38,54,57,62,66],2.4,.038,.16)
  pad(20.5,[43,55,59,62,66],2.1,.032,.11)
  hiss(18.33,7889,4742,.15,2.02,.01,-.35)
  for(let j=0;j<10;j++)bell(21.66+.087*j,note(69+j),.31,j*.094-.45)
  for(let j=0;j<42;j++)click(22.97+rand()*1.11,rand()-.5,.39*rand())
  whoosh(22.9,1.06,.95,.38)
  impact(23.75,1.12)
  horn(23.78,50,2.65,.046)
  horn(23.85,57,2.35,.04)
  pad(23.8,[38,45,54,57,62,66],3.5,.045,.28)
  for(const [i,n] of [62,66,69,74,78].entries())bell(23.92+i*.146,note(n),.96,(i-2)*.26)
  click(25.48,.03,.85);bell(25.5,1174,.95,-.24);bell(25.58,1480,.67,.3)
  const result=await ctx.startRendering()
  const left=result.getChannelData(0),right=result.getChannelData(1)
  const pcm=new Int16Array(result.length*2)
  for(let i=0;i<result.length;i++){
    const fade=Math.min(1,i/448,(result.length-i)/22000)
    pcm[i*2]=Math.round(Math.tanh(left[i]*1.27)*32760*fade)
    pcm[i*2+1]=Math.round(Math.tanh(right[i]*1.27)*32760*fade)
  }
  const buf=new Uint8Array(pcm.buffer)
  let encoded=''
  for(let i=0;i<buf.length;i+=24000)encoded+=btoa(String.fromCharCode(...buf.subarray(i,i+24000)))
  return encoded
}
