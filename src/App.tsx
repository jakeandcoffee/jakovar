import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { projects } from './data/projects'
import { site } from './data/site'
import { CameraRig } from './scene/CameraRig'
import { Gallery } from './scene/Gallery'
import { Room } from './scene/Room'
import { CAM_TOP_Y, COLS, slotForProject, slots } from './scene/layout'
import { clamp, easeInOut, motion } from './scene/motion'
import { makePanelArt } from './scene/textures'
import { Caption, Footer, Header, Intro, ScrollNudge } from './ui/Overlay'
import { ListView } from './ui/ListView'
import { ProjectPage } from './ui/ProjectPage'

type Mode = 'explore' | 'flying' | 'project' | 'returning'

const slugFromHash = () => location.hash.match(/^#\/work\/([\w-]+)/)?.[1] ?? null
const hashFor = (i: number) => `#/work/${projects[i].slug}`

export default function App() {
  const ready = useFontsReady()
  const art = useMemo(() => (ready ? projects.map(makePanelArt) : null), [ready])
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  const [mode, setMode] = useState<Mode>('explore')
  const [inRoom, setInRoom] = useState(false)
  const [hovered, setHovered] = useState<number | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [broken, setBroken] = useState<number | null>(null) // panel the character punched through
  const [projectIdx, setProjectIdx] = useState(0)
  const [listOpen, setListOpen] = useState(false)
  const modeRef = useRef(mode)
  modeRef.current = mode

  // ── scroll drives the dive ───────────────────────────────────────────
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight
      const t = max > 0 ? clamp(scrollY / max) : 0
      motion.target = t
      setInRoom(t > 0.9)
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [])

  const interactive = inRoom && mode === 'explore'

  // ── heads-up: the gallery and the character only respond once you've scrolled all the way in ──
  const [nudge, setNudge] = useState(false)
  const nudgeTimer = useRef<number | undefined>(undefined)
  const showNudge = useCallback(() => {
    if (inRoom || mode !== 'explore' || listOpen) return
    setNudge(true)
    clearTimeout(nudgeTimer.current)
    nudgeTimer.current = window.setTimeout(() => setNudge(false), 3500)
  }, [inRoom, mode, listOpen])
  useEffect(() => {
    if (inRoom) setNudge(false)
  }, [inRoom])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code) && !e.metaKey && !e.ctrlKey && !e.altKey) showNudge()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [showNudge])
  // a slow, eased glide down into the room (the browser's own smooth scroll is too quick to enjoy)
  const scrollIn = useCallback(() => {
    setNudge(false)
    const end = document.documentElement.scrollHeight - innerHeight
    if (reducedMotion) return window.scrollTo(0, end)
    const start = scrollY
    const t0 = performance.now()
    const DURATION = 2800
    let cancelled = false
    const stop = () => (cancelled = true)
    // any wheel / touch / key from the visitor takes over
    addEventListener('wheel', stop, { once: true, passive: true })
    addEventListener('touchstart', stop, { once: true, passive: true })
    addEventListener('keydown', stop, { once: true })
    const step = (now: number) => {
      if (cancelled) return
      const k = Math.min(1, (now - t0) / DURATION)
      window.scrollTo(0, start + (end - start) * easeInOut(k))
      if (k < 1) requestAnimationFrame(step)
      else {
        removeEventListener('wheel', stop)
        removeEventListener('touchstart', stop)
        removeEventListener('keydown', stop)
      }
    }
    requestAnimationFrame(step)
  }, [reducedMotion])

  useEffect(() => {
    motion.walk = interactive && !listOpen
  }, [interactive, listOpen])

  useEffect(() => {
    if (!interactive) {
      setHovered(null)
      setPreview(null)
      motion.hovering = false
    }
  }, [interactive])

  // ── focusing a panel ─────────────────────────────────────────────────
  const focusSlot = useCallback((slot: number, _instant = false) => {
    const s = slots[slot]
    setActive(slot)
    setProjectIdx(s.project)
    // keep the ring exactly where it is; the camera flies to the panel from the current view
    motion.focusSpin = motion.spin
    const a = s.angle + motion.spin // the panel's direction in the world
    motion.flyYaw = motion.viewYaw + Math.atan2(Math.sin(a - motion.viewYaw), Math.cos(a - motion.viewYaw))
    motion.flyY = s.y
  }, [])

  const flyTo = useCallback(
    (slot: number) => {
      focusSlot(slot)
      setHovered(null)
      setPreview(null)
      motion.hovering = false
      setMode('flying')
      const flyIn = () => {
        motion.flyTarget = 1
        motion.onArrive = () => {
          setMode('project')
          history.pushState({ work: true }, '', hashFor(slots[slot].project))
        }
      }
      if (reducedMotion || !site.avatarUrl) return flyIn()

      // the character leaps at the panel and punches it; the glass shatters, then we fly through
      let done = false
      const hit = () => {
        if (done) return
        done = true
        motion.onHit = null
        setBroken(slot)
        motion.shake = 1
        // let the shards fly in the close-up, then pop the project up over it
        window.setTimeout(() => {
          motion.onArrive = null
          motion.flyTarget = 1 // the camera settles at the panel behind the page
          setMode('project')
          history.pushState({ work: true }, '', hashFor(slots[slot].project))
        }, 950)
      }
      motion.strike = { yaw: motion.flyYaw, y: slots[slot].y }
      motion.onHit = hit
      // never get stuck if the character isn't there to take the swing
      window.setTimeout(() => {
        if (!done && !motion.strike?.started) {
          motion.strike = null
          hit()
        }
      }, 1200)
    },
    [focusSlot, reducedMotion],
  )

  /** Open a project page without the fly-in (list view, deep link, back/forward). */
  const openDirect = useCallback(
    (index: number, push: boolean) => {
      focusSlot(slotForProject(index).slot, true)
      setListOpen(false)
      window.scrollTo(0, document.documentElement.scrollHeight)
      motion.target = motion.progress = 1
      motion.onArrive = null
      motion.flyTarget = motion.flyLinear = motion.fly = 1
      setMode('project')
      if (push) history.pushState({ work: true }, '', hashFor(index))
    },
    [focusSlot],
  )

  const closeProject = useCallback(() => {
    setMode('returning')
    motion.onArrive = null
    motion.flyTarget = 0
    motion.onLeave = () => {
      motion.onLeave = null
      motion.focusSpin = null
      setActive(null)
      setBroken(null)
      setMode('explore')
    }
  }, [])

  const back = useCallback(() => {
    if (history.state?.work) history.back()
    else {
      history.replaceState(null, '', location.pathname + location.search)
      closeProject()
    }
  }, [closeProject])

  const goToProject = useCallback(
    (index: number) => {
      focusSlot(slotForProject(index).slot, true)
      history.replaceState(history.state, '', hashFor(index))
    },
    [focusSlot],
  )

  // ── URL ↔ state ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!art) return
    const sync = () => {
      const slug = slugFromHash()
      const idx = slug ? projects.findIndex((p) => p.slug === slug) : -1
      const m = modeRef.current
      if (idx >= 0) {
        if (m === 'project') focusSlot(slotForProject(idx).slot, true)
        else if (m !== 'flying') openDirect(idx, false)
      } else if (m === 'project' || m === 'flying') closeProject()
    }
    sync()
    addEventListener('popstate', sync)
    return () => removeEventListener('popstate', sync)
  }, [art, focusSlot, openDirect, closeProject])

  // ── pointer: drag to spin, and where the avatar looks ────────────────
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      motion.pointerX = (e.clientX / innerWidth) * 2 - 1
      motion.pointerY = (e.clientY / innerHeight) * 2 - 1
    }
    addEventListener('pointermove', onMove)
    return () => removeEventListener('pointermove', onMove)
  }, [])

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button === 2 && interactive) return orbitView(e)
    if (modeRef.current !== 'explore' || e.button !== 0) return
    motion.dragging = true
    motion.dragMoved = 0
    let lastX = e.clientX
    let lastT = performance.now()
    document.body.classList.add('is-dragging')
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - lastX
      const now = performance.now()
      const dt = Math.max(8, now - lastT) / 1000
      lastX = ev.clientX
      lastT = now
      motion.dragMoved += Math.abs(dx)
      const d = (-dx / innerWidth) * 2.4
      motion.spin += d
      motion.spinVel = clamp((d / dt) * 0.8, -5, 5)
    }
    const up = () => {
      motion.dragging = false
      document.body.classList.remove('is-dragging')
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }

  /** Right-drag: orbit the camera around the room. */
  const orbitView = (e: React.PointerEvent) => {
    e.preventDefault()
    let lastX = e.clientX
    let lastY = e.clientY
    document.body.classList.add('is-orbiting')
    const move = (ev: PointerEvent) => {
      // drag right → the scene moves right with the hand
      motion.viewYaw += ((ev.clientX - lastX) / innerWidth) * Math.PI * 1.5
      motion.viewEl = clamp(motion.viewEl + ((ev.clientY - lastY) / innerHeight) * 1.6, -0.12, 0.7)
      lastX = ev.clientX
      lastY = ev.clientY
    }
    const up = (ev: PointerEvent) => {
      if (ev.type === 'pointerup' && ev.button !== 2) return
      document.body.classList.remove('is-orbiting')
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }

  // ── hover + sticky preview card ──────────────────────────────────────
  const onHover = useCallback((slot: number | null) => {
    setHovered(slot)
    motion.hovering = slot !== null
    setPreview(slot) // shows on hover, hides the moment the pointer leaves a panel
  }, [])

  useEffect(() => {
    document.body.classList.toggle('is-hovering', hovered !== null)
  }, [hovered])

  // ── keyboard + scroll lock ───────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (listOpen) setListOpen(false)
        else if (modeRef.current === 'project') back()
      }
      if (modeRef.current === 'explore' && inRoom && !listOpen) {
        const step = (Math.PI * 2) / COLS
        if (e.key === 'ArrowLeft') motion.spinVel = step * 1.6
        if (e.key === 'ArrowRight') motion.spinVel = -step * 1.6
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [listOpen, inRoom, back])

  useEffect(() => {
    document.body.classList.toggle('is-locked', mode === 'project' || listOpen)
    document.body.dataset.mode = mode
  }, [mode, listOpen])

  return (
    <>
      <div className="bg bg-top" />
      <div className="bg bg-room" />

      <div className="stage" onPointerDown={onPointerDown} onContextMenu={(e) => interactive && e.preventDefault()}>
        {art && (
          <Canvas
            camera={{ fov: 50, near: 0.1, far: 200, position: [0, CAM_TOP_Y, 0] }}
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: true }}
            shadows="percentage"
          >
            <CameraRig reducedMotion={reducedMotion} />
            <Gallery art={art} interactive={interactive} hovered={hovered} active={active} broken={broken} onHover={onHover} onSelect={flyTo} onLocked={showNudge} />
            <Room />
          </Canvas>
        )}
      </div>

      <Header />
      <Intro />
      <Footer inRoom={inRoom} onList={() => setListOpen(true)} />
      <ScrollNudge show={nudge} onGo={scrollIn} />

      {art && (
        <>
          <Caption
            slot={interactive ? preview : null}
            art={art}
            onOpen={flyTo}
          />
          <ProjectPage open={mode === 'project'} index={projectIdx} art={art} onBack={back} onGo={goToProject} />
          <ListView open={listOpen} art={art} onClose={() => setListOpen(false)} onOpen={(i) => openDirect(i, true)} />
        </>
      )}

      {/* scroll distance for the dive from overhead into the room */}
      <div className="scroll-spacer" aria-hidden="true" />
    </>
  )
}

function useFontsReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const fonts = Promise.all([
      document.fonts.load('400 104px "Instrument Serif"'),
      document.fonts.load('500 28px Inter'),
      document.fonts.load('600 28px Inter'),
    ])
    const timeout = new Promise((r) => setTimeout(r, 2500))
    Promise.race([fonts, timeout]).finally(() => setReady(true))
  }, [])
  return ready
}
