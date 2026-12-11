import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { COLS, PANEL_H, PANEL_W, R, slots, type Slot } from './layout'
import { clamp, damp, motion } from './motion'
import { makeGlowTexture, makeRadialGlow, type PanelArt } from './textures'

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
  broken: number | null
  onHover: (slot: number | null) => void
  onSelect: (slot: number) => void
  /** hovered or clicked before the visitor has scrolled into the room */
  onLocked?: () => void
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

export function Gallery({ art, interactive, hovered, active, broken, onHover, onSelect, onLocked }: Props) {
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
          broken={broken === s.slot}
          interactive={interactive}
          onHover={onHover}
          onSelect={onSelect}
          onLocked={onLocked}
        />
      ))}
      {broken !== null && <Shatter key={broken} slot={slots[broken]} art={art[slots[broken].project]} />}
    </group>
  )
}

type PanelProps = {
  slot: Slot
  art: PanelArt
  shared: { panel: THREE.BufferGeometry; glow: THREE.BufferGeometry; glowTex: THREE.Texture }
  hovered: boolean
  isActive: boolean
  broken: boolean
  interactive: boolean
  onHover: (slot: number | null) => void
  onSelect: (slot: number) => void
  onLocked?: () => void
}

function Panel({ slot, art, shared, hovered, isActive, broken, interactive, onHover, onSelect, onLocked }: PanelProps) {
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
    else onLocked?.()
  }
  const out = () => interactive && onHover(null)
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (motion.dragMoved > 6) return
    if (!interactive) return onLocked?.()
    onSelect(slot.slot)
  }

  return (
    <group ref={holder} rotation-y={slot.angle} position-y={slot.y}>
      <group ref={lift} visible={!broken}>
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
        {isActive && (
          <mesh geometry={shared.panel} raycast={() => null} renderOrder={2}>
            <meshBasicMaterial color="#a8c8ff" side={THREE.FrontSide} transparent opacity={0.1} depthWrite={false} toneMapped={false} />
          </mesh>
        )}
        <mesh geometry={shared.panel} onPointerOver={over} onPointerOut={out} onClick={click} renderOrder={2}>
          <meshBasicMaterial ref={mat} map={art.texture} side={THREE.BackSide} transparent alphaTest={0.02} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

// ── shattered glass: the punched panel breaks into shards that crack outward from the fist ──
const SHARD_COLS = 16
const SHARD_ROWS = 10
const SHATTER_SECONDS = 3

function shardGeometry() {
  const theta = PANEL_W / R
  const rnd = (a: number, b: number) => a + Math.random() * (b - a)
  // a jittered grid over the panel (edges stay straight so the pieces tile it exactly)
  const pts: [number, number][][] = []
  for (let j = 0; j <= SHARD_ROWS; j++) {
    pts.push([])
    for (let i = 0; i <= SHARD_COLS; i++) {
      const edgeU = i === 0 || i === SHARD_COLS
      const edgeV = j === 0 || j === SHARD_ROWS
      pts[j].push([
        (i + (edgeU ? 0 : rnd(-0.38, 0.38))) / SHARD_COLS,
        (j + (edgeV ? 0 : rnd(-0.38, 0.38))) / SHARD_ROWS,
      ])
    }
  }
  const onArc = ([u, v]: [number, number]) => {
    const a = Math.PI - theta / 2 + u * theta
    return new THREE.Vector3(R * Math.sin(a), (v - 0.5) * PANEL_H, R * Math.cos(a))
  }
  const tris: [number, number][][] = []
  for (let j = 0; j < SHARD_ROWS; j++)
    for (let i = 0; i < SHARD_COLS; i++) {
      const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i]
      if (Math.random() < 0.5) tris.push([a, b, c], [a, c, d])
      else tris.push([a, b, d], [b, c, d])
    }

  const pos: number[] = [], uv: number[] = [], bary: number[] = []
  const center: number[] = [], vel: number[] = [], axis: number[] = [], spin: number[] = [], delay: number[] = []
  const impact = new THREE.Vector3(0, 0, -R)
  const BARY = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  for (const t of tris) {
    const vs = t.map(onArc)
    const c = vs[0].clone().add(vs[1]).add(vs[2]).divideScalar(3)
    const away = c.clone().sub(impact)
    const dist = away.length()
    away.normalize()
    const out = new THREE.Vector3(c.x, 0, c.z).normalize() // away from the room, the way the fist drove it
    const near = Math.max(0, 1.4 - dist / 2.2)
    const v = out.multiplyScalar(rnd(1.5, 4.5) * (0.5 + near))
    v.addScaledVector(away, rnd(0.8, 3.2))
    if (Math.random() < 0.25) v.addScaledVector(new THREE.Vector3(c.x, 0, c.z).normalize(), -rnd(3, 6)) // some spray back
    v.y += rnd(-0.6, 1.2)
    const ax = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize()
    const sp = rnd(2, 9) * (Math.random() < 0.5 ? -1 : 1)
    const dl = dist * 0.07 + rnd(0, 0.05) // cracks run out from the impact
    for (let k = 0; k < 3; k++) {
      pos.push(vs[k].x, vs[k].y, vs[k].z)
      uv.push(1 - t[k][0], t[k][1])
      bary.push(BARY[k * 3], BARY[k * 3 + 1], BARY[k * 3 + 2])
      center.push(c.x, c.y, c.z)
      vel.push(v.x, v.y, v.z)
      axis.push(ax.x, ax.y, ax.z)
      spin.push(sp)
      delay.push(dl)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aBary', new THREE.Float32BufferAttribute(bary, 3))
  g.setAttribute('aCenter', new THREE.Float32BufferAttribute(center, 3))
  g.setAttribute('aVel', new THREE.Float32BufferAttribute(vel, 3))
  g.setAttribute('aAxis', new THREE.Float32BufferAttribute(axis, 3))
  g.setAttribute('aSpin', new THREE.Float32BufferAttribute(spin, 1))
  g.setAttribute('aDelay', new THREE.Float32BufferAttribute(delay, 1))
  return g
}

function Shatter({ slot, art }: { slot: Slot; art: PanelArt }) {
  const t = useRef(0)
  const mesh = useRef<THREE.Mesh>(null)
  const flash = useRef<THREE.Sprite>(null)
  const light = useRef<THREE.PointLight>(null)
  const flashTex = useMemo(() => makeRadialGlow('rgba(200,230,255,1)'), [])
  const geometry = useMemo(shardGeometry, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uMap: { value: art.texture }, uT: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec3 aBary; attribute vec3 aCenter; attribute vec3 aVel; attribute vec3 aAxis;
          attribute float aSpin; attribute float aDelay;
          uniform float uT;
          varying vec2 vUv; varying vec3 vBary; varying float vFresh; varying float vFade;
          void main() {
            float t = max(uT - aDelay, 0.0);
            float ang = aSpin * t;
            vec3 p = position - aCenter;
            float c = cos(ang), s = sin(ang);
            p = p * c + cross(aAxis, p) * s + aAxis * dot(aAxis, p) * (1.0 - c);
            vec3 world = aCenter + aVel * t * (1.0 - 0.12 * t) + vec3(0.0, -0.35, 0.0) * t * t + p;
            vUv = uv; vBary = aBary;
            vFresh = exp(-t * 3.5);
            vFade = 1.0 - smoothstep(1.4, 2.8, uT);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          varying vec2 vUv; varying vec3 vBary; varying float vFresh; varying float vFade;
          void main() {
            // the panel shows its artwork to the room; from outside it is just glass
            vec4 tex = gl_FrontFacing ? vec4(0.62, 0.76, 0.95, 0.16) : texture2D(uMap, vUv);
            float e = min(min(vBary.x, vBary.y), vBary.z);
            float edge = 1.0 - smoothstep(0.0, 0.012, e);
            // fine bright cracked edges, glinting most just as the glass breaks
            vec3 col = tex.rgb + edge * vec3(0.75, 0.9, 1.0) * (0.2 + 0.6 * vFresh);
            float a = max(tex.a, edge * 0.45) * vFade;
            gl_FragColor = vec4(col, a);
            #include <colorspace_fragment>
          }
        `,
      }),
    [art.texture],
  )

  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05)
    const time = t.current
    material.uniforms.uT.value = time
    if (mesh.current) mesh.current.visible = time < SHATTER_SECONDS
    // a burst of light where the fist lands
    const f = Math.exp(-time * 7)
    if (flash.current) {
      flash.current.scale.setScalar(1.5 + 7 * (1 - Math.exp(-time * 10)))
      ;(flash.current.material as THREE.SpriteMaterial).opacity = f
    }
    if (light.current) light.current.intensity = 80 * f
  })

  return (
    <group rotation-y={slot.angle} position-y={slot.y}>
      <mesh ref={mesh} geometry={geometry} material={material} renderOrder={4} frustumCulled={false} raycast={() => null} />
      <sprite ref={flash} position={[0, 0, -R + 0.3]} raycast={() => null} renderOrder={5}>
        <spriteMaterial map={flashTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </sprite>
      <pointLight ref={light} position={[0, 0, -R + 1.6]} color="#a9d8ff" distance={12} intensity={0} />
      {/* light the face and fist from the camera's side of the glass */}
      <pointLight position={[0.6, 0.8, -R - 2.2]} color="#dfe9ff" distance={9} intensity={22} />
    </group>
  )
}
