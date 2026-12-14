import { PointLight, Vector3 } from 'three'
import { numbers } from '../scoring.mjs'

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
const ramp=n=>{n=clamp(n);return n*n*(3-2*n)}
const pulse=(s,width)=>Math.exp(-((s/width)**2))

// All movement happens in camera space before projecting the seat labels.
// No artificial hold, no look-ahead at the next card or at the final score.
export class Lens {
  constructor(stage,reduce){
    this.stage=stage;this.reduce=reduce
    this.auto=localStorage.getItem('seven.lens')!=='off'
    this.axis=new Vector3()
    if(stage.room){
      this.light=new PointLight(0xffcc87,0,8)
      stage.room.add(this.light)
    }
    this.reset()
    addEventListener('pointerdown',e=>{
      if(stage.mode!=='play'||stage.flat||e.button!==0||!e.isPrimary||stage.hover>=0||
          e.target.closest('button,a,nav,input,.panel,.results,#rehearsal')||document.querySelector('#shade.shown'))return
      this.drag={x:e.clientX,y:e.clientY,pid:e.pointerId,baseX:this.yaw,baseY:this.pitch}
    })
    addEventListener('pointermove',e=>{
      const d=this.drag
      if(!d||e.pointerId!==d.pid)return
      const dx=d.x-e.clientX,dy=e.clientY-d.y
      if(Math.abs(dx)+Math.abs(dy)<5&&!d.moved)return
      d.moved=true
      this.pan=clamp(d.baseX+dx/innerWidth*.9,-.36,.36)
      this.tilt=clamp(d.baseY+dy/innerHeight*.63,-.145,.145)
      this.hand=Infinity
    })
    const end=e=>{
      if(this.drag?.pid!==e.pointerId)return
      if(this.drag.moved)this.hand=performance.now()+2300
      this.drag=null
    }
    addEventListener('pointerup',end)
    addEventListener('pointercancel',end)
    addEventListener('blur',()=>this.home())
  }
  home(){
    this.hand=0;this.pan=this.tilt=0;this.drag=null
  }
  reset(){
    this.home()
    this.seq=null;this.id=this.pin=this.tapId=null
    this.wait=this.zoom=this.yaw=this.pitch=this.lean=this.last=0
    this.onTurn=false;this.until=this.tapAt=-10000
    this.order=[]
    if(this.light)this.light.intensity=0
  }
  toggle(){
    this.auto=!this.auto
    localStorage.setItem('seven.lens',this.auto?'on':'off')
    this.home()
  }
  focus(id){
    this.pin=id
    this.home()
  }
  hunt(on){
    this.light?.color.setHex(on?0xff7134:0xffcc87)
  }
  state(roster,me,actor,pin,seq){
    this.me=me;this.pin=pin
    const i=roster.findIndex(p=>p.id===me)
    this.order=roster.slice(i+1).concat(roster.slice(0,i))
    if(!actor){this.wait=0;return}
    if(this.seq!==seq || this.id!==actor.id){
      this.wait=performance.now()
      this.until=0
      if(actor.id===me)this.home()
    }
    this.onTurn=actor.id===me
    this.id=actor.id;this.seq=seq
  }
  action(id,kind){
    if(id!==this.id)this.until=0
    this.id=id
    this.onTurn=id===this.me
    if(kind==='three'||kind==='six')this.until=performance.now()+4200
  }
  react(id,kind){
    if(id!==this.me){
      for(const [i,p] of this.order.entries()){
        if(p.id!==id)this.stage.react(p.id,kind==='seven'?4:i%2?2:6)
      }
    }
  }
  tap(id,actor){
    this.tapAt=performance.now();this.tapId=id;this.tapTarget=actor
  }
  camera(stage,t){
    const {camera,people,w,h}=stage,dt=clamp((t-this.last)/1000,.001,.05)
    this.last=t
    const manual=t<this.hand
    const paused=!!document.querySelector('#shade.shown,.results,#rehearsal')
    const focus=this.pin||this.id
    const idx=this.order.findIndex(p=>p.id===focus)
    const target=people[idx],p=this.order[idx]
    const age=this.wait?(t-this.wait)/1000:0
    const idle=this.wait?ramp((age-.8)/1.95):0
    const edge=p && numbers(p).length===6
    const crowded=people.length>=5
    const hot=t<this.until||edge&&idle>.2&&!crowded
    const active=this.auto && !paused && !this.reduce.matches && !this.onTurn && target && !manual
    const narrow=w<=h
    const position=target?.obj.position
    const free=manual && !paused
    // A single, bounded push for a run. Never reframe between its three cards.
    const punch=active&&!target.compact?(hot?1:this.pin ? .63 : 0):0
    const attending=active&&!target.compact?clamp(idle*.82+(this.wait?0:.36)):0
    const zoom=punch*(narrow?.56:1)
    const dx=position?Math.atan2(position.x-camera.position.x,camera.position.z-position.z):0
    const shift=narrow?Math.min(1,w/h):1
    const yaw=free?this.pan*shift:dx*((crowded ? .025 : .071)*attending+.77*zoom)
    const pitch=free?this.tilt:.024*attending+.13*zoom
    const damping=free?17:this.onTurn?11:4.1
    const ease=1-Math.exp(-dt*damping)
    this.yaw+=(yaw-this.yaw)*ease
    this.pitch+=(pitch-this.pitch)*ease
    this.zoom+=(zoom-this.zoom)*ease
    this.lean+=((active?attending:0)-this.lean)*ease
    if(this.reduce.matches&&!free){this.yaw=this.pitch=this.zoom=this.lean=0}
    this.target=idx
    this.age=age
    camera.rotateY(-this.yaw)
    camera.rotateX(this.pitch)
    // Keep the horizon level when turning toward a seat at the edge.
    camera.lookAt(this.axis.set(0,0,-1).applyQuaternion(camera.quaternion).add(camera.position))
    camera.translateZ(-this.lean*.33-this.zoom*.46)
    const fov=43-this.zoom*13.6+this.lean*(crowded?1.24:-1.28)
    if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
    // Fit the outer two projected nameplates, including the extra parallax
    // from the pointer. A deliberate close-up may leave the other seats offscreen.
    this.wide=!free && this.zoom<.05 && !target?.compact
    if(this.wide && people.length && !people[0].compact){
      camera.updateMatrixWorld()
      const edgeX=person=>Math.abs(this.axis.copy(person.obj.position).setY(-.04).project(camera).x)
      const span=Math.max(edgeX(people[0]),edgeX(people.at(-1)))
      const safe=narrow?.72:crowded?.867:.825
      if(span>safe){
        camera.fov=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*span/safe)
        camera.updateProjectionMatrix()
      }
    }
    if(target&&!target.compact){
      this.axis.copy(position)
      this.axis.y+=2.7
      this.axis.z+=2.4
      this.light.position.lerp(this.axis,ease)
    }
    this.light.intensity+=((active&&!target.compact?7+this.zoom*8:0)-this.light.intensity)*ease
  }
  pose(p,i,tag,t){
    const leader=this.target,self=i===leader,other=this.order[i]
    const fade=1-ramp((this.zoom-.13)/.62)
    const left=parseFloat(tag.style.left), top=parseFloat(tag.style.top)
    const margin=this.stage.narrow?11:7
    const cropped=!this.wide && (left<margin-1||left>101-margin||top<11||top>52||(!self&&fade<.08))
    tag.style.visibility=cropped?'hidden':''
    tag.style.opacity=self?'':String(fade)
    if(this.reduce.matches)return
    // Gaze passes around the table with slightly staggered reactions.
    const look=leader>=0&&!self?Math.sign(leader-i)*.37:0
    const s=this.age
    const listen=this.wait?ramp((s-.58-i*.18)/.7):1
    const glance=listen*(.84+.16*Math.sin(t*.0024+i*.75))
    const dt=clamp((t-(p.prevPose||t))/1000,0,.08)
    p.prevPose=t
    p.gaze=(p.gaze||0)+(look*glance-(p.gaze||0))*(1-Math.exp(-dt*4.6))
    const pause=self&&this.wait?ramp((s-.85)/1.3):0
    const beat=s%6.5
    const inspect=pause*(pulse(beat-2.5,.72)+pulse(beat-5.61,.48))
    const glanceBack=pause*pulse(beat-4.15,.51)
    const ms=t-this.tapAt
    const rap=other?.id===this.tapId?pulse(ms-42,44)+pulse(ms-202,47):0
    const startled=other?.id===this.tapTarget?pulse(ms-320,160):0
    const impatient=!self&&s>3?pulse((s+i*1.83)%7-4.33,.68):0
    p.head.rotation.y+=p.gaze+.29*glanceBack*(i%2?1:-1)
    p.head.rotation.x+=inspect*.19+impatient*.095-startled*.16
    p.head.rotation.z+=.088*glanceBack+.079*impatient
    p.paw.rotation.x-=inspect*.29+glanceBack*.13-rap*.31
    p.paw.rotation.z+=inspect*.11+glanceBack*.17-rap*.072
    p.obj.rotateX(inspect*.043-startled*.058-rap*.054)
  }
}
