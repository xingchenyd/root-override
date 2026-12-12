import {W,H,X,Y,dist} from '../src/game.js'
// Deterministic input-only player. It steers into bait positions, then dodges
// perpendicular to the committed line. No edits to actors, timers or health.
export function drive(g, dt, rescue=false) {
  const {p, b, rule, field} = g
  if (g.mode === 'upgrade') {
    const priority = ['cache', 'amp', 'drift', 'key']
    const i = priority.map(id => g.offers.findIndex(u => u.id === id)).find(i => i !== -1)
    g.selectPerk(i ?? 0)
    if (rescue) g.configureLink({event:'dodge', effect:'mend'})
    return
  }
  const useKey = g.canEdit && g.canInject &&
    (rule.plan.effect === 'bolt' || field.key === 'trace' || p.hp < p.max * .5)
  if (g.canEdit && (g.locked || useKey)) {
    g.toggleEdit()
    g.edit(useKey ? 2 : 0)
    if (g.canLock && field.key !== 'trace') g.pin()
  }
  let x = X + W * .3125 * Math.cos(g.t * .73), y = Y + 185 * Math.sin(g.t * .73)
  if (rule && !g.locked && rule.code.target !== 'boss' && b.stun <= 0) {
    if (field.key === 'bar') {
      x = 2 * field.x - b.x
      y = 2 * field.y - b.y
    } else if (field.key === 'core') {
      x = X + (X - b.x) * .55
      y = Y + (Y - b.y) * .55
    } else if (field.key === 'trace') {
      x = field.trail.at(-1).x
      y = field.trail.at(-1).y
    } else if (field.key === 'edge') {
      x = p.x
      y = p.y < Y ? .18 * H : .82 * H
    }
  }
  if (g.locked) {
    const {from, to, remaining} = g.lastAim
    const [vx, vy] = [to.x - from.x, to.y - from.y]
    const sign = (X - p.x) * vy - (Y - p.y) * vx >= 0 ? 1 : -1
    x = p.x + sign * vy
    y = p.y - sign * vx
    if (remaining < .32 && !p.cd) g.dash(x - p.x, y - p.y)
  }
  if (dist(p, {x, y}) < 6) g.step(dt)
  else g.step(dt, x - p.x, y - p.y)
}
