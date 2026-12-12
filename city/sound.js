// 终列 / Last Service · original Web Audio score in F# minor.
// Both playable perspectives share a transport. Changing seats changes the
// instrumentation immediately but keeps the chord, tempo and next downbeat.
const bpm = {menu: 78, street: 106, root: 106, final: 106, win: 84, loss: 68, paused: 0}
const live = s => s === 'street' || s === 'root' || s === 'final'
const freq = n => 440 * 2 ** ((n - 69) / 12)
const voices = {
  glass: [0, 1, .07, .28, .04, .09, 0, .025],
  velvet: [0, 1, .49, .19, .21, .06, .04, .02],
  iron: [0, 1, .45, .32, .23, .19, .14, .1, .085, .08, .055, .05, .034],
  carrier: [0, 1, .04, .09, 0, .047, .05, .01, .077]
}
// Root, low seventh/ninth voicing and a high common tone.
const harmony = [
  [30, 49, 56, 57, 64], [38, 50, 54, 57, 64], [33, 49, 52, 59, 64],
  [40, 47, 54, 56, 62], [35, 50, 54, 57, 61], [37, 47, 52, 56, 64],
  [38, 49, 54, 57, 61], [37, 49, 53, 59, 66], [42, 49, 54, 57, 61],
  [33, 49, 52, 57, 61], [40, 47, 52, 56, 64]
]
const changes = [0,1,2,3, 0,4,6,7, 1,3,8,5, 4,1,3,7, 0,6,2,5, 4,6,8,7, 1,3,0,0, 4,6,3,7]
// The station chime returns in every perspective. Units are sixteenths.
const motif = [
  [[0,73,5],[6,68,3],[10,69,4],[14,64,6]],
  [[5,62,2],[7,64,6]], [[0,64,3],[3,71,4],[9,73,6]],
  [[2,68,2],[5,66,8]], [[1,69,5],[7,71,3],[10,73,7]],
  [[7,66,4],[12,61,3]], [[0,64,5],[6,66,5],[12,69,3]], [[3,68,5],[9,65,5]]
]
const gap = {hover:.09, click:.05, stamp:.18, wire:.11, land:.12, dash:.11,
  deny:.24, echo:.34, train:2.5, flip:.23, steal:.3, lose:.3, win:.6, loss:.6, tick:.3}

export class CitySound {
  constructor() {
    this.mode = 'menu'
    this.muted = false
    this.last = new Map()
    this.visibility = () => this._sync()
  }
  // Call in a pointer/key event. No sound hardware or buffers before that.
  unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio || globalThis.document?.hidden) return
    if (!this.ctx || this.ctx.state === 'closed') {
      try { this.ctx = new Audio({latencyHint:'interactive'}) } catch { return }
      this._mixer()
      globalThis.document?.addEventListener('visibilitychange', this.visibility)
    }
    this._sync()
  }
  mute(value) {
    this.muted = !!value
    this._sync()
  }
  stop() {
    clearInterval(this.timer)
    this.timer = null
    globalThis.document?.removeEventListener('visibilitychange', this.visibility)
    const c = this.ctx
    if (!c) return
    this.output.gain.setTargetAtTime(0, c.currentTime, .009)
    setTimeout(() => { if (c.state !== 'closed') c.close().catch(() => {}) }, 88)
    this.ctx = this.score = this.noise = this.waves = null
    this.ambience = this.output = this.duck = this.effects = this.pan = null
    this.sides = this.tone = null
    this.last.clear()
    this.tick = 0
  }
  _sync() {
    const c = this.ctx
    if (!c || c.state === 'closed') return
    if (globalThis.document?.hidden || this.muted) {
      this.output.gain.setTargetAtTime(0, c.currentTime, .009)
      clearInterval(this.timer)
      this.timer = null
      if (globalThis.document?.hidden && c.state === 'running') c.suspend().catch(() => {})
      return
    }
    if (c.state !== 'running') c.resume().catch(() => {})
    if (this.timer) return
    this.output.gain.setTargetAtTime(.86, c.currentTime, .028)
    this.next = c.currentTime + .025
    const queue = () => {
      if (!bpm[this.mode] || c.state !== 'running') return
      const now = c.currentTime
      if (this.next < now) this.next = now + .012
      const dt = 15 / bpm[this.mode]
      while (this.next < now + .15) {
        this._beat(this.tick++, this.next, dt)
        this.next += dt
      }
    }
    this.timer = setInterval(queue, 42)
    queue()
  }
  scene(name) {
    if (!Object.hasOwn(bpm, name) || name === this.mode) return
    const before = this.mode
    this.mode = name
    if (name === 'paused') this.frozen = before
    const keep = live(name) && live(before)
    if (!keep && name !== 'paused' && !(before === 'paused' && live(this.frozen) && live(name))) this.tick = 0
    if (!this.ctx) return
    if (!keep) this._track()
    this._perspective()
  }
  _gain(out, value) {
    const g = this.ctx.createGain()
    g.gain.value = value
    g.connect(out)
    return g
  }
  _filter(out, type, cutoff, q = .66) {
    const f = this.ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = cutoff
    f.Q.value = q
    f.connect(out)
    return f
  }
  _pan(out, side) {
    if (!this.ctx.createStereoPanner) return out
    const p = this.ctx.createStereoPanner()
    p.pan.value = side
    p.connect(out)
    return p
  }
  _mixer() {
    const c = this.ctx
    this.output = this._gain(c.destination, 0)
    const dynamics = c.createDynamicsCompressor()
    dynamics.threshold.value = -14
    dynamics.knee.value = 9
    dynamics.ratio.value = 4
    dynamics.attack.value = .004
    dynamics.release.value = .18
    dynamics.connect(this.output)
    this.duck = this._gain(dynamics,1)
    this.effects = this._gain(dynamics,.94)
    this.pan = [-.78, .78].map(p => this._pan(this.effects,p))
    this.waves = {}
    for (const [name, partials] of Object.entries(voices)) {
      this.waves[name] = c.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials))
    }
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
    const samples = this.noise.getChannelData(0)
    let seed = 65701
    for (let i=0; i<samples.length; ++i) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      samples[i] = seed / 2147483648 - 1
    }
    this.skip = 0
    // City wash and fine rain. Incommensurate playback rates avoid a short loop.
    this.ambience = this._gain(this.duck, 0)
    ;[.72, -.72].forEach((side, i) => {
      const n = c.createBufferSource()
      n.buffer = this.noise
      n.loop = true
      n.playbackRate.value = i ? .893 : 1.046
      const rain = this._pan(this.ambience,side)
      n.connect(this._filter(rain,'bandpass',3900 + i*990,.98))
      n.connect(this._filter(this._gain(rain,2.9),'lowpass',420))
      n.start(0, i)
    })
    this.tick ??= 0
    this._track()
    this._perspective()
  }
  _track() {
    const c = this.ctx
    const old = this.score
    if (old) {
      old.gain.setTargetAtTime(0,c.currentTime,.038)
      setTimeout(() => old.disconnect(), 440)
    }
    this.score = this._gain(this.duck, 0)
    this.tone = this._filter(this.score,'lowpass',4400)
    const keys = this._gain(this.tone,1)
    this.sides = [-.48, .48].map((side,i) => {
      const d = c.createDelay(2)
      d.delayTime.value = (i ? 5 : 3) * 15 / (bpm[this.mode] || 90)
      keys.connect(d)
      d.connect(this._filter(this._gain(this._pan(this.tone,-side),i ? .14 : .22),'lowpass',i ? 1550 : 2300))
      return this._pan(keys,side)
    })
    this.next = c.currentTime + .019
  }
  _perspective() {
    const now = this.ctx.currentTime
    const air = this.mode === 'root', paused = this.mode === 'paused'
    this.ambience.gain.setTargetAtTime(air ? .009 : paused ? .014 : .032, now, .22)
    this.score.gain.setTargetAtTime(paused ? 0 : .78, now, .07)
    this.tone.frequency.setTargetAtTime(air ? 6600 : live(this.mode) ? 2450 : 3450, now, .22)
  }
  // A single envelope owns each source. Detuning and sweeps end at silence.
  _voice(out, t, type, start, end, gain, len, attack=.005, hold=0) {
    const c = this.ctx, noise = type === 'air'
    const v = noise ? c.createBufferSource() : c.createOscillator()
    const amp = this._gain(out,0)
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(gain,t+attack)
    if (hold > attack) amp.gain.linearRampToValueAtTime(gain * .76,t+hold)
    amp.gain.exponentialRampToValueAtTime(.00002,t+len)
    let pitch
    if (noise) {
      v.buffer = this.noise
      v.loop = true
      const tone = this._filter(amp,'bandpass',start,1.38)
      pitch = tone.frequency
      v.connect(tone)
    } else {
      if (this.waves[type]) v.setPeriodicWave(this.waves[type])
      else v.type = type
      pitch = v.frequency
      v.connect(amp)
    }
    pitch.setValueAtTime(start,t)
    if (end !== start) pitch.exponentialRampToValueAtTime(end,t+len)
    if (noise) v.start(t, this.skip = (this.skip + .283) % 3)
    else v.start(t)
    v.stop(t+len+.01)
  }
  _beat(tick,t,d) {
    const m = this.mode, run = live(m), root = m === 'root', final = m === 'final'
    const i = tick % 16, bar = Math.floor(tick/16) % 32
    const chord = harmony[m === 'win' ? [9,10,6,2][bar%4] : m === 'loss' ? [0,4,6,7][bar%4] : changes[bar]]
    const play = (type, a,b,gain,length,attack,hold) =>
      this._voice(this.score,t,type,a,b,gain,length,attack,hold)
    const key = (side, type, n,gain,length,att=.007) => {
      const f = freq(n)
      this._voice(this.sides[side],t,type,f,f,gain,length*d,att,length*d*.17)
    }
    const bass = freq(chord[0])
    if (i === 0) {
      for (let j=1;j<5;j++) {
        const f = freq(chord[j]) * (j%2 ? 1.003 : .997)
        this._voice(this.sides[j%2],t+j*.014,'velvet',f,f*(j%2 ? .996 : 1.004),
          run ? .033 : .048,d*22,.29,d*12)
      }
      if (!run) play('sine',bass,bass,.147,d*19,.13,d*9)
    }
    if (m === 'loss') {
      if ([0,6,10].includes(i)) key(+(i===6),'triangle',chord[i===6?4:i?1:2],.081,8)
      return
    }
    if (m === 'win') {
      if (i%2 === 0) key((i>>1)%2,'glass',chord[[1,2,3,4,2,3,4,3][i>>1]]+12,.047,4)
      return
    }
    if (run) {
      const fill = bar%8 === 7 && i>=12
      const space = !final && bar%16 === 11
      if (!space && (final ? i%4===0 : root ? [0,6,10].includes(i) : [0,3,8,11].includes(i))) {
        play('sine',143,34,.29,.26,.003,.045)
        play('air',2220,455,.105,.052,.002)
      }
      if (i===4 || i===12 || (fill && i===14)) {
        play('sine',193,132,.118,.164,.002,.018)
        play('air',3800,940,root ? .10 : .176,.238,.002,.016)
      }
      if (!space && (i%4===2 || (final && i%2===1) || (i===7 && !root))) {
        play('air',8620,5250,.071,i%4===2 ? .145 : .057,.001)
      }
      const pattern = root ? [0,6,8,14] : [0,2,5,6,8,10,13,14]
      if (!space && (pattern.includes(i) || (final && i%2===0))) {
        const f = bass * (fill || i===5 || i===13 ? 2 : 1)
        play('sine',f,f,.123,d*1.76,.009,d*.77)
        play(root ? 'glass' : 'iron',f,f*.998,.119,d*1.7,.019,d*.58)
      }
      if ((i%2===0 && (root || final || bar%4===2)) || (final && i%4===3)) {
        const p = [1,3,2,4,2,3,4,3][i>>1]
        key((i>>1)%2,'carrier',chord[p]+(root?12:0),.06,2.33)
      }
      if (i===12 && bar%8===7) play('air',515,5300,.12,d*4,d*3.77)
    }
    if (!run || (!final && bar%8<4)) {
      for (const [at,n,dur] of motif[bar%8]) {
        if (i!==at) continue
        key(0,'triangle',n,.092,dur+2,.019)
        key(1,'glass',n+12,.033,dur,.009)
      }
    }
  }
  fx(name) {
    if (!this.ctx || this.muted || globalThis.document?.hidden) return
    const now = this.ctx.currentTime
    if (now - (this.last.get(name) ?? -10) < (gap[name] || .055)) return
    this.last.set(name,now)
    const v = (type,a,b,g,l,delay=0,attack=.003,hold=0,out=this.effects) =>
      this._voice(out,now+.002+delay,type,a,b,g,l,attack,hold)
    const ring = (notes, spacing, gain=.119, duration=.41, start=0) =>
      notes.forEach((n,i) => v('glass',freq(n),freq(n),gain,duration,start+spacing*i,.006,duration*.15))
    const lift = name === 'steal'
    switch (name) {
      case 'hover': v('sine',840,995,.059,.071); break
      case 'click': ring([73,80],.037,.08,.139); break
      case 'start':
        v('air',240,4260,.185,.78,0,.34)
        v('sine',157,34,.38,.82,.33,.006,.09)
        ring([54,61,68,69,76],.073,.121,.65,.27)
        break
      case 'jump': v('triangle',164,496,.08,.22); v('air',510,1570,.18,.19); break
      case 'dash': v('air',640,5200,.37,.25,0,.046); v('sine',351,98,.12,.22); break
      case 'land': v('air',1300,197,.25,.128); v('sine',131,49,.182,.163); break
      case 'wire': ring([78,85],.056,.096,.219); v('air',520,4750,.113,.16,0,.06); break
      case 'deny':
        for (const offset of [0,.105]) v('iron',185,146,.119,.107,offset,.003,.052)
        break
      case 'stamp':
        v('air',2850,250,.28,.24); v('sine',171,46,.32,.285)
        v('iron',220,115,.097,.17,.047); ring([66,73],.048,.102,.213,.082)
        break
      case 'steal':
      case 'lose': {
        // The same station chime is inverted on a counter-takeover.
        const duck = this.duck.gain
        duck.cancelScheduledValues(now)
        duck.setTargetAtTime(.16,now,.029)
        duck.setTargetAtTime(1,now+.42,.22)
        v('air',lift?240:6200,lift?6500:185,.35,.64,0,.182)
        v('sine',136,31,.418,1.02,.187,.006,.122)
        for (let i=0; i<6; i++) {
          const f = freq((lift ? [42,49,54,61,68,76] : [76,68,61,54,49,42])[i])
          v(lift?'glass':'iron',f,f*.998,.135,.536,i*.057,.003,.063,this.pan[i%2])
        }
        ring(lift ? [73,80,81] : [81,80,73],.083,.107,.74,.3)
        break
      }
      case 'echo':
        ;[85,80,78].forEach((n,i) => v('carrier',freq(n)*.94,freq(n),.082-i*.014,
          .635,i*.127,.074,.118,this.pan[i%2]))
        break
      case 'flip': v('air',2800,460,.23,.17); ring([66,73,80],.054,.104,.34); break
      case 'train':
        // Passing under the viaduct, swept pitch and pan share a centre crossing.
        for (let i=0;i<2;i++) {
          const side = this.pan[i]
          v('air',i?1390:216,i?183:1570,.25,2.64,i*.81,1.19,1.57,side)
          v('sine',i?68:45,i?37:69,.163,2.4,i*.84,1.07,1.42,side)
          v('velvet',i?188:208,i?164:187,.088,1.77,.5+i*.6,.63,.78,side)
        }
        for (let j=0;j<8;j++) v('air',1500,338,.16,.142,.96+j*.167,.003,0,this.pan[+(j>3)])
        break
      case 'tick': v('carrier',922,600,.094,.109); break
      case 'win':
        v('air',770,6400,.154,1,0,.41)
        ring([45,52,57,61,64,71,73,76],.103,.129,1.24)
        break
      case 'loss':
        v('air',4500,174,.289,1.18,0,.078)
        v('sine',166,31,.343,1.42,.092,.015,.24)
        ring([73,68,66,61,54,42],.16,.127,.866)
        break
    }
  }
}
