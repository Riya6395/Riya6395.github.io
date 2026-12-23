import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { HangingCharacterWidget } from 'swingly/react'
import { data, type Project } from './data'
import { startSnow, type SnowPhase } from './snow'

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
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

// Every audio file in src/assets/audio, collected at build time (a static site cannot list a folder).
// Order is by file name, so prefix them 01-, 02- … to choose it. An empty folder renders no player.
const tracks = Object.entries(import.meta.glob<string>('./assets/audio/*.{mp3,m4a,aac,ogg,oga,opus,wav,flac,webm}', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([path, url]) => ({ url, name: path.split('/').pop()!.replace(/\.[^.]+$/, '').replace(/^\d+[-_ .]+/, '').replace(/[-_]+/g, ' ') }))

const BANDS = [2, 4, 7, 11, 17, 26]
const icon = (d: string) => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={d} fill="currentColor" /></svg>

function Player() {
  const ref = useRef<HTMLAudioElement>(null)
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const bars = useRef<HTMLElement[]>([])
  const graph = useRef<{ ctx: AudioContext; an: AnalyserNode } | null>(null)
  const toggle = () => {
    // the audio graph is built inside the click, since Safari only lets a user gesture start an AudioContext
    if (!graph.current && 'AudioContext' in window) {
      const ctx = new AudioContext(), an = ctx.createAnalyser()
      an.fftSize = 256 // 128 bands of ~170 Hz each
      ctx.createMediaElementSource(ref.current!).connect(an)
      an.connect(ctx.destination)
      graph.current = { ctx, an }
    }
    graph.current?.ctx.resume()
    setPlaying(!playing)
  }
  // wraps both ways: next on the last track goes to the first, previous on the first goes to the last
  const go = (step: number) => { setI(x => (x + step + tracks.length) % tracks.length); ref.current!.currentTime = 0 } // reset also covers a single track, whose src never changes
  useEffect(() => {
    const a = ref.current!
    if (!playing) { a.pause(); return }
    // blocked or broken file: show it as paused; an AbortError only means we switched tracks mid-load
    a.play().catch((e: DOMException) => { if (e.name !== 'AbortError') setPlaying(false) })
    if (!graph.current || reduce) return
    // bars follow six bands spread from ~350 Hz to ~4.5 kHz, where most music sits
    const an = graph.current.an, data = new Uint8Array(an.frequencyBinCount), els = bars.current
    let raf = 0
    const draw = () => {
      an.getByteFrequencyData(data)
      els.forEach((b, k) => { b.style.transform = `scaleY(${0.15 + (data[BANDS[k]] / 255) * 0.85})` })
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(raf); els.forEach(b => { b.style.transform = '' }) }
  }, [playing, i])
  return (
    <div className="player" role="region" aria-label={`music player: ${tracks[i].name}`}>
      <audio ref={ref} src={tracks[i].url} preload="metadata" loop={tracks.length === 1} onEnded={() => go(1)} />
      <span className={`pl-wave${playing ? ' on' : ''}`} aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map(k => <i key={k} ref={el => { if (el) bars.current[k] = el }} />)}
      </span>
      <button type="button" aria-label="previous track" onClick={() => go(-1)}>{icon('M6 5h2v14H6zM20 5v14L9 12z')}</button>
      <button type="button" className="pl-play" aria-label={playing ? 'pause' : 'play'} onClick={toggle}>
        {playing ? icon('M7 5h3.5v14H7zM13.5 5H17v14h-3.5z') : icon('M8 5v14l11-7z')}
      </button>
      <button type="button" aria-label="next track" onClick={() => go(1)}>{icon('M16 5h2v14h-2zM4 5v14l11-7z')}</button>
    </div>
  )
}

// snow and santa cap: 20 December to 5 January, every year, by the visitor's own clock
const isWinter = (d: Date) => (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 5)
const winter = isWinter(new Date())

function SantaCap() {
  return (
    <svg className="santa" viewBox="0 0 120 92">
      <path d="M14 70C18 34 44 6 74 8c22 2 34 18 34 40-8-10-14-14-22-13 6 10 9 22 10 35Z" fill="#d6323f" />
      <path d="M74 8c22 2 34 18 34 40-8-10-14-14-22-13C82 24 74 18 62 17Z" fill="#a81f2e" />
      <rect x="4" y="62" width="102" height="25" rx="12.5" fill="#f7f9fd" />
      <path d="M14 80c20 6 62 6 84 0" fill="none" stroke="#c3cfe2" strokeWidth="4" strokeLinecap="round" />
      <circle cx="107" cy="50" r="12" fill="#f7f9fd" />
      <path d="M99 56a12 12 0 0 0 15 2" fill="none" stroke="#c3cfe2" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

function Letters({ text, start }: { text: string; start: number }) {
  return [...text].map((c, i) => <span key={i} className="ch" style={{ '--i': start + i } as CSSProperties}>{c}</span>)
}

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<SnowPhase>('build')
  useEffect(() => {
    return startSnow(ref.current!, ref.current!.parentElement!, setPhase)
  }, [])
  return (
    <>
      <canvas className="snow" ref={ref} aria-hidden="true" />
      <p className="snow-hint label" key={phase} aria-hidden="true">{data.hero.snowHints[phase]}</p>
    </>
  )
}

// panda art: Swingly (MIT), cropped to the character so its empty margins don't block clicks
const panda = {
  character: { name: 'panda hanging from a bamboo swing' },
  main: { file: `${import.meta.env.BASE_URL}panda.png`, width: 200, height: 512, anchorPoint: { x: .5, y: 0 } },
}

function Hero() {
  const h = data.hero
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [k, setK] = useState(0)
  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => setK(x => (x + 1) % h.roles.length), 2000)
    return () => clearInterval(id)
  }, [h.roles.length])
  return (
    <header className="hero" id="top" ref={setEl}>
      {h.photo && <img className="hero-bg" src={h.photo} alt="" fetchPriority="high" />}
      <p className="kicker label">{h.kicker} <span className="pill">{h.location}</span></p>
      <h1 aria-label={`${h.firstName} ${h.lastName}`}>
        <span className="w" aria-hidden="true"><Letters text={h.firstName} start={0} />{winter && <SantaCap />}</span>{' '}
        <mark className="w" aria-hidden="true"><Letters text={h.lastName} start={h.firstName.length} /></mark>
      </h1>
      {/* key remount replays the flip animation on every word change */}
      <p className="role">{h.rolePrefix} <span className="rot" key={k}>{h.roles[k]}</span> {h.roleSuffix}</p>
      <div className="cta">
        <a className="btn" href={h.primaryCta.href}>{h.primaryCta.label}</a>
        <a className="btn ghost" href={h.secondaryCta.href}>{h.secondaryCta.label}</a>
        <Resume className="btn ghost" />
      </div>
      {/* the rope is part of the art; the negative offset tucks its end behind the nav */}
      <HangingCharacterWidget mountTarget={el} assets={panda} baseUrl={document.baseURI} offset={{ x: 8, y: -14 }}
        threadLength={0} showThread={false} width={window.innerWidth < 760 ? 58 : 88} idleSwing={!reduce} zIndex={1} />
      {!reduce && winter && <Snow />}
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

export default function App() {
  useEffect(() => {
    document.title = data.meta.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', data.meta.description)
  }, [])

  return (
    <div className="site">
      <SoonToast />
      {tracks.length > 0 && <Player />}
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
  )
}
