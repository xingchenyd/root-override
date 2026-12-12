// These action names are also the complete vocabulary of the local model.
const roles = Object.freeze({
  street: Object.freeze(['relay', 'steal', 'decoy', 'plate']),
  root: Object.freeze(['gate', 'fast', 'slow', 'link', 'bait'])
})
const wires = new Set(['none', ...['echo', 'plate', 'camera', 'key'].flatMap(
  source => ['relay', 'fast', 'slow', 'gate'].map(action => source + ':' + action)
)])

export function validInput(s) {
  const range = (n, max) => Number.isFinite(n) && n >= 0 && n <= max
  return !!s && (s.role === 'root' || s.role === 'street') &&
    (s.route === 'free' || s.route === 'archive') && range(s.seconds, 100) &&
    range(s.distance, 2500) && range(s.steals, 999) && range(s.echoes, 999) &&
    wires.has(s.wire) &&
    Array.isArray(s.choices) && s.choices.length > 0 &&
    s.choices.length <= roles[s.role].length && s.choices.every(k => roles[s.role].includes(k)) &&
    new Set(s.choices).size === s.choices.length
}

// Second steps are intentions, not queued inputs. A successful steal/bait
// swaps the seat. The simulation must check actual ownership before execution.
export function followUps(role, first, route) {
  const next = (first === 'steal' || first === 'relay') ? 'root' : first === 'bait' ? 'street' : role
  // No immediate speed reversals, repeated track switches or round-trip swaps.
  const excluded = new Set([first])
  if (first === 'steal') excluded.add('bait')
  if (first === 'relay') return ['gate','fast']
  if (first === 'bait') excluded.add('steal')
  if (first === 'relay' || first === 'plate') {
    excluded.add('relay')
    excluded.add('plate')
  }
  if (first === 'fast') excluded.add('slow')
  if (first === 'slow') excluded.add('fast')
  if (route && (first === 'gate' || first === 'steal')) {
    excluded.add(route === 'archive' ? 'slow' : 'fast')
  }
  return roles[next].filter(k => !excluded.has(k))
}

function local() {
  const { protocol, hostname } = globalThis.location || {}
  return (protocol === 'http:' || protocol === 'https:') &&
    (hostname === '127.0.0.1' || hostname === 'localhost')
}

export class Brain {
  ready = false

  async ping() {
    if (!local()) return this.ready = false
    try {
      const r = await fetch('/api/status', {
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(1800)
      })
      this.ready = r.ok && (await r.json()).ready === true
    } catch {
      this.ready = false
    }
    return this.ready
  }

  async plan(input) {
    if (!local() || !validInput(input)) return null
    const { role, route } = input
    const choices = input.choices.slice()
    try {
      const r = await fetch('/api/plan', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input), redirect: 'error', signal: AbortSignal.timeout(4900)
      })
      if (!r.ok) {
        if (r.status === 503) this.ready = false
        return null
      }
      const { first, second, ms } = await r.json()
      if (!choices.includes(first) || !followUps(role, first, route).includes(second) ||
          !Number.isFinite(ms) || ms < 0) return null
      this.ready = true
      return { first, second, ms }
    } catch {
      return null
    }
  }
}
