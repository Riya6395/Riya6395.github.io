// Hero snow: drifting flakes that settle, snow you can sweep, roll into balls, stack into a snowman and smash,
// plus an ornament on an elastic string. Plain canvas, one loop, paused while the hero is off screen.

interface Ledge { x: number; y: number; h: Float32Array; base: Float32Array; ground: boolean }
interface Flake { x: number; y: number; vx: number; vy: number; r: number; depth: number; fall: number; spin: number; crystal: boolean; loose: boolean }
interface Ball { x: number; y: number; vx: number; vy: number; r: number; a: number; on: Ball | null; grounded: boolean; dressed: number }
interface Bit { kind: 'hat' | 'carrot' | 'stick'; x: number; y: number; vx: number; vy: number; a: number; spin: number; r: number; life: number }
export type SnowPhase = 'build' | 'throw' | 'done'

const COL = 4 // px per snow column
const G = 1500
const FLOOR = 14 // the ground refills to this depth
const FLOOR_MAX = 34
const CAP = 12 // most snow a button holds
const MAX_BALLS = 14
const TAU = Math.PI * 2
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

function sprite(size: number, draw: (c: CanvasRenderingContext2D, half: number) => void) {
  const el = document.createElement('canvas')
  el.width = el.height = size
  const c = el.getContext('2d')!
  c.translate(size / 2, size / 2)
  draw(c, size / 2)
  return el
}

const makeSprites = () => ({
  soft: sprite(32, (c, h) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, h)
    g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g; c.fillRect(-h, -h, h * 2, h * 2)
  }),
  crystal: sprite(48, (c, h) => {
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6)
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, h * .85)
      c.moveTo(-h * .25, h * .72); c.lineTo(0, h * .48); c.lineTo(h * .25, h * .72); c.stroke()
    }
  }),
  // packed-snow dents; this layer turns with the ball while its shading stays put
  ball: sprite(128, (c, h) => {
    c.fillStyle = '#dbe5f4'; c.beginPath(); c.arc(0, 0, h - 1, 0, TAU); c.fill(); c.clip()
    for (let i = 0; i < 70; i++) {
      const a = rand(0, TAU), d = Math.sqrt(Math.random()) * h
      c.fillStyle = i % 2 ? 'rgba(105,132,184,.26)' : 'rgba(255,255,255,.6)'
      c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, rand(3, 12), rand(2, 6), a, 0, TAU); c.fill()
    }
  }),
})

export function startSnow(canvas: HTMLCanvasElement, hero: HTMLElement, onPhase: (p: SnowPhase) => void) {
  const c = canvas.getContext('2d')
  if (!c) return () => {}
  const art = makeSprites()
  const root = document.documentElement
  let W = 0, H = 0, t = 0, raf = 0, last = 0, tilt = 0, phase: SnowPhase = 'build'
  let ledges: Ledge[] = [], flakes: Flake[] = [], balls: Ball[] = [], bits: Bit[] = []
  let held: { ball: Ball; dx: number; dy: number; fresh: boolean; sx: number; sy: number } | null = null
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, busy: true }
  const charm = { ax: 0, ay: 0, len: 0, r: 24, x: 0, y: 0, vx: 0, vy: 0, held: false }

  const setPhase = (p: SnowPhase) => { if (p !== phase) { phase = p; onPhase(p) } }

  // ---- layout ----
  const newFlake = (anywhere: boolean): Flake => {
    const depth = Math.random() ** 1.6
    const crystal = depth > .6 && Math.random() < .6
    return { x: rand(0, W), y: anywhere ? rand(0, H) : -12, vx: 0, vy: 0, r: crystal ? rand(3.5, 6) : 1 + depth * 2.2, depth, fall: 22 + depth * rand(32, 60), spin: rand(0, TAU), crystal, loose: false }
  }

  const measure = () => {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2)
    if (!box.width || !box.height) return
    if (box.width !== W || box.height !== H) {
      const first = !W, dy = box.height - H
      W = box.width; H = box.height
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (first) balls.push(newBall(W * .42, H - 34, 17))
      else balls.forEach(b => { b.x = clamp(b.x, b.r, W - b.r); b.y += dy })
      // hangs from behind the nav, whose lower edge is the top of the hero
      charm.ax = W - clamp(W * .07, 44, 110); charm.ay = hero.getBoundingClientRect().top - box.top - 12; charm.len = W < 760 ? 62 : 96
      charm.x = charm.ax; charm.y = charm.ay + charm.len
      flakes = Array.from({ length: Math.round(clamp(W * H / 5000, 60, 240)) }, () => newFlake(true))
    }
    // on a pill the snow stops where the end caps get too steep to hold it
    const make = (left: number, y: number, width: number, round: number): Ledge => {
      const inset = round * .4, x = left + inset, w = width - inset * 2
      const n = Math.floor(w / COL), base = new Float32Array(n), h = new Float32Array(n), ground = !round
      for (let i = 0; i < n; i++) {
        const edge = Math.min(i + .5, n - i - .5) * COL + inset
        if (edge < round) base[i] = round - Math.sqrt(round * round - (round - edge) ** 2)
        h[i] = ground ? FLOOR + 3 + Math.sin(i * .045 + 1) * 3 + Math.sin(i * .13) * 1.5 : Math.max(0, 7 + Math.sin(i * .3 + x) - base[i])
      }
      return { x, y, h, base, ground }
    }
    const next = [...hero.querySelectorAll('.btn')].map(el => {
      const r = el.getBoundingClientRect()
      return make(r.left - box.left, r.top - box.top, r.width, r.height / 2)
    })
    next.push(make(0, H, W + COL * 3, 0))
    next.forEach((l, i) => { if (ledges[i]?.h.length === l.h.length) l.h = ledges[i].h }) // keep what already fell
    ledges = next
  }

  // ---- snow surface ----
  const ground = () => ledges[ledges.length - 1]
  const top = (l: Ledge, i: number) => l.y + l.base[i] - l.h[i]
  const groundTop = (x: number, r = 0) => {
    const l = ground(), a = clamp(Math.floor((x - r) / COL), 0, l.h.length - 1), b = clamp(Math.floor((x + r) / COL), a, l.h.length - 1)
    let sum = 0
    for (let i = a; i <= b; i++) sum += l.h[i]
    return H - sum / (b - a + 1)
  }
  const deposit = (x: number, width: number, area: number) => {
    const l = ground(), s = Math.max(3, width / COL), peak = area / COL / (s * 2.5)
    for (let i = Math.max(0, Math.floor(x / COL - s * 3)); i < Math.min(l.h.length, x / COL + s * 3); i++) l.h[i] += peak * Math.exp(-(((i - x / COL) / s) ** 2) / 2)
  }
  const settle = (l: Ledge, dt: number) => {
    const { h, base } = l, n = h.length
    if (!l.ground) { h[0] = Math.min(h[0], 1); h[n - 1] = Math.min(h[n - 1], 1) } // caps taper off
    for (let i = 0; i < n; i++) {
      if (l.ground ? h[i] < FLOOR : base[i] < 1 && h[i] < 5) h[i] += dt // slowly heals where it was cleared
      if (l.ground && h[i] > FLOOR_MAX) h[i] -= (h[i] - FLOOR_MAX) * dt * .4
      // slopes steeper than snow can hold slide downhill
      if (i + 1 < n) {
        const diff = (h[i] - base[i]) - (h[i + 1] - base[i + 1])
        if (Math.abs(diff) > 2.6) {
          const from = diff > 0 ? i : i + 1, move = Math.min(h[from], (Math.abs(diff) - 2.6) * .4)
          h[from] -= move; h[diff > 0 ? i + 1 : i] += move
        }
      }
      if (i > 0 && i + 1 < n && !base[i]) h[i] += (h[i - 1] + h[i + 1] - 2 * h[i]) * .04
    }
  }
  const puff = (x: number, y: number, count: number, speed: number, spread = 8) => {
    for (let i = 0; i < count && flakes.length < 600; i++) {
      const a = -Math.PI * Math.random(), v = speed * Math.random()
      flakes.push({ x: x + rand(-spread, spread), y: y + rand(-spread, spread) * .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(1.4, 3.2), depth: 1, fall: 0, spin: 0, crystal: false, loose: true })
    }
  }
  const lands = (f: Flake) => {
    for (const l of ledges) {
      const i = Math.floor((f.x - l.x) / COL)
      if (i < 0 || i >= l.h.length) continue
      const y = top(l, i)
      if (f.y < y || f.y > y + 10) continue
      if (l.h[i] < (l.ground ? FLOOR_MAX : CAP - l.base[i])) for (let k = -2; k <= 2; k++) if (i + k >= 0 && i + k < l.h.length) l.h[i + k] += f.r * .12 * (3 - Math.abs(k))
      return true
    }
    return f.y > H + 12
  }
  const sweep = () => {
    if (held || charm.held || Math.hypot(ptr.vx, ptr.vy) < 900) return
    for (const l of ledges) {
      if (ptr.y < l.y - 46 || ptr.y > l.y + 10) continue
      for (let i = Math.max(0, Math.floor((ptr.x - 16 - l.x) / COL)); i < Math.min(l.h.length, (ptr.x + 16 - l.x) / COL); i++) {
        const cut = Math.min(l.h[i], 1.5)
        if (cut < .5) continue
        l.h[i] -= cut
        if (Math.random() < .3) { puff(l.x + i * COL, top(l, i) - 2, 1, 90, 2); flakes[flakes.length - 1].vx += ptr.vx * .2 }
      }
    }
  }

  // ---- balls ----
  const newBall = (x: number, y: number, r: number): Ball => ({ x, y, vx: 0, vy: 0, r, a: rand(0, TAU), on: null, grounded: false, dressed: 0 })
  const rider = (b: Ball) => balls.find(o => o.on === b)
  const foot = (b: Ball) => { while (b.on) b = b.on; return b }
  const stackOf = (b: Ball) => { const s = [b]; for (let r = rider(b); r; r = rider(r)) s.push(r); return s }
  const maxR = () => clamp(W * .05, 24, 38)

  const shatter = (b: Ball, push = 0) => {
    const s = stackOf(b)
    if (s[0].dressed && s.length > 1) {
      const head = s[s.length - 1], body = s[s.length - 2]
      const bit = (kind: Bit['kind'], x: number, y: number, up: number, r: number) => bits.push({ kind, x, y, vx: push * .4 + rand(-90, 90), vy: -up, a: 0, spin: rand(-6, 6), r, life: 4 })
      bit('hat', head.x, head.y - head.r, 420, head.r); bit('carrot', head.x, head.y, 260, head.r)
      bit('stick', body.x - body.r, body.y, 220, body.r); bit('stick', body.x + body.r, body.y, 260, body.r)
    }
    s.forEach(o => { puff(o.x, o.y, Math.round(o.r * 1.3), 300, o.r * .7); deposit(o.x + push * .05, o.r * 1.1, Math.PI * o.r * o.r * .5) })
    balls = balls.filter(o => !s.includes(o))
  }
  // the ball whose top `b` is resting over, if the stack has room
  const perch = (b: Ball, slack: number) => {
    const mine = stackOf(b)
    return balls.find(o => !mine.includes(o) && !rider(o) && foot(o).grounded && stackOf(foot(o)).length + mine.length <= 3
      && Math.abs(b.x - o.x) < o.r * .8 + slack && b.y < o.y - o.r * .4 && b.y + b.r > o.y - o.r - slack)
  }
  const stack = (b: Ball, o: Ball) => {
    b.on = o; b.vx = b.vy = 0; b.grounded = false
    const s = stackOf(foot(b)), sizes = s.map(x => x.r).sort((p, q) => q - p)
    s.forEach((x, i) => { x.r = sizes[i] }) // biggest at the bottom
    s[0].dressed = 0
    puff(o.x, o.y - o.r, 8, 90)
  }

  const moveBall = (b: Ball, dt: number) => {
    if (b.on) {
      const o = b.on, k = Math.min(1, dt * 18)
      b.r += (clamp(b.r, o.r * .62, o.r * .78) - b.r) * k
      b.x += (o.x - b.x) * Math.min(1, dt * 30); b.y += (o.y - (o.r + b.r) * .84 - b.y) * Math.min(1, dt * 30)
      return
    }
    const mine = held?.ball === b, x0 = b.x
    if (held && mine) { const k = Math.min(20, .7 / dt); b.vx = (ptr.x + held.dx - b.x) * k; b.vy = (ptr.y + held.dy - b.y) * k }
    else { b.vy += G * dt; b.vx = (b.vx + tilt * 400 * dt) * Math.exp(-dt * (b.grounded ? 3 : .2)) }
    b.x += b.vx * dt; b.y += b.vy * dt
    if (b.x < b.r || b.x > W - b.r) { b.x = clamp(b.x, b.r, W - b.r); b.vx *= -.35 }
    const y = groundTop(b.x, b.r * .4) + Math.min(5, b.r * .15) - b.r
    b.grounded = b.y >= y - .5
    if (b.grounded) {
      const hit = b.vy
      b.y = y; b.vy = 0
      if (!mine && hit > 950) return shatter(b, b.vx)
      if (!mine && hit > 240) { b.vy = -hit * .08; puff(b.x, y + b.r, Math.round(hit / 40), hit * .25, b.r) }
      const dx = b.x - x0, l = ground()
      b.a += dx / b.r
      if (Math.abs(dx) > .1 && !rider(b) && b.r < maxR()) {
        // rolling lifts the snow it passes over, and the ball grows by that area
        let area = 0
        for (let i = Math.max(0, Math.floor((b.x - b.r * .5) / COL)); i < Math.min(l.h.length, (b.x + b.r * .5) / COL); i++) {
          const take = Math.max(0, l.h[i] - 3) * Math.min(.6, Math.abs(dx) / b.r)
          l.h[i] -= take; area += take * COL
        }
        b.r = Math.min(maxR(), Math.sqrt(b.r * b.r + area * 1.1 / Math.PI))
      }
    } else {
      b.a += b.vx * dt * .3 / b.r
      if (!mine && b.vy > 0 && b.vy < 650) { const o = perch(b, 2); if (o) stack(b, o) }
    }
  }

  const collide = () => {
    for (const b of [...balls]) {
      if (b.on || !balls.includes(b)) continue
      for (const o of [...balls]) {
        if (o === b || foot(o) === b || !balls.includes(o)) continue
        const mine = held?.ball === b, f = foot(o), dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || .01
        if (d > (b.r + o.r) * .95 || held?.ball === f) continue
        if (!mine && f.dressed && !rider(b) && Math.hypot(b.vx, b.vy) > (b.grounded ? 330 : 240)) {
          const push = b.vx
          shatter(b); shatter(f, push)
          if (phase === 'throw') setPhase('done')
          break
        }
        if (mine && !b.grounded) continue // lifted over, not pushed into
        const gap = (b.r + o.r) * .95 - d, dir = dx < 0 ? -1 : 1
        const mb = mine ? 0 : 1 / (b.r * b.r), mo = 1 / (f.r * f.r * stackOf(f).length), rel = (f.vx - b.vx) * dir
        b.x += dir * gap * mb / (mb + mo); f.x -= dir * gap * mo / (mb + mo)
        if (rel > 0) { b.vx += dir * rel * 1.1 * mb / (mb + mo); f.vx -= dir * rel * 1.1 * mo / (mb + mo) }
      }
    }
  }

  // ---- ornament: a weight on a slightly stretchy string ----
  const moveCharm = (dt: number, wind: number) => {
    if (charm.held) {
      const nx = ptr.x, ny = Math.max(charm.ay + 10, ptr.y), k = Math.min(1, dt * 25)
      const dx = (nx - charm.x) * k, dy = (ny - charm.y) * k
      charm.x += dx; charm.y += dy; charm.vx = dx / dt; charm.vy = dy / dt
    }
    const dx = charm.x - charm.ax, dy = charm.y - charm.ay, d = Math.hypot(dx, dy) || 1, over = d - charm.len
    if (charm.held) { // let the string give a little, never a lot
      const lim = charm.len * 1.45
      if (d > lim) { charm.x = charm.ax + dx / d * lim; charm.y = charm.ay + dy / d * lim }
      return
    }
    const pull = over > 0 ? over * 260 : 0, radial = (charm.vx * dx + charm.vy * dy) / d
    const damp = over > 0 ? radial * 9 : 0
    charm.vx += (-(pull + damp) * dx / d + wind * 1.4 + tilt * 500 - charm.vx * .55) * dt
    charm.vy += (G * .7 - (pull + damp) * dy / d - charm.vy * .55) * dt
    if (Math.hypot(ptr.x - charm.x, ptr.y - charm.y) < charm.r + 8 && !held) charm.vx += clamp(ptr.vx, -900, 900) * dt * 6 // brushing past sets it swinging
    charm.x += charm.vx * dt; charm.y += charm.vy * dt
  }

  // ---- one simulation step ----
  const step = (dt: number) => {
    t += dt
    const gust = Math.max(0, Math.sin(t * .13)) ** 6 * 50
    const wind = Math.sin(t * .23) * 14 + Math.sin(t * .71) * 6 + gust + tilt * 160
    sweep()
    ptr.vx *= .85; ptr.vy *= .85
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i]
      if (f.loose) f.vy += 450 * dt
      else {
        const swirl = Math.sin(f.y * .013 + t * .8) * 13 + Math.sin(f.x * .008 - t * .5) * 9
        f.vx += ((wind + swirl) * (.3 + f.depth) - f.vx) * dt * 1.5
        f.vy += (f.fall - f.vy) * dt * 3
        f.spin += dt * (f.depth - .7) * 3
        const dx = f.x - ptr.x, dy = f.y - ptr.y, d = Math.hypot(dx, dy)
        if (d < 64 && d > .1) { const k = (1 - d / 64) * 900 * dt; f.vx += dx / d * k; f.vy += dy / d * k * .4 }
      }
      f.x += f.vx * dt; f.y += f.vy * dt
      // far flakes fall behind the buttons; near ones and thrown snow land
      const gone = (f.vy > 0 && (f.loose || f.depth > .45) && lands(f)) || f.y > H + 12
      if (gone) { if (f.loose) flakes.splice(i, 1); else flakes[i] = newFlake(false) }
      else if (f.x < -20) f.x = W + 18
      else if (f.x > W + 20) f.x = -18
    }
    ledges.forEach(l => settle(l, dt))
    // from the bottom of each stack up, so riders follow this step's position
    for (const b of balls.filter(b => !b.on)) for (const o of stackOf(b)) moveBall(o, dt)
    collide()
    for (const b of balls) {
      if (b.on || stackOf(b).length < 2) { b.dressed = 0; continue }
      if (!b.dressed) { const s = stackOf(b), head = s[s.length - 1]; puff(head.x, head.y, 24, 220); if (phase === 'build') setPhase('throw') }
      b.dressed = Math.min(1, b.dressed + dt * 2.5)
    }
    for (const b of bits) {
      b.life -= dt; b.vy += G * .7 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt
      const y = groundTop(b.x)
      if (b.y > y) { b.y = y; b.vy *= -.3; b.vx *= .6; b.spin *= .5 }
    }
    bits = bits.filter(b => b.life > 0)
    moveCharm(dt, wind)
  }

  // ---- drawing ----
  const line = (w: number, color: string, ...p: number[]) => {
    c.lineWidth = w; c.strokeStyle = color; c.lineCap = 'round'
    c.beginPath(); c.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
    c.stroke()
  }
  const dot = (x: number, y: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
  const hat = (r: number) => {
    c.fillStyle = '#1b202c'; c.fillRect(-r * .55, -r * .95, r * 1.1, r * .95)
    c.fillStyle = '#e7a3b8'; c.fillRect(-r * .55, -r * .28, r * 1.1, r * .2)
    c.fillStyle = '#1b202c'; c.beginPath(); c.roundRect(-r * .95, -r * .1, r * 1.9, r * .18, r * .09); c.fill()
  }
  const carrot = (r: number, dx = 0) => {
    c.fillStyle = '#f08a3c'; c.beginPath(); c.moveTo(0, -r * .13); c.lineTo(r * (.75 * (dx < 0 ? -1 : 1)), r * .08); c.lineTo(0, r * .15); c.fill()
  }
  const stick = (r: number, dir: number) => { line(Math.max(1.5, r * .09), '#5b3f2a', 0, 0, dir * r * .9, -r * .55); line(Math.max(1, r * .07), '#5b3f2a', dir * r * .6, -r * .37, dir * r * .65, -r * .75) }

  const drawBall = (b: Ball) => {
    c.save(); c.translate(b.x, b.y)
    c.save(); c.rotate(b.a); c.drawImage(art.ball, -b.r, -b.r, b.r * 2, b.r * 2); c.restore()
    const g = c.createRadialGradient(-b.r * .35, -b.r * .45, b.r * .1, 0, 0, b.r)
    g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(.5, 'rgba(200,215,240,.05)'); g.addColorStop(1, 'rgba(72,98,152,.6)')
    dot(0, 0, b.r + .3, ''); c.fillStyle = g; c.fill()
    c.restore()
  }
  const drawStack = (b: Ball) => {
    const s = stackOf(b), head = s[s.length - 1], body = s[s.length - 2], k = b.dressed
    if (k && body) for (const dir of [-1, 1]) {
      c.save(); c.translate(body.x + dir * body.r * .85, body.y - body.r * .25); c.scale(k, k)
      if (phase !== 'done') c.rotate(Math.sin(t * 3 + dir) * .1)
      stick(body.r, dir); c.restore()
    }
    s.forEach(drawBall)
    if (!k || !body) return
    const near = ptr.x > -999, lx = near ? clamp((ptr.x - head.x) / 160, -1, 1) : Math.sin(t * .6) * .7, ly = near ? clamp((ptr.y - head.y) / 200, -.6, .6) : 0
    c.save(); c.globalAlpha = k
    for (let i = 0; i < 2; i++) dot(body.x, body.y + (i * .4 - .05) * body.r, body.r * .08, '#1b202c')
    // scarf
    const ny = head.y + head.r * .78
    line(head.r * .3, '#e7a3b8', head.x - head.r * .62, ny, head.x, ny + head.r * .12, head.x + head.r * .62, ny)
    line(head.r * .26, '#d688a0', head.x + head.r * .4, ny + head.r * .1, head.x + head.r * .55, ny + head.r * .75)
    // face looks at the pointer
    const fx = head.x + lx * head.r * .25, fy = head.y + ly * head.r * .25, r = head.r
    dot(fx - r * .28, fy - r * .2, r * .1, '#1b202c'); dot(fx + r * .28, fy - r * .2, r * .1, '#1b202c')
    for (let i = -2; i <= 2; i++) dot(fx + i * r * .15, fy + r * (.48 - Math.abs(i) * .06), r * .05, '#1b202c')
    c.save(); c.translate(fx, fy + r * .05); carrot(r, lx); c.restore()
    c.translate(head.x, head.y - r * .72 - (1 - k) * 30); c.rotate(-.1); hat(r)
    c.restore()
  }
  const drawLedge = (l: Ledge) => {
    const n = l.h.length, x = (i: number) => l.x + (i + .5) * COL
    if (n < 3) return
    c.beginPath(); c.moveTo(l.x, top(l, 0))
    for (let i = 1; i < n; i++) c.quadraticCurveTo(x(i - 1), top(l, i - 1), (x(i - 1) + x(i)) / 2, (top(l, i - 1) + top(l, i)) / 2)
    for (let i = n - 1; i >= 0; i--) c.lineTo(x(i), l.y + l.base[i])
    c.lineTo(l.x, l.y + l.base[0]); c.closePath()
    const g = c.createLinearGradient(0, l.y - (l.ground ? FLOOR_MAX : CAP), 0, l.y + 2)
    g.addColorStop(0, '#fbfdff'); g.addColorStop(.5, '#e4ecf8'); g.addColorStop(1, '#a9bbd9')
    c.fillStyle = g; c.fill()
    for (let i = 7; i < n; i += 13) { // glints
      const a = Math.max(0, Math.sin(t * 1.3 + i * 7.3)) ** 14
      if (a > .05 && l.h[i] > 3) { c.globalAlpha = a; c.drawImage(art.crystal, x(i) - 4, top(l, i) - 2, 8, 8) }
    }
    c.globalAlpha = 1
  }
  const drawCharm = () => {
    const { ax, ay, x, y, r } = charm, a = Math.atan2(ax - x, y - ay), slack = Math.max(0, charm.len - Math.hypot(x - ax, y - ay))
    c.strokeStyle = 'rgba(242,201,164,.75)'; c.lineWidth = 1.5
    c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + x) / 2 + slack * .5, (ay + y) / 2 + slack * .5, x + Math.sin(a) * r, y - Math.cos(a) * r); c.stroke()
    c.save(); c.translate(x, y); c.rotate(a)
    c.fillStyle = '#f2c9a4'; c.fillRect(-5, -r - 5, 10, 8)
    const g = c.createRadialGradient(-r * .35, -r * .4, 1, 0, 0, r)
    g.addColorStop(0, '#fbe3ea'); g.addColorStop(.4, '#e7a3b8'); g.addColorStop(1, '#8f4a62')
    dot(0, 0, r, ''); c.fillStyle = g; c.fill()
    c.fillStyle = '#12151c'; c.font = `800 ${r * .72}px "Inter", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('RP', 0, 1)
    c.restore()
  }
  const draw = () => {
    c.clearRect(0, 0, W, H)
    drawCharm()
    balls.filter(b => !b.on).forEach(drawStack)
    for (const b of bits) {
      c.save(); c.globalAlpha = Math.min(1, b.life); c.translate(b.x, b.y); c.rotate(b.a)
      if (b.kind === 'hat') hat(b.r); else if (b.kind === 'carrot') carrot(b.r); else stick(b.r, 1)
      c.restore()
    }
    ledges.forEach(drawLedge)
    for (const f of flakes) {
      c.globalAlpha = f.loose ? .95 : .35 + f.depth * .6
      if (f.crystal) { c.save(); c.translate(f.x, f.y); c.rotate(f.spin); c.drawImage(art.crystal, -f.r, -f.r, f.r * 2, f.r * 2); c.restore() }
      else c.drawImage(art.soft, f.x - f.r * 1.4, f.y - f.r * 1.4, f.r * 2.8, f.r * 2.8)
    }
    c.globalAlpha = 1
  }

  // ---- pointer ----
  const ballAt = (x: number, y: number, slack: number) => balls.find(b => Math.hypot(b.x - x, b.y - y) < b.r + slack)
  const onCharm = (x: number, y: number) => Math.hypot(charm.x - x, charm.y - y) < charm.r + 6
  const onGround = (x: number, y: number, slack: number) => y > groundTop(x) - slack && y <= H && x > 0 && x < W
  const track = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top
    if (ptr.x > -999) { ptr.vx = (x - ptr.x) * 60; ptr.vy = (y - ptr.y) * 60 }
    ptr.x = x; ptr.y = y
    ptr.busy = !!(e.target as Element).closest?.('a, button, input, .nav, .player')
  }
  const move = (e: PointerEvent) => {
    if ((held || charm.held) && !e.isPrimary) return
    track(e)
    root.classList.toggle('snow-near', !ptr.busy && (onCharm(ptr.x, ptr.y) || !!ballAt(ptr.x, ptr.y, 6) || onGround(ptr.x, ptr.y, 4)))
  }
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return
    ptr.x = -9999; track(e); ptr.vx = ptr.vy = 0
    if (ptr.busy) return
    const { x, y } = ptr, slack = e.pointerType === 'mouse' ? 6 : 14
    if (onCharm(x, y)) charm.held = true
    else {
      let ball = ballAt(x, y, slack)
      const fresh = !ball
      if (!ball) {
        if (!onGround(x, y, slack)) return
        if (balls.length >= MAX_BALLS) shatter(balls.find(b => !b.on && !rider(b)) ?? foot(balls[0]))
        ball = newBall(x, groundTop(x) - 9, 10)
        balls.push(ball)
        puff(x, groundTop(x), 6, 80)
      }
      ball.on = null
      held = { ball, dx: ball.x - x, dy: ball.y - y, fresh, sx: e.clientX, sy: e.clientY }
    }
    root.classList.add('snow-holding')
  }
  const up = (e: PointerEvent) => {
    if (!e.isPrimary) return
    charm.held = false
    if (held) {
      const b = held.ball
      held = null
      b.vx = clamp(b.vx, -1100, 1100); b.vy = clamp(b.vy, -900, 600)
      const o = !b.grounded && Math.hypot(b.vx, b.vy) < 500 && perch(b, 22)
      if (o) stack(b, o)
    }
    root.classList.remove('snow-holding')
    if (e.pointerType !== 'mouse') ptr.x = ptr.y = -9999
  }
  // touch: dragging snow must not scroll the page, but a vertical swipe that merely began on the snow should
  const touch = (e: TouchEvent) => {
    if (held?.fresh) {
      const dx = Math.abs(e.touches[0].clientX - held.sx), dy = Math.abs(e.touches[0].clientY - held.sy)
      if (dy > dx) { const { ball } = held; held = null; balls = balls.filter(b => b !== ball); root.classList.remove('snow-holding'); return }
      held.fresh = false
    }
    if ((held || charm.held) && e.cancelable) e.preventDefault()
  }
  // phones that share their orientation without a prompt can tip the snow sideways (iOS asks first, so it stays off there)
  const lean = (e: DeviceOrientationEvent) => { if (e.gamma != null) tilt = clamp(e.gamma / 45, -1, 1) }

  // ---- lifecycle ----
  const frame = (now: number) => {
    const dt = clamp((now - last) / 1000, .001, .1), n = Math.ceil(dt * 90)
    last = now
    for (let i = 0; i < n; i++) step(dt / n)
    draw()
    raf = requestAnimationFrame(frame)
  }
  const io = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf)
    if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame) }
  })
  measure()
  io.observe(canvas)
  const ro = new ResizeObserver(measure)
  ro.observe(canvas)
  const poll = window.setInterval(measure, 1000) // buttons move while the intro plays and when fonts load
  const off = new AbortController(), opt = { signal: off.signal }
  window.addEventListener('pointermove', move, opt)
  window.addEventListener('pointerdown', down, opt)
  window.addEventListener('pointerup', up, opt)
  window.addEventListener('pointercancel', up, opt)
  window.addEventListener('touchmove', touch, { ...opt, passive: false })
  window.addEventListener('deviceorientation', lean, opt)
  return () => {
    cancelAnimationFrame(raf); clearInterval(poll); io.disconnect(); ro.disconnect(); off.abort()
    root.classList.remove('snow-near', 'snow-holding')
  }
}
