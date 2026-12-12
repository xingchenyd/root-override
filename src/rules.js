// Closed vocabulary shared by the simulator, the planner, and the rule editor.
export const triggers = {bar:'穿过生命线', edge:'踏入外圈', dash:'冲刺结束', still:'原地停留', trace:'触碰残轨', core:'闯入中枢', fire:'发射弹幕'}
export const effects = {burn:'生命削减', slow:'重力过载', bolt:'延迟雷击', heal:'生命修复'}
export const tactics = {fan:'扇形封锁', nova:'螺旋脉冲', track:'追踪狙击'}
export const targets = {player:'玩家', both:'双方', boss:'管理员'}
export const hints = {
  bar:'躲开红线两端之间的实心血格。诱使冲锋穿线。',
  edge:'外圈亮起时退回内部。引它冲到边界。',
  dash:'冲刺落地会触发。等它锁定冲锋再改写。',
  still:'停留 0.8 秒触发。它冲锋后也会停下。',
  trace:'避开脚下留下的残轨。诱它冲过残轨。',
  core:'避开中心红环。站到环对面，诱它冲入。',
  fire:'下一次弹幕将由管理员自己承担代价。'
}
export const edits = [
 {name:'扩大对象',action:'双方',tag:'SCOPE',desc:'双方都受约束。等冲锋锁定后改写，让它来不及转向。'},
 {name:'反转结果',action:'生命修复',tag:'EFFECT',desc:'你触发这条规则时回复 2 点生命。仅生效一次。'},
 {name:'注入条款',action:'发射弹幕',tag:'INJECT',desc:'消耗 2 枚密钥。改为管理员发射弹幕时反噬自身。'}
]
export const hazardKeys=Object.keys(triggers).slice(0,-1), kindKeys=Object.keys(effects).slice(0,-1), planKeys=Object.keys(tactics)
export function checkPlan(v,allowed=hazardKeys){
  if(!v||typeof v!=='object'||Object.keys(v).sort().join(',')!=='effect,tactic,trigger')return false
  return hazardKeys.includes(v.trigger)&&allowed.includes(v.trigger)&&kindKeys.includes(v.effect)&&planKeys.includes(v.tactic)
}
export function compile(plan,edit=null){
  if(!checkPlan(plan)||![null,0,1,2].includes(edit))throw Error('Invalid rule')
  let {trigger,effect,tactic}=plan, target='player'
  if(edit===0)target='both'
  if(edit===1)effect='heal'
  if(edit===2){trigger='fire';target='boss'}
  const subject=targets[target],when=triggers[trigger],result=effects[effect]
  return Object.freeze({trigger,effect,target,tactic,edit,when,subject,result,text:subject+' · '+when+' → '+result,
    match(who,event){ return (who==='player'||who==='boss')&&(who===target||target==='both')&&event===trigger }
  })
}
export const toPct=v=>Math.round(v*100)+'%'
export function observe(rows) {
  const n=Math.max(1,rows.length)
  const count=k=>rows.reduce((v,r)=>v+Number(r[k]),0)
  const ratio=k=>Math.round(100*count(k)/n)/100
  return {edge:ratio('edge'),still:ratio('still'),core:ratio('core'),dash:count('dash'),trace:ratio('trace'),bar:count('bar')}
}
export function evidence(s){
  return {edge:'贴边 '+toPct(s.edge), still:'静止 '+toPct(s.still),core:'占据中枢 '+toPct(s.core),dash:'冲刺 '+s.dash+' 次',trace:'高速移动 '+toPct(s.trace),bar:'穿越中线 '+s.bar+' 次'}
}
export function rank(s,m){
  const w={dash:s.dash*.54,bar:s.bar*.55+0.12,still:s.still*2.2,core:s.core*1.85,edge:s.edge*2,trace:s.trace*.75}
  return Object.keys(w).map(k=>({k,score:w[k]+(m[k]||0)*.18})).sort((a,b)=>b.score-a.score)
}
export function shortlist(state){
  if(state.first)return ['bar']
  const a=rank(state.stats,state.memory).map(r=>r.k).filter(k=>k!==state.previous&&k!==state.mind?.trap)
  return a.slice(0,4)
}
export function availableTactics(state){
  // Do not reuse the failing approach, even if the prior trigger was
  // already ineligible under the ordinary no-repeat rule.
  if(state.first||!state.mind)return planKeys
  return planKeys.filter(k=>k!==state.mind.lostTactic)
}
export function localPlan(state,rng){
  const l=shortlist(state),s=state.stats
  const trigger=l.length>1&&rng()<.18?l[1]:l[0]
  const options=availableTactics(state)
  const preferred=s.still>.45?'track':s.edge>.38?'fan':null
  const tactic=options.includes(preferred)?preferred:options[Math.floor(rng()*options.length)]
  const effect=state.first?'burn':(s.dash>1&&state.mind?.trap!=='dash'&&rng()<.6?'slow':kindKeys[Math.floor(rng()*3)])
  return {trigger,effect,tactic}
}
export function seeded(seed) {
  let a=seed>>>0
  return ()=>{a=(a+0x6d2b79f5)|0;let t=Math.imul(a^a>>>15,1|a);t=(t+Math.imul(t^t>>>7,61|t))^t;return ((t^t>>>14)>>>0)/4294967296}
}
export const perks=[
  {id:'cache',name:'镜像缓存',desc:'每次扩大对象后的首次反噬回复 1 点生命。',glyph:'heart'},
  {id:'drift',name:'相位跃迁',desc:'冲刺冷却缩短 32%，无敌时间延长。',glyph:'dash'},
  {id:'amp',name:'数据过载',desc:'自动射击伤害提升 40%。',glyph:'bolt'},
  {id:'key',name:'密钥复制',desc:'立即获得 2 枚密钥，可直接注入一条反制规则。',glyph:'code'}
]
