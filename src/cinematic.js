// Timings here are visual only. The arena's deterministic event loop owns every hit.
const TAU = Math.PI * 2
const {sin, cos, PI} = Math
const unit = v => Math.max(0,Math.min(1,v))
const smooth = x => unit(x)**2 * (3 - 2*unit(x))
const phaseColors = ['','#8cefe8','#d6adff','#ff9661']

function shine(c,size,color,aspect=1){
 c.save()
 c.scale(1,aspect)
 const halo=c.createRadialGradient(0,0,0,0,0,size)
 halo.addColorStop(0,'#fffbe4')
 halo.addColorStop(.24,color)
 halo.addColorStop(1,color+'00')
 c.fillStyle=halo
 c.fillRect(-size,-size,size*2,size*2)
 c.restore()
}

function diamond(c,x,w,h,fill){
 c.beginPath()
 c.moveTo(x-w,0)
 c.lineTo(x,-h)
 c.lineTo(x+w,0)
 c.lineTo(x,h)
 c.closePath()
 c.fillStyle=fill
 c.fill()
}

function arc(c,r,t,length,width,color){
 c.strokeStyle=color
 c.lineWidth=width
 c.beginPath()
 c.arc(0,0,r,t,t+length)
 c.stroke()
}

// Assembly drops into the stage before the first volley. The ring collapses
// toward the eye to distinguish this flourish from an expanding hazard.
export function summon(c,b,time){
 const q=unit(time/1.35), travel=1-(1-q)**3
 if(q===1)return
 const color=phaseColors[b.phase]
 c.save()
 c.translate(b.x,b.y)
 c.globalAlpha=.72*(1-smooth((q-.56)/.44))
 c.rotate(travel*1.96)
 const r=78+98*(1-travel)
 for(let i=0;i<12;i++){
  c.rotate(TAU/12)
  arc(c,r,0,.41,1.4,color)
  arc(c,r+5,.08,.25,1,'#ffedd2')
  diamond(c,r,11,2.8,color)
 }
 for(let i=0;i<24;i++){
  c.rotate(TAU/24)
  const u=unit((q-(i%7)*.04)/.63)
  const p=50+(1-u)**2*(110+(i%5)*20)
  diamond(c,p,(1-u)*18+3,1.3,color)
 }
 c.restore()
}

// Link feedback is a short arc to the affected entity. No added hitbox.
export function link(c,event){
 const {x,y,ox,oy,age}=event
 const q=unit(age/.55)
 if(q===1)return
 c.save()
 c.translate(ox,oy)
 const dx=x-ox,dy=y-oy,length=Math.hypot(dx,dy)
 c.rotate(Math.atan2(dy,dx))
 const travel=unit(q*3.4)
 c.globalAlpha=1-smooth((q-.31)/.62)
 c.globalCompositeOperation='lighter'
 const curve=Math.min(78,length*.23)
 for(const side of [-1,1]){
  c.beginPath()
  const start=unit((q-.24)*1.8)
  for(let i=0;i<=24;i++){
   const u=start+(travel-start)*i/24
   const y=sin(u*PI)*curve*side
   c.lineTo(u*length,y)
  }
  c.lineWidth=side===1?1.7:1
  c.strokeStyle=side===1?'#fcce7d':'#5effff'
  c.stroke()
  c.save()
  c.translate(travel*length,sin(travel*PI)*curve*side)
  shine(c,12,'#ffd392')
  c.restore()
 }
 c.translate(length,0)
 c.rotate(q*1.6)
 for(let i=0;i<6;i++){
  c.rotate(TAU/6)
  diamond(c,46+q*62,7,2,'#ffdc99')
 }
 c.restore()
}

// Counterblow and the fatal disassembly share a crack pattern. No bitmap
// morphing: actor plates independently split around the core in actors.js.
export function fracture(c,x,y,age,phase,death=false){
 const q=unit(age/(death?.95:.5))
 if(q>=1)return
 const ink=death?phaseColors[phase]:'#56f5fa'
 const p=unit((q-(death?.14:0))/(death?.86:1))
 const spread=1-(1-p)**3
 const length=death?214:102
 c.save()
 c.translate(x,y)
 c.globalAlpha=1-smooth((p-.18)/.77)
 c.rotate(death?-.39:.34)
 c.globalCompositeOperation='lighter'
 if(p<=.6){
  const k=1-smooth(p/.6)
  c.save()
  c.globalAlpha*=k*(death?smooth(q/.16):1)
  shine(c,74+spread*30,ink,.74)
  shine(c,90+spread*length,ink,.055)
  diamond(c,0,length*.75+spread*65,2,'#fff9da')
  c.rotate(PI/2)
  diamond(c,0,60,2.8,ink)
  c.restore()
 }
 if(p>0){
  const count=death?28:12
  for(let i=0;i<count;i++){
   c.rotate(TAU/count)
   const du=sin(i*14.69+8)*.24
   const r=17+spread*length*(.8+du)
   c.save()
   c.translate(r,28*du*spread)
   c.rotate(du*p*11)
   diamond(c,0,3+(1-p)*(i%4+1)*3.8,1.3+i%3,ink)
   if(death)diamond(c,20+du*40,2.4,1.4,'#ffed9a')
   c.restore()
   if(i%4===0)arc(c,r*.83,0,.4,1.2,ink)
  }
 }
 c.restore()
}
