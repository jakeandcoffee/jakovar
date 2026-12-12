import { site } from '../data/site'
import { projects, STATUS, type Status } from '../data/projects'
import { slots } from '../scene/layout'
import type { PanelArt } from '../scene/textures'

/** Glowing status dot (green = live, yellow = in progress), optionally with its label. */
export function StatusDot({ status, label = false }: { status: Status; label?: boolean }) {
  return (
    <span className={`status status-${status}`} title={STATUS[status].label}>
      <span className="status-dot" aria-hidden="true" />
      {label ? STATUS[status].label : <span className="sr-only">{STATUS[status].label}</span>}
    </span>
  )
}

/** Key for the dots on the panels. */
export function StatusLegend() {
  return (
    <div className="legend" aria-label="Project status">
      <StatusDot status="live" label />
      <StatusDot status="progress" label />
    </div>
  )
}

export function Header() {
  return (
    <header className="hud header">
      <a className="logo" href="#" aria-label="Jakovar, back to top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
        <img src="/brand/jakovar-lockup.svg" alt="Jakovar" />
      </a>
      <nav className="nav">
        <a className="pill" href={site.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
        <a className="pill" href={site.links.github} target="_blank" rel="noreferrer">GitHub</a>
        <a className="pill pill-accent" href={site.links.contact}>Let's talk</a>
      </nav>
    </header>
  )
}

export function Intro() {
  return (
    <>
      <h1 className="intro serif">
        {site.introLine1}
        <br />
        <em>{site.introLine2}</em>
      </h1>
      <p className="side side-left">{site.leftBlurb}</p>
      <p className="side side-right">{site.rightBlurb}</p>
    </>
  )
}

export function Footer({ inRoom, onList }: { inRoom: boolean; onList: () => void }) {
  return (
    <div className="hud footer">
      <span className="hint">
        {inRoom ? (
          'W A S D to walk · Right-drag to look around · Drag to spin'
        ) : (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
            Scroll to step into my work
          </>
        )}
      </span>
      <StatusLegend />
      <button className="pill pill-soft" onClick={onList}>
        All projects (list view)
      </button>
    </div>
  )
}

type CaptionProps = {
  slot: number | null
  art: PanelArt[]
  onOpen: (slot: number) => void
}

export function Caption({ slot, art, onOpen }: CaptionProps) {
  const s = slot === null ? null : slots[slot]
  const p = s ? projects[s.project] : null
  return (
    <aside className={`caption ${p ? 'is-on' : ''}`} aria-hidden={!p}>
      {p && s && (
        <>
          <div className="caption-media">
            {p.video ? (
              <video key={p.video} src={p.video} autoPlay muted loop playsInline />
            ) : (
              <img src={art[s.project].thumb()} alt="" />
            )}
          </div>
          <div className="caption-meta">
            <div className="eyebrow">Project {String(s.project + 1).padStart(2, '0')} · {p.kind}</div>
            <StatusDot status={p.status} label />
          </div>
          <div className="caption-title serif">{p.title}</div>
          <p className="caption-text">{p.summary}</p>
          <button className="pill pill-accent" onClick={() => onOpen(s.slot)}>
            View case study
          </button>
        </>
      )}
    </aside>
  )
}

/** Top-of-screen heads-up when someone tries the gallery before scrolling into the room. */
export function ScrollNudge({ show, onGo }: { show: boolean; onGo: () => void }) {
  return (
    <div className={`nudge ${show ? 'is-on' : ''}`} role="status" aria-live="polite">
      {show && (
        <>
          <span className="nudge-arrow" aria-hidden="true">↓</span>
          <span>Scroll all the way down to explore the gallery and the character.</span>
          <button className="nudge-go" onClick={onGo}>
            Take me there
          </button>
        </>
      )}
    </div>
  )
}
