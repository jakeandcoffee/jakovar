import { useEffect, useRef } from 'react'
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
  const more = Array.from({ length: Math.min(6, projects.length - 1) }, (_, i) => (index + 1 + i) % projects.length)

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
        <div className="logo serif">{site.name}</div>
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

      <div className="more">
        <span className="more-label">More work</span>
        {more.map((i) => (
          <button key={i} className="more-thumb" onClick={() => onGo(i)} aria-label={projects[i].title}>
            <img src={art[i].thumb()} alt="" />
          </button>
        ))}
      </div>
    </div>
  )
}
