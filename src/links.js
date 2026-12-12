// Two independent clauses share an event boundary: an observed action arms a
// player-owned mark. A real recoil (never a predicted hit) may consume it.
// Effects return data, never more trigger events. This bounds the chain to one hop.
export const events = Object.freeze({
  dodge: Object.freeze({name:'锁定时冲刺', seconds:3.5, scale:1}),
  perfect: Object.freeze({name:'极限闪避', seconds:7, scale:2}),
  freeze: Object.freeze({name:'拾取暂停键', seconds:11, scale:2}),
  paradox: Object.freeze({name:'触发悖论', seconds:9, scale:2}),
})
export const outputs = Object.freeze({surge:'超载',mend:'修复',seal:'封锁'})
export const inputsFor = phase => [2,3].includes(phase) ? ['dodge','perfect',phase===2?'freeze':'paradox'] : []
export function compileLink(plan,phase){
  if(!plan||typeof plan!=='object'||Array.isArray(plan)||Reflect.ownKeys(plan).length!==2)throw Error('Invalid link')
  const event=Object.getOwnPropertyDescriptor(plan,'event')?.value
  const effect=Object.getOwnPropertyDescriptor(plan,'effect')?.value
  if(!inputsFor(phase).includes(event)||typeof effect!=='string'||!Object.hasOwn(outputs,effect))throw Error('Invalid link')
  const {name,seconds,scale}=events[event]
  const damage=effect==='surge'?22*scale:0
  const health=effect==='mend'?scale:0
  const stun=effect==='seal'?scale+1:0
  const reward=damage?'额外造成 '+damage+' 点伤害':health?'恢复 '+health+' 点生命':'延长破防 '+stun+' 秒'
  const caption=damage?'连锁  −'+damage:health?'连锁  +'+health+' 生命':'封锁  +'+stun+'s'
  return Object.freeze({event,effect,seconds,name,damage,health,stun,reward,caption,
    title:name+' → '+outputs[effect],
    text:name+'后 '+seconds+' 秒内反噬，'+reward+'。'})
}
export class Link{
  constructor(plan,phase){
    this.rule=compileLink(plan,phase)
    this.until=-1
    this.at=-1
    this.used=0
  }
  ready(now){return Number.isFinite(now)&&this.at>=0&&now>=this.at&&this.until>=now}
  mark(event,now){
    if(event!==this.rule.event||!Number.isFinite(now)||now<0||now<this.at)return false
    this.at=now;this.until=now+this.rule.seconds
    return true
  }
  consume(record,now){
    if(!this.ready(now)||!Number.isSafeInteger(record?.n)||record.n<=0||record.link||record.n<=this.used)return null
    record.link={event:this.rule.event,effect:this.rule.effect,at:this.at,hit:now,text:this.rule.text}
    this.used=record.n;this.until=-1
    return this.rule
  }
}
