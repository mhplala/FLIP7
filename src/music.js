// "Last Call" • original 16-bar minor swing. Six triplets per two beats.
// Audio-clock scheduling preserves the swing when WebGL is busy.
const bars = [
  [[38,45,48,49],[53,57,60,64],[[2,69,2],[5,72,1],[6,76,3],[11,74,2]]],
  [[38,41,45,44],[53,59,62,69],[[3,69,2],[8,65,1],[9,64,2]]],
  [[43,46,50,49],[53,58,62,69],[[0,62,4],[6,67,2],[8,69,1],[9,70,3]]],
  [[36,43,46,47],[52,58,62,67],[[2,69,1],[3,67,2],[8,64,3]]],
  [[41,45,48,44],[52,57,60,67],[[0,65,4],[5,69,1],[6,72,3],[11,76,2]]],
  [[46,41,40,39],[50,57,60,65],[[3,74,2],[6,69,3],[11,65,1]]],
  [[40,43,46,47],[50,55,58,65],[[0,67,3],[5,65,1],[6,64,3]]],
  [[33,40,43,37],[49,55,58,64],[[2,61,2],[5,64,1],[6,67,3],[11,61,1]]],
  [[38,45,48,45],[53,57,60,64],[[0,62,7],[9,65,1],[11,67,1]]],
  [[38,41,45,46],[53,59,62,69],[[0,69,3],[5,72,1],[6,71,5]]],
  [[43,46,50,49],[53,58,62,69],[[2,70,2],[6,74,2],[8,72,1],[9,69,3]]],
  [[36,40,43,40],[52,58,62,67],[[0,67,4],[6,64,2],[9,62,2]]],
  [[41,45,48,40],[52,57,60,67],[[0,60,4],[5,64,1],[6,65,2],[8,69,1],[9,72,3]]],
  [[40,43,46,40],[50,55,58,65],[[2,70,1],[3,67,3],[8,65,1],[9,64,3]]],
  [[33,40,43,37],[49,55,58,64],[[0,61,4],[6,64,3],[11,61,1]]],
  [[38,45,40,37],[53,57,60,64],[[0,62,7]]]
]
const pitch=n=>440*2**((n-69)/12)
const clamp=x=>Math.min(1,Math.max(0,x))
export function band(ac,dest){
  const gain=ac.createGain()
  gain.gain.value=1.14
  const air=ac.createConvolver()
  const ir=ac.createBuffer(2,Math.floor(ac.sampleRate*.85),ac.sampleRate)
  for(let k=0;k<2;k++){
    const data=ir.getChannelData(k)
    for(let j=0;j<data.length;j++)data[j]=(Math.random()*2-1)*(1-j/data.length)**3
  }
  air.buffer=ir
  const wet=ac.createGain()
  wet.gain.value=.18
  gain.connect(air);air.connect(wet);wet.connect(dest);gain.connect(dest)
  const voice=(a)=>ac.createPeriodicWave(new Float32Array(a.length),Float32Array.from(a))
  const bass=voice([0,1,.54,.26,.14,.12,.06,.026])
  const keys=voice([0,1,.27,.075,.021,0,.03])
  const vibes=voice([0,1,.045,.021,.13,0,0,0,.019])
  const strings=voice([0,1,.21,.18,.12,.06,.04,.01])
  const brush=ac.createBuffer(1,ac.sampleRate*.42,ac.sampleRate)
  const data=brush.getChannelData(0)
  for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
  function note(wave,f,vol,t,tail,pan=0,attack=.007,bend=1){
    const src=ac.createOscillator(),amp=ac.createGain(),space=ac.createStereoPanner()
    if(wave)src.setPeriodicWave(wave)
    space.pan.value=pan
    src.frequency.setValueAtTime(f*bend,t)
    if(bend!==1)src.frequency.exponentialRampToValueAtTime(f,t+Math.min(tail*.65,.096))
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(vol,t+attack)
    amp.gain.exponentialRampToValueAtTime(.00003,t+tail)
    src.connect(amp);amp.connect(space);space.connect(gain)
    src.start(t);src.stop(t+tail+.01)
  }
  function swish(t,f,vol,len,attack){
    const src=ac.createBufferSource(),hp=ac.createBiquadFilter(),amp=ac.createGain()
    src.buffer=brush
    hp.type='bandpass';hp.frequency.value=f;hp.Q.value=.76
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(vol,t+attack)
    amp.gain.exponentialRampToValueAtTime(.00001,t+len)
    src.connect(hp);hp.connect(amp);amp.connect(gain);src.start(t);src.stop(t+len+.01)
  }
  return function step(k,t,pressure,ending=''){
    // The two codas resolve to the same tonic, in major and minor.
    if(ending){
      const bright=ending==='win',bar=Math.floor(k/8),slot=k%8
      const chords=bright?[[38,54,57,62,66],[35,54,59,62,69],[31,55,59,62,66],[33,52,55,61,69]]:
        [[38,53,57,60,64],[34,53,57,62,65],[31,53,58,62,69],[33,52,55,61,64]]
      const [root,...chord]=chords[bar%4]
      const beat=bright?.258:.542
      if(slot===0 || (bright&&slot===4)){
        note(bass,pitch(root),.19,t,beat*5,-.07)
        chord.forEach((n,i)=>note(keys,pitch(n),.063,t+i*(bright?.025:.09),beat*9,-.2,.014))
      }
      if(bright){
        const fanfare=[62,66,69,74,null,73,74,78,81,null,78,74,73,null,69,null]
        const n=bar<2?fanfare[k]:slot%2===0?chord[slot/2]+12:null
        if(n){
          note(strings,pitch(n),.095,t,beat*2,.14,.045,.98)
          note(vibes,pitch(n),.083,t+.007,beat*3,.22)
        }
        if(slot%2===0)swish(t,3380,.063,.29,.005)
      }else{
        const n=[69,65,64,62,65,64,62,57][Math.floor(k/4)%8]
        if(slot===0||slot===4){
          note(strings,pitch(n),.048,t,beat*5,.14,.28)
          note(vibes,pitch(n),.053,t,beat*4,.24,.032)
        }
        if(slot===3||slot===7)note(keys,pitch(chord[slot===3?2:0]),.061,t,beat*4,-.4)
      }
      return beat
    }
    const m=Math.floor(k/12),slot=k%12,beat=Math.floor(slot/3)
    const [walk,chord,lead]=bars[m%bars.length]
    const heat=clamp((pressure-1)/5)
    const beatLen=60/(81+heat*39)
    const third=beatLen/3
    if(slot%3===0){
      const base=walk[beat]-(walk[beat]>46?12:0)
      note(bass,pitch(base),.179,t,beatLen*1.32,-.08,.009,1.026)
      swish(t,800,.037,.104,.003)
      swish(t+.005,beat%2===0?4900:3650,beat%2===0?.023:.058,.31,.017)
      if(heat>.46) {
        // Two low, unequal beats. Leave air between them and the card sound.
        note(null,58,.185*heat,t,.29,0,.012,1.93)
        note(null,76,.119*heat,t+.155,.21,0,.008,1.56)
        swish(t+.151,364,.098*heat,.14,.008)
      }
    }
    if(slot===5||slot===11||heat>.67&&slot%3===2)swish(t,6280,.034+heat*.025,.12,.007)
    if(slot===(m%2?2:0)||slot===(m%3?8:6))chord.forEach((n,i)=>{
      const offset=t+i*.013
      note(keys,pitch(n),.049*(1-.49*heat),offset,beatLen*2.7,-.28)
      note(null,pitch(n)*2.002,.009,offset,.34,-.38)
    })
    if(heat<.8 && (m<16 || m%4!==1)){
      for(const [start,n,len] of lead)if(start===slot){
        const f=pitch(n)
        note(vibes,f,.074*(1-.68*heat),t,third*(len+2.8),.25,.012)
        note(null,f*3.99,.012,t,.26,.38)
        if(m%32>=16)note(keys,f/2,.052,t+.022,third*(len+1.1),-.12)
      }
    }
    if(heat>.35 && (slot%3===2 || heat>.7&&slot%3===0)){
      note(strings,pitch(chord[(beat+(slot%3?2:0))%4]+12),heat*.045,t,third*1.62,.28,.018)
    }
    if(heat>.52 && slot%6===0){
      const tension=(heat-.52)/.48
      const high=pitch(chord[2]+12)
      for(const side of [-1,1]){
        note(strings,high+side*1.73,.039*tension,t,beatLen*3.16,side*.5,beatLen*1.68,.982)
      }
      note(strings,pitch(chord[0]-12),.048*tension,t,beatLen*3.3,-.12,beatLen*1.2)
    }
    return third
  }
}

export function startBand(ac,bus){
  const step=band(ac,bus)
  let k=0,at=ac.currentTime+.03,target=0,level=0,ending=''
  const update=()=>{
    if(ac.state!=='running')return
    if(at<ac.currentTime-.09)at=ac.currentTime+.02
    while(at<ac.currentTime+.15){
      level+=Math.min(.53,Math.max(-.8,target-level))
      at+=step(k++,at,level,ending)
    }
  }
  const clock=setInterval(update,48)
  update()
  return {
    pressure:n=>{target=n},
    ending:pose=>{if(pose!==ending){ending=pose;k=0;at=ac.currentTime+.08}},
    stop:()=>clearInterval(clock)
  }
}
