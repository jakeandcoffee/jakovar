import { projects } from '../data/projects'
import type { PanelArt } from '../scene/textures'
import { StatusDot, StatusLegend } from './Overlay'

type Props = { open: boolean; art: PanelArt[]; onClose: () => void; onOpen: (index: number) => void }

/** Plain HTML list of every project: the accessible / no-3D way through the work. */
export function ListView({ open, art, onClose, onOpen }: Props) {
  return (
    <div className={`list ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label="All projects" aria-hidden={!open}>
      <div className="list-head">
        <h2 className="serif">All projects</h2>
        <StatusLegend />
        <button className="pill" onClick={onClose}>Close</button>
      </div>
      <ul className="list-grid">
        {projects.map((p, i) => (
          <li key={p.slug}>
            <button className="list-card" onClick={() => onOpen(i)}>
              <img src={art[i].thumb()} alt="" loading="lazy" />
              <span className="list-meta">
                <span className="eyebrow">{String(i + 1).padStart(2, '0')} · {p.kind}</span>
                <StatusDot status={p.status} label />
              </span>
              <span className="list-title serif">{p.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
