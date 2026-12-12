// The director sees only completed decisions and a snapshot of observed motion.
// Keep recognition separate from the long-lived per-trigger reward in rules.js.
const habits = {
  dash:  {min:2,   name:'冲刺',     line:'又想骗我冲锋？先接住弹幕。'},
  bar:   {min:2,   name:'穿越中线', line:'又在穿中线？这次我先开火。'},
  edge:  {min:.55, name:'贴边',     line:'又在贴边？先接住弹幕。'},
  core:  {min:.55, name:'占据中枢', line:'还想引我入圈？先接住弹幕。'},
  still: {min:.55, name:'静止',     line:'等我冲过去？那就再等等。'},
  trace: {min:.82, name:'高速移动', line:'还在铺路？我先用弹幕探路。'}
}

export function readIntent(history, stats, previous) {
  // Each confirmed incident may justify one change of approach. A newer
  // failed trap, or a reaction already taken, retires older evidence.
  const retired = new Set()
  let best = null
  let top = 0
  for (let age = 0; age < Math.min(4, history.length); age++) {
    const rec = history.at(-1 - age)
    const trap = rec.plan.trigger
    if (rec.input.mind) retired.add(rec.input.mind.trap)
    if (rec.input.first || !Object.hasOwn(habits,trap) || retired.has(trap)) continue
    retired.add(trap)
    if (rec.edit !== 0 || !rec.locked || !(rec.counters > 0)) continue
    const before = rec.input.stats[trap], now = stats[trap]
    const {min,name,line} = habits[trap]
    if (!(before >= min && now >= min)) continue
    // When several traps recur, prefer a recent match backed by similar
    // evidence in both windows. Multiple hits of one rule count only once.
    const similarity = Math.min(before,now) / Math.max(before,now)
    const score = similarity * .82 ** age
    if (score <= top) continue
    top = score
    const show = v => min >= 1 ? v + '次' : Math.round(v * 100) + '%'
    const note = '#' + rec.n + ' 锁定改写后反噬，' + name + '再现（' + show(before) + ' → ' + show(now) + '），先弹幕后冲锋'
    best = {trap, lostTactic:rec.plan.tactic, prior:rec.n, immediate:trap===previous,
      before, now, line:'「' + line + '」', note}
  }
  return best
}
