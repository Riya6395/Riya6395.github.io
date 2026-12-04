import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { data, type Project } from './data'

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const canHover = window.matchMedia('(hover: hover)').matches
const pad = (n: number) => String(n).padStart(2, '0')

function Nav() {
  const [open, setOpen] = useState(false)
  const { logo, status, links } = data.nav
  return (
    <nav className="nav">
      <a className="logo" href="#top">{logo}<b>.</b></a>
      <div className="navlinks">{links.map(l => <a key={l.href} href={l.href}>{l.label}</a>)}<Resume /></div>
      <span className="status label"><i className="dot" /> {status}</span>
      <button className="menu" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>{open ? 'close' : 'menu'}</button>
      <div id="mobile-nav" className={`mobile${open ? ' open' : ''}`} onClick={() => setOpen(false)}>
        {links.map(l => <a key={l.href} href={l.href}>{l.label}</a>)}<Resume />
      </div>
    </nav>
  )
}

const SOON = 'resume-soon'

function Resume({ className }: { className?: string }) {
  const { label, url } = data.resume
  return url
    ? <a className={className} href={url} target="_blank" rel="noreferrer">{label}</a>
    : <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(SOON))}>{label}</button>
}

// one toast at page level, so it still shows when the click came from the (closing) mobile menu
function SoonToast() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    let t = 0
    const on = () => { setShow(true); clearTimeout(t); t = window.setTimeout(() => setShow(false), 2500) }
    window.addEventListener(SOON, on)
    return () => { window.removeEventListener(SOON, on); clearTimeout(t) }
  }, [])
  return <div className="soon"><span className={`toast${show ? ' show' : ''}`} role="status">{show ? data.resume.soon : ''}</span></div>
}

function Letters({ text, start }: { text: string; start: number }) {
  return [...text].map((c, i) => <span key={i} className="ch" style={{ '--i': start + i } as CSSProperties}>{c}</span>)
}

// Colour blobs floating behind the whole page (the glass needs colour to bend); the cursor shoves them
function Physics() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext('2d')!
    const css = getComputedStyle(cv)
    const fills = ['--sage', '--rose', '--peach', '--sky'].map(v => css.getPropertyValue(v).trim())
    let w = 0, h = 0, raf = 0
    const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0 }
    const balls: { x: number; y: number; vx: number; vy: number; r: number; c: string }[] = []
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      w = innerWidth; h = innerHeight
      cv.width = w * dpr; cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!balls.length) {
        const small = w < 600, n = small ? 7 : 11
        for (let i = 0; i < n; i++) {
          const r = (small ? 36 : 56) + Math.random() * (small ? 44 : 90)
          balls.push({ x: r + Math.random() * (w - 2 * r), y: r + Math.random() * (h - 2 * r), vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, r, c: fills[i % fills.length] })
        }
      }
    }
    const step = () => {
      for (const b of balls) {
        b.vx *= 0.998; b.vy *= 0.998
        if (Math.hypot(b.vx, b.vy) < 0.6) { b.vx += (Math.random() - 0.5) * 0.15; b.vy += (Math.random() - 0.5) * 0.15 } // never fully stop
        const dx = b.x - mouse.x, dy = b.y - mouse.y, dist = Math.hypot(dx, dy), reach = b.r + 60
        if (dist < reach && dist > 0) { // cursor pushes away, plus a bit of its own momentum
          const f = (reach - dist) / reach
          b.vx += (dx / dist) * f * 2 + mouse.vx * f * 0.2
          b.vy += (dy / dist) * f * 2 + mouse.vy * f * 0.2
        }
        b.x += b.vx; b.y += b.vy
        if (b.x < b.r) { b.x = b.r; b.vx *= -0.9 } else if (b.x > w - b.r) { b.x = w - b.r; b.vx *= -0.9 }
        if (b.y < b.r) { b.y = b.r; b.vy *= -0.9 } else if (b.y > h - b.r) { b.y = h - b.r; b.vy *= -0.9 }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), min = a.r + b.r
        if (dist >= min || dist === 0) continue
        const nx = dx / dist, ny = dy / dist, ma = a.r * a.r, mb = b.r * b.r, push = (min - dist) / (ma + mb)
        a.x -= nx * push * mb; a.y -= ny * push * mb; b.x += nx * push * ma; b.y += ny * push * ma
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (rel < 0) { // elastic-ish impulse weighted by area as mass
          const imp = (-1.8 * rel) / (1 / ma + 1 / mb)
          a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny; b.vx += (imp / mb) * nx; b.vy += (imp / mb) * ny
        }
      }
      mouse.vx *= 0.8; mouse.vy *= 0.8
    }
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = b.c; ctx.fill() }
    }
    const loop = () => { step(); draw(); raf = requestAnimationFrame(loop) }
    const move = (e: PointerEvent) => {
      if (mouse.x > -1e3) { mouse.vx = e.clientX - mouse.x; mouse.vy = e.clientY - mouse.y }
      mouse.x = e.clientX; mouse.y = e.clientY
    }
    const leave = () => { mouse.x = mouse.y = -1e4 }
    resize()
    addEventListener('resize', resize); addEventListener('pointermove', move); document.documentElement.addEventListener('pointerleave', leave)
    if (reduce) draw() // stay still
    else loop()
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave) }
  }, [])
  return <canvas ref={ref} className="physics" aria-hidden="true" />
}

function Hero() {
  const h = data.hero
  const [k, setK] = useState(0)
  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => setK(x => (x + 1) % h.roles.length), 2000)
    return () => clearInterval(id)
  }, [h.roles.length])
  return (
    <header className="hero" id="top">
      <div className="badge" aria-hidden="true">
        <svg viewBox="0 0 120 120"><defs><path id="pc" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" /></defs><text><textPath href="#pc">{h.badge}</textPath></text></svg>
        <span className="core">↓</span>
      </div>
      <span className="star" aria-hidden="true">✦</span>
      <p className="kicker label">{h.kicker}</p>
      <h1 aria-label={`${h.firstName} ${h.lastName}`}>
        <span className="w" aria-hidden="true"><Letters text={h.firstName} start={0} /></span>{' '}
        <mark className="w" aria-hidden="true"><Letters text={h.lastName} start={h.firstName.length} /></mark>
        <span className="pill label" aria-hidden="true">{h.location}</span>
      </h1>
      {/* key remount replays the flip animation on every word change */}
      <p className="role">{h.rolePrefix} <span className="rot" key={k}>{h.roles[k]}</span> {h.roleSuffix}</p>
      <div className="cta">
        <a className="btn" href={h.primaryCta.href}>{h.primaryCta.label}</a>
        <a className="btn ghost" href={h.secondaryCta.href}>{h.secondaryCta.label}</a>
        <Resume className="btn ghost" />
      </div>
    </header>
  )
}

function Band({ cls, items }: { cls: string; items: string[] }) {
  const loop = [...items, ...items, ...items, ...items] // track slides -50%, so content must repeat
  return <div className={`band ${cls}`}><div className="track">{loop.map((t, i) => <span key={i} className="item">{t}</span>)}</div></div>
}

function Clock() {
  const tz = data.about.timeZone
  const read = () => { try { return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }) } catch { return '--:--' } }
  const [t, setT] = useState(read)
  useEffect(() => { const id = setInterval(() => setT(read()), 30000); return () => clearInterval(id) })
  const hr = +t.slice(0, 2)
  const msg = Number.isNaN(hr) ? 'probably awake' : hr < 6 ? 'definitely should be asleep' : hr < 12 ? 'coffee in hand' : hr < 18 ? 'deep in code' : 'night-owl mode on'
  return <><div className="t">{t}</div><span className="label">{msg}</span></>
}

function SectionHead({ title, n }: { title: string; n: number }) {
  return <div className="sh"><h2>{title}</h2><span className="label">({pad(n)})</span></div>
}

function About() {
  const a = data.about
  return (
    <section id="about">
      <SectionHead title={a.heading} n={1} />
      <div className="bento">
        <div className="tile photo">
          {a.photo ? <img src={a.photo} alt={`${data.hero.firstName} ${data.hero.lastName}`} /> : <><i className="c c1" /><i className="c c2" /><span className="label">{a.photoLabel}</span></>}
        </div>
        <div className="tile bio"><p>{a.bio}</p><p>{a.bioMore}</p></div>
        <div className="tile now">
          <h3 className="label">currently</h3>
          <ul>{a.currently.map(c => <li key={c.label}><b>{c.label}</b><span>{c.value}</span></li>)}</ul>
        </div>
        <div className="tile kit">
          <h3 className="label">toolkit</h3>
          <div className="chips">{a.toolkit.map(t => <span key={t} className="chip">{t}</span>)}</div>
        </div>
        <div className="tile clock"><h3 className="label">my local time</h3><Clock /></div>
      </div>
    </section>
  )
}

function Card({ p }: { p: Project }) {
  const external = p.url.startsWith('http')
  return (
    <a className={`card${p.wide ? ' wide' : ''}`} href={p.url}
      {...(external && { target: '_blank', rel: 'noreferrer' })}>
      <div className={`thumb ${p.accent}`}>
        {p.image ? <img src={p.image} alt="" /> : <><i className="shape s1" /><i className="shape s2" />{p.accent === 'peach' && <i className="shape s3" />}</>}
        <span className="view" aria-hidden="true">↗</span>
      </div>
      <div className="meta"><h3>{p.title}</h3><span className="label">{p.year}</span></div>
      <p>{p.description}</p>
    </a>
  )
}

function Contact() {
  const c = data.contact
  const [toast, setToast] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(c.email) } catch { /* clipboard blocked: the mailto link still works */ }
    setToast(true)
    setTimeout(() => setToast(false), 2200)
  }
  return (
    <section id="contact" className="contact">
      <p className="label">{c.kicker}</p>
      <a className="big" href={`mailto:${c.email}`}>{c.cta} <span className="arr">↗</span></a>
      <div className="row">
        <button className="btn" onClick={copy}>{c.copyLabel}</button>
        {c.socials.map(s => <a key={s.label} className="soc" href={s.url} {...(s.url.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>{s.label} ↗</a>)}
      </div>
      <p style={{ margin: '16px 0 0' }}><span className={`toast${toast ? ' show' : ''}`} role="status">{toast ? `${c.email} — ${c.copiedMessage}` : ''}</span></p>
    </section>
  )
}

function Cursor() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (reduce || !canHover) return
    let x = -100, y = -100, cx = x, cy = y, raf = 0
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY
      ref.current?.classList.toggle('big2', !!(e.target as Element).closest?.('a,button,mark,.chip'))
    }
    const loop = () => {
      cx += (x - cx) * 0.18; cy += (y - cy) * 0.18
      if (ref.current) ref.current.style.transform = `translate(${cx}px,${cy}px)`
      raf = requestAnimationFrame(loop)
    }
    window.addEventListener('pointermove', move)
    loop()
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [])
  return reduce || !canHover ? null : <div className="cursor" ref={ref} aria-hidden="true" />
}

export default function App() {
  useEffect(() => {
    document.title = data.meta.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', data.meta.description)
  }, [])

  return (
    <>
    <Physics />
    <div className="site">
      <Cursor />
      <SoonToast />
      <div className="nav-wrap"><div className="in-w"><Nav /></div></div>
      <div className="in-w"><Hero /></div>

      <div className="marquee" aria-hidden="true">
        <Band cls="a" items={data.marquee.skills} />
        <Band cls="b" items={data.marquee.shoutouts} />
      </div>

      <main className="in-w">
        <About />

        <section id="work">
          <SectionHead title={data.work.heading} n={data.work.projects.length} />
          <div className="work">{data.work.projects.map(p => <Card key={p.title} p={p} />)}</div>
          <div className="more"><a className="btn" href={data.work.more.url} target="_blank" rel="noreferrer">{data.work.more.label}</a></div>
        </section>

        <Contact />

        <footer className="label"><span>{data.footer.text}</span><a href="#top">{data.footer.backToTop}</a></footer>
      </main>
    </div>
    </>
  )
}
