import { useCallback, useEffect, useRef, useState } from 'react'
import { projects } from '../data/projects'
import { site } from '../data/site'
import { StatusDot } from './Overlay'
import type { PanelArt } from '../scene/textures'

type Props = {
  open: boolean
  index: number
  art: PanelArt[]
  onBack: () => void
  onGo: (index: number) => void
}

export function ProjectPage({ open, index, art, onBack, onGo }: Props) {
  const p = projects[index]
  const root = useRef<HTMLDivElement>(null)
  const next = (index + 1) % projects.length
  const more = Array.from({ length: projects.length - 1 }, (_, i) => (index + 1 + i) % projects.length)

  useEffect(() => {
    if (open) {
      root.current?.scrollTo({ top: 0 })
      root.current?.focus({ preventScroll: true })
    }
  }, [open, index])

  return (
    <div ref={root} tabIndex={-1} className={`project ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label={p.title} aria-hidden={!open}>
      <header className="project-header">
        <button className="pill back" onClick={onBack}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Back to the room
        </button>
        <div className="logo"><img src="/brand/jakovar-lockup.svg" alt="Jakovar" /></div>
        <a className="pill pill-accent" href={site.links.contact}>Let's talk</a>
      </header>

      <div className="project-body">
        <div className="project-hero" style={{ background: p.look.bg }}>
          {p.video ? (
            <video key={p.video} src={p.video} poster={p.image} autoPlay muted loop playsInline />
          ) : (
            <img src={art[index].thumb()} alt={`${p.title} screenshot`} />
          )}
        </div>
        <div className="project-info">
          <div className="caption-meta">
            <div className="eyebrow">Case study {String(index + 1).padStart(2, '0')}</div>
            <StatusDot status={p.status} label />
          </div>
          <h2 className="project-title serif">{p.title}</h2>
          <p className="project-summary">{p.summary}</p>
          <dl className="facts">
            <div><dt>Role</dt><dd>{p.role}</dd></div>
            <div><dt>Year</dt><dd>{p.year}</dd></div>
            <div><dt>Stack</dt><dd>{p.stack}</dd></div>
            <div><dt>Client</dt><dd>{p.client}</dd></div>
          </dl>
          <div className="actions">
            <a className="pill pill-light" href={p.url} target="_blank" rel="noreferrer">Visit live site</a>
            <button className="pill" onClick={() => onGo(next)}>Next project</button>
          </div>
        </div>
      </div>

      <MoreWork items={more} art={art} onGo={onGo} resetKey={index} />
    </div>
  )
}

/** "More work": a swipe / drag / arrow carousel of the other projects. */
function MoreWork({ items, art, onGo, resetKey }: { items: number[]; art: PanelArt[]; onGo: (i: number) => void; resetKey: number }) {
  const track = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const drag = useRef({ down: false, x: 0, left: 0, moved: 0 })

  const update = useCallback(() => {
    const t = track.current
    if (!t) return
    setEdges({ start: t.scrollLeft < 4, end: t.scrollLeft + t.clientWidth > t.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    track.current?.scrollTo({ left: 0 })
    update()
  }, [resetKey, update])
  useEffect(() => {
    addEventListener('resize', update)
    return () => removeEventListener('resize', update)
  }, [update])

  // one "page" of cards per arrow press
  const page = (dir: 1 | -1) => {
    const t = track.current
    if (!t) return
    t.scrollBy({ left: dir * t.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  // drag to slide with a mouse (touch already swipes natively)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !track.current) return
    drag.current = { down: true, x: e.clientX, left: track.current.scrollLeft, moved: 0 }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    const t = track.current
    if (!d.down || !t) return
    const dx = e.clientX - d.x
    d.moved = Math.max(d.moved, Math.abs(dx))
    if (d.moved > 4) {
      t.classList.add('is-dragging')
      t.scrollLeft = d.left - dx
    }
  }
  const endDrag = () => {
    drag.current.down = false
    track.current?.classList.remove('is-dragging')
  }

  return (
    <section className="more" aria-label="More work">
      <div className="more-head">
        <span className="more-label">More work</span>
        <div className="more-nav">
          <button className="more-arrow" onClick={() => page(-1)} disabled={edges.start} aria-label="Previous projects">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button className="more-arrow" onClick={() => page(1)} disabled={edges.end} aria-label="Next projects">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>
      <div
        ref={track}
        tabIndex={0}
        className={`more-track ${edges.start ? '' : 'fade-start'} ${edges.end ? '' : 'fade-end'}`}
        onScroll={update}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') page(1)
          if (e.key === 'ArrowLeft') page(-1)
        }}
      >
        {items.map((i) => (
          <button
            key={i}
            className="more-card"
            onClick={(e) => {
              // a drag is not a click
              if (drag.current.moved > 4) return e.preventDefault()
              onGo(i)
            }}
            onDragStart={(e) => e.preventDefault()}
          >
            <span className="more-thumb">
              <img src={art[i].thumb()} alt="" draggable={false} />
            </span>
            <span className="more-title">{projects[i].title}</span>
            <span className="more-kind">{projects[i].kind}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
