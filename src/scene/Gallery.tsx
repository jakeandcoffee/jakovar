import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { COLS, PANEL_H, PANEL_W, R, slots, type Slot } from './layout'
import { clamp, damp, motion } from './motion'
import { makeGlowTexture, type PanelArt } from './textures'

/** A curved strip of the cylinder centered on local -Z, with UVs facing the inside. */
function arcGeometry(radius: number, width: number, height: number) {
  const theta = width / radius
  const g = new THREE.CylinderGeometry(radius, radius, height, 24, 1, true, Math.PI - theta / 2, theta)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
  return g
}

type Props = {
  art: PanelArt[]
  interactive: boolean
  hovered: number | null
  active: number | null
  onHover: (slot: number | null) => void
  onSelect: (slot: number) => void
}

// ── intro: the ring forms on load, panels swirling out from the center one after another ──
const INTRO_STAGGER = 1.1 // seconds from the first panel to the last
const INTRO_PANEL = 1.3 // seconds each panel takes to settle
const INTRO_TOTAL = INTRO_STAGGER + 0.3 + INTRO_PANEL
const intro = { t: 0, start: -1, skip: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches }

/** 0 → 1 for one panel, with a small overshoot as it lands. */
function introFor(slot: Slot) {
  if (intro.skip) return 1
  const delay = (slot.col / COLS) * INTRO_STAGGER + slot.row * 0.15
  const k = clamp((intro.t - delay) / INTRO_PANEL)
  const c = 1.4 // ease-out-back
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2)
}

export function Gallery({ art, interactive, hovered, active, onHover, onSelect }: Props) {
  const group = useRef<THREE.Group>(null)
  const shared = useMemo(
    () => ({
      panel: arcGeometry(R, PANEL_W, PANEL_H),
      glow: arcGeometry(R + 0.05, PANEL_W + 1.3, PANEL_H + 1.3),
      glowTex: makeGlowTexture(),
    }),
    [],
  )

  useFrame(() => {
    // wall-clock time, so a slow first few frames don't stretch the intro out
    if (intro.t < INTRO_TOTAL) {
      const now = performance.now()
      if (intro.start < 0) intro.start = now
      intro.t = (now - intro.start) / 1000
    }
    // the whole ring unwinds as it forms
    const e = intro.skip ? 1 : 1 - Math.pow(1 - clamp(intro.t / INTRO_TOTAL), 3)
    if (group.current) group.current.rotation.y = motion.spin - (1 - e) * 1.8
  })

  return (
    <group ref={group}>
      {slots.map((s) => (
        <Panel
          key={s.slot}
          slot={s}
          art={art[s.project]}
          shared={shared}
          hovered={hovered === s.slot}
          isActive={active === s.slot}
          interactive={interactive}
          onHover={onHover}
          onSelect={onSelect}
        />
      ))}
    </group>
  )
}

type PanelProps = {
  slot: Slot
  art: PanelArt
  shared: { panel: THREE.BufferGeometry; glow: THREE.BufferGeometry; glowTex: THREE.Texture }
  hovered: boolean
  isActive: boolean
  interactive: boolean
  onHover: (slot: number | null) => void
  onSelect: (slot: number) => void
}

function Panel({ slot, art, shared, hovered, isActive, interactive, onHover, onSelect }: PanelProps) {
  const holder = useRef<THREE.Group>(null)
  const lift = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const glowMat = useRef<THREE.MeshBasicMaterial>(null)
  const k = useRef(0)

  useFrame((_, dt) => {
    // intro: grow out from the center of the ring and rise into its row
    const e = introFor(slot)
    if (holder.current) {
      holder.current.scale.setScalar(Math.max(0.001, 0.12 + 0.88 * e))
      holder.current.position.y = slot.y * Math.min(1, e) - (1 - Math.min(1, e)) * 6
    }
    const appear = clamp(e * 1.6)

    k.current = damp(k.current, hovered ? 1 : 0, 9, Math.min(dt, 0.05))
    const v = k.current
    if (lift.current) {
      lift.current.position.z = v * 1.2 // toward the center of the room
      lift.current.scale.setScalar(1 + v * 0.03)
    }
    if (glowMat.current) glowMat.current.opacity = v * 0.8
    if (mat.current) mat.current.opacity = (isActive ? 1 : 1 - motion.fly) * appear
  })

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (interactive) onHover(slot.slot)
  }
  const out = () => interactive && onHover(null)
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (!interactive || motion.dragMoved > 6) return
    onSelect(slot.slot)
  }

  return (
    <group ref={holder} rotation-y={slot.angle} position-y={slot.y}>
      <group ref={lift}>
        <mesh geometry={shared.glow} raycast={() => null} renderOrder={3}>
          <meshBasicMaterial
            ref={glowMat}
            map={shared.glowTex}
            side={THREE.BackSide}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
            fog={false}
          />
        </mesh>
        <mesh geometry={shared.panel} onPointerOver={over} onPointerOut={out} onClick={click} renderOrder={2}>
          <meshBasicMaterial ref={mat} map={art.texture} side={THREE.BackSide} transparent alphaTest={0.02} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}
