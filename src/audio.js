// ROOT OVERRIDE — original adaptive score. All times below use the audio clock.
// Notes are MIDI numbers, phrases and drum patterns use sixteenth notes.
const hz = note => 440 * 2 ** ((note - 69) / 12)
const level = n => Math.max(0, Math.min(1, Number(n) || 0))
const tempo = {menu: 84, battle1: 108, battle2: 122, battle3: 138,
  edit: 72, paused: 60, victory: 96, defeat: 68}
const tension = {battle1: 1, battle2: 2, battle3: 3}
// Bass, open pad voicing, ninth or suspension.
const minor = [
  [38, 53, 57, 62, 64], [34, 53, 58, 62, 69],
  [41, 53, 57, 60, 67], [36, 52, 55, 60, 62],
  [38, 50, 53, 57, 65], [34, 50, 53, 58, 60],
  [43, 53, 58, 62, 69], [33, 52, 57, 61, 64]
]
const major = [[38, 54, 57, 61, 64], [42, 52, 57, 62, 66],
  [43, 55, 59, 62, 69], [33, 52, 57, 62, 64]]
const form = [
  0, 1, 2, 3, 4, 5, 6, 7, 0, 3, 5, 6, 1, 3, 4, 7,
  4, 5, 2, 3, 0, 1, 6, 7, 6, 1, 0, 3, 5, 6, 7, 7
]
const pulse = [[1, 3, 2, 4, 2, 3, 4, 3], [4, 2, 1, 3, 4, 3, 2, 3]]
const bells = [1, 0, 0, 3, 0, 0, 0, 2, 0, 0, 4, 0, 0, 0, 2, 0]
const motifs = [
  [[0, 69, 5], [6, 74, 4], [11, 76, 2], [14, 77, 6]],
  [[6, 74, 3], [10, 69, 6]],
  [[1, 67, 3], [4, 69, 7], [13, 72, 4]],
  [[6, 67, 2], [9, 64, 3], [12, 62, 4]],
  [[0, 65, 5], [7, 69, 4], [12, 77, 4]],
  [[0, 76, 3], [4, 74, 6], [12, 72, 3]],
  [[2, 70, 5], [8, 69, 3], [12, 67, 3]],
  [[0, 64, 6], [9, 61, 2], [12, 64, 3]]
]
const gates = [
  [0, 3, 6, 8, 11, 14], [0, 2, 3, 6, 8, 10, 13, 14],
  [0, 2, 3, 5, 6, 8, 10, 11, 13, 14, 15]
]
const cooldown = {hover: .08, click: .045, shoot: .084, hit: .075, hurt: .18,
  charge: .38, rush: .13, reflect: .1, burst: .1, heal: .15, chain: .16, shatter: .8}

export class Soundtrack {
  constructor() {
    this.music = .58
    this.sfx = .75
    this.mode = 'menu'
    this.saved = null
    this.last = new Map()
    this.onVisibility = () => {
      if (!this.ctx || this.ctx.state === 'closed') return
      if (document.hidden) {
        this._halt()
        this.ctx.suspend().catch(() => {})
      } else this.unlock()
    }
  }

  unlock() {
    if (typeof window === 'undefined' || document.hidden) return
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    if (!this.ctx) {
      try { this.ctx = new Audio({latencyHint: 'interactive'}) }
      catch {
        try { this.ctx = new Audio() } catch { return }
      }
      this._mix()
      document.addEventListener('visibilitychange', this.onVisibility)
    }
    const ctx = this.ctx
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    this._play()
  }

  _gain(to, value = 1) {
    const node = this.ctx.createGain()
    node.gain.value = value
    node.connect(to)
    return node
  }

  _mix() {
    const c = this.ctx
    const bus = c.createDynamicsCompressor()
    bus.threshold.value = -12
    bus.knee.value = 8
    bus.ratio.value = 5
    bus.attack.value = .004
    bus.release.value = .15
    bus.connect(c.destination)
    this.master = this._gain(bus, this.music)
    this.effects = this._gain(bus, this.sfx)
    this._voices()
    // Shared noise source. Vary the playhead, never allocate buffers mid-fight.
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const data = this.noise.getChannelData(0)
    let seed = 15713
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      data[i] = seed / 2147483648 - 1
    }
    this.noiseOffset = 0
  }

  _voices() {
    const c = this.ctx
    // Retire the outgoing score as a whole, including scheduled notes and echoes.
    if (this.score) {
      const old = this.score
      old.gain.setTargetAtTime(0, c.currentTime, .043)
      setTimeout(() => old.disconnect(), 450)
    }
    this.score = this._gain(this.master, 0)
    this.score.gain.setTargetAtTime(this.mode === 'paused' ? .36 : 1, c.currentTime, .05)
    this.keys = this._gain(this.score)
    const repeat = 15 / tempo[this.mode]
    // Filtered stereo delay taps. No feedback loop or indefinitely active nodes.
    this.sides = [-.58, .58].map((pan, i) => {
      const delay = c.createDelay(2)
      delay.delayTime.value = repeat * (i ? 5 : 3)
      const low = c.createBiquadFilter()
      low.frequency.value = i ? 1450 : 2200
      const send = this._gain(this.score, i ? .105 : .18)
      this.keys.connect(delay)
      delay.connect(low)
      if (!c.createStereoPanner) {
        low.connect(send)
        return this.keys
      }
      const echo = c.createStereoPanner()
      echo.pan.value = -pan
      low.connect(echo)
      echo.connect(send)
      const panner = c.createStereoPanner()
      panner.pan.value = pan
      panner.connect(this.keys)
      return panner
    })
  }

  setVolume(music, sfx) {
    this.music = level(music)
    this.sfx = level(sfx)
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.music, now, .012)
    this.effects.gain.setTargetAtTime(this.sfx, now, .012)
    if (!this.music) this._halt()
    else this._play()
  }

  scene(mode) {
    if (!Number.isFinite(tempo[mode]) || this.mode === mode) return
    if (tension[this.mode]) this.saved = {mode: this.mode, tick: this.tick || 0}
    if (mode === 'menu' || mode === 'victory' || mode === 'defeat') this.saved = null
    this.mode = mode
    this.tick = this.saved?.mode === mode ? this.saved.tick : 0
    if (!this.ctx) return
    this._voices()
    this.next = this.ctx.currentTime + .018
    this._play()
  }

  _halt() {
    clearInterval(this.timer)
    this.timer = null
  }

  _play() {
    if (this.timer || !this.music || document.hidden) return
    this.tick ??= 0
    this.next = this.ctx.currentTime + .018
    const schedule = () => {
      const now = this.ctx.currentTime
      if (this.next < now) this.next = now + .01
      while (this.next < now + .15) {
        this._step(this.tick++, this.next)
        this.next += 15 / tempo[this.mode]
      }
    }
    schedule()
    this.timer = setInterval(schedule, 40)
  }

  // One-shot voices release themselves. Exponential pitch slides stay positive.
  _voice(out, at, wave, from, to, volume, length, attack = .005, hold = 0, cutoff = 0) {
    const c = this.ctx
    const amp = this._gain(out, 0)
    const end = at + length
    amp.gain.setValueAtTime(0, at)
    amp.gain.linearRampToValueAtTime(volume, at + attack)
    if (hold) amp.gain.linearRampToValueAtTime(volume * .8, at + hold)
    amp.gain.exponentialRampToValueAtTime(.0001, end)
    const noise = wave === 'noise'
    const voice = noise ? c.createBufferSource() : c.createOscillator()
    let pitch
    if (noise || cutoff) {
      const tone = c.createBiquadFilter()
      tone.type = noise ? 'bandpass' : 'lowpass'
      tone.frequency.value = cutoff || from
      tone.Q.value = noise ? 1.4 : .4
      if (noise) pitch = tone.frequency
      voice.connect(tone)
      tone.connect(amp)
    } else voice.connect(amp)
    if (noise) {
      voice.buffer = this.noise
      voice.loop = true
      this.noiseOffset = (this.noiseOffset + .237) % 1
    } else {
      voice.type = wave
      pitch = voice.frequency
    }
    pitch.setValueAtTime(from, at)
    if (from !== to) pitch.exponentialRampToValueAtTime(to, end)
    if (noise) voice.start(at, this.noiseOffset)
    else voice.start(at)
    voice.stop(end + .01)
  }

  _step(tick, t) {
    const mode = this.mode
    const n = tension[mode] || 0
    const step = tick % 16, bar = Math.floor(tick / 16) % 32, phrase = form[bar]
    const unit = 15 / tempo[mode]
    const calm = mode === 'paused' || mode === 'edit'
    const chord = mode === 'victory' ? major[bar % 4]
      : minor[mode === 'defeat' ? [0, 1, 6, 7][bar % 4] : phrase]
    const freq = hz(chord[0])
    const lead = (midi, duration, gain, side) => {
      const f = hz(midi)
      this._voice(this.sides[side], t, 'triangle', f, f, gain, duration, .008, duration * .2, 2100)
    }
    if (!step) {
      for (let i = 1; i <= 4; i++) {
        const f = hz(chord[i]) * (i & 1 ? .997 : 1.003)
        this._voice(this.sides[i & 1], t + i * .018, 'triangle', f, f * 1.003,
          n ? .032 : .049, unit * 23, .31, unit * 13, n ? 940 : 680)
      }
      if (!n) this._voice(this.score, t, 'sine', freq, freq, .135, unit * 21, .12, unit * 8)
    }
    if (calm || mode === 'defeat') {
      if (mode !== 'paused' && [0, 6, 10].includes(step)) {
        lead(chord[step === 6 ? 4 : step ? 2 : 3] + (calm ? 12 : 0), 1.2, .052, +(step === 6))
      }
      return
    }
    if (!n) {
      if (bells[step]) lead(chord[bells[step]] + 12, unit * 4, .041, step & 1)
      if (mode === 'victory' && step % 4 === 0) {
        lead(chord[step / 4 + 1] + 12, unit * 7, .079, 0)
      }
    } else {
      const fill = bar % 8 === 7 && step >= 12
      const breakBeat = bar === 11 || bar === 24 || bar === 25
      if (bar % 16 === 15 && step === 8) {
        this._voice(this.sides[1], t, 'noise', 470, 5600, .125, unit * 8, unit * 7)
      }
      const kick = n === 1 ? [0, 6, 10] : [0, 4, 8, 12]
      if (!breakBeat && kick.includes(step)) {
        this._voice(this.score, t, 'sine', 113, 36, .28, .24, .002, .052)
        this._voice(this.score, t, 'noise', 1900, 400, .095, .045, .001)
      }
      if (step === 4 || step === 12 || (fill && (n === 3 || step === 14))) {
        this._voice(this.score, t, 'triangle', 208, 116, .105, .14, .002, .016)
        this._voice(this.score, t, 'noise', 3300, 1100, .18, .23, .002, .014)
      }
      if (!breakBeat && (step % 4 === 2 || (n > 1 && step % 4 === 0) || (n === 3 && step % 4 === 3))) {
        const open = step % 4 === 2
        this._voice(this.score, t + (step & 1) * .011, 'noise', 8200, 5400,
          open ? .067 : .042, open ? .134 : .061, .002)
      }
      if (gates[n - 1].includes(step) && (!breakBeat || step % 2 === 0)) {
        const f = freq * (step === 3 || step === 11 ? 2 : fill ? 1.5 : 1)
        const len = (n === 1 ? 2.2 : 1.35) * unit
        this._voice(this.score, t, 'sawtooth', f, f, .17, len, .01, len * .44, 250 + n * 95)
        this._voice(this.score, t, 'sine', f, f, .082, len, .006, len * .45)
      }
      if ((step % 2 === 0 && (bar % 4 > 1 || n >= 2)) || (n === 3 && fill)) {
        const i = pulse[bar >= 16 ? 1 : 0][Math.floor(step / 2)]
        lead(chord[i] + 12, unit * 2.6, n === 3 ? .063 : .046, (step >> 1) & 1)
      }
    }
    if (mode !== 'victory' && bar % 16 < 8) {
      for (const [start, note, len] of motifs[phrase]) {
        if (step === start) {
          lead(note, unit * (len + 1), .09, 0)
          if (bar >= 16 && len >= 5) lead(note + 12, unit * len, .034, 1)
        }
      }
    }
  }

  fx(name) {
    if (!this.ctx || !this.sfx || document.hidden) return
    const now = this.ctx.currentTime
    if (now - (this.last.get(name) ?? -1) < (cooldown[name] || .035)) return
    this.last.set(name, now)
    const v = (wave, from, to, gain, len, delay = 0, attack = .003, hold = 0, cutoff = 0) =>
      this._voice(this.effects, now + .002 + delay, wave, from, to, gain, len, attack, hold, cutoff)
    const chord = (notes, interval, len, gain = .155) => notes.forEach((key, i) =>
      v('triangle', hz(key), hz(key), gain, len, interval * i, .006, len * .12, 3200))
    switch (name) {
      case 'hover': v('sine', 810, 960, .058, .065); break
      case 'click': chord([74, 81], .032, .139, .12); break
      case 'enter':
        v('noise', 300, 6400, .27, .56, 0, .21)
        v('sine', 140, 33, .32, .68, .21, .005, .1)
        chord([50, 62, 69, 76], .065, .47)
        break
      case 'patch':
        for (let i = 0; i < 5; i++) {
          v('sawtooth', i % 2 ? 270 : 185, 75, .1, .082, i * .067, .003, .052, 1200)
        }
        v('noise', 3500, 320, .22, .57, .26)
        v('sine', 124, 39, .3, .61, .27, .006, .07)
        break
      case 'edit': chord([86, 81, 74], .052, .38, .11); break
      case 'commit':
        v('noise', 490, 5600, .19, .22, 0, .085)
        chord([62, 69, 76, 86], .044, .38)
        break
      case 'shoot':
        v('triangle', 870, 205, .065, .093)
        v('noise', 3100, 600, .058, .086)
        break
      case 'hit':
        v('noise', 2400, 420, .093, .087)
        v('sine', 244, 88, .072, .082)
        break
      case 'hurt':
        v('noise', 1450, 140, .43, .36)
        v('sawtooth', 162, 43, .26, .38, 0, .005, .085, 610)
        v('sine', 122, 48, .21, .34, .085)
        break
      case 'dash':
        v('noise', 800, 4900, .34, .24, 0, .045)
        v('triangle', 420, 100, .112, .26)
        break
      case 'charge':
        v('sawtooth', 94, 367, .136, .67, 0, .47, .51, 1020)
        v('sine', 212, 740, .094, .66, 0, .42, .5)
        break
      case 'rush':
        v('noise', 3200, 185, .42, .39, 0, .035)
        v('sine', 232, 48, .245, .32, 0, .005, .063)
        break
      case 'burst':
        v('noise', 4100, 390, .3, .36)
        v('triangle', 504, 55, .22, .33)
        break
      case 'reflect':
        v('noise', 3400, 6600, .24, .16)
        chord([81, 86, 93], .043, .43, .132)
        v('sine', 95, 43, .2, .27)
        break
      case 'chain':
        // The answering cadence starts after the counter's opening triad.
        v('noise', 1700, 8500, .15, .22, .06, .1)
        v('sine', 280, 72, .135, .24, .17)
        for(const [index, note] of [86, 93, 98].entries()){
          const f = hz(note)
          v('sine', f * .96, f, .087, .42, .14 + index * .055, .004, .031)
        }
        break
      case 'shatter':
        // Collapse at 0.14 of the 950ms animation, then scatter the overtone fragments.
        v('noise', 590, 6800, .19, .2, 0, .13)
        v('sine', 160, 34, .31, .81, .13, .006, .098)
        v('triangle', 226, 40, .17, .68, .13, .01, .081, 470)
        v('noise', 5600, 160, .26, .72, .13, .002, .043)
        for(const [index, note] of [86, 69, 81, 90, 74, 93].entries()){
          const f = hz(note)
          v('sine', f, f * .91, .067, .38, .169 + index * .063)
        }
        break
      case 'phase':
        v('noise', 350, 6400, .25, .8, 0, .41)
        v('sawtooth', 124, 54, .19, .97, .35, .022, .33, 530)
        v('sawtooth', 187, 81, .13, .93, .36, .021, .35, 610)
        break
      case 'win': chord([50, 57, 62, 66, 69, 76, 81, 86], .108, .95, .135); break
      case 'lose': chord([62, 57, 53, 52, 46, 38], .165, 1.1, .14); break
      case 'heal': chord([74, 77, 81, 86], .061, .47, .107); break
    }
  }

  dispose() {
    this._halt()
    if (this.ctx) {
      document.removeEventListener('visibilitychange', this.onVisibility)
      this.ctx.close().catch(() => {})
      this.ctx = this.score = null
      this.last.clear()
    }
  }
}
