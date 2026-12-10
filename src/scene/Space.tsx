import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { FLOOR_Y } from './layout'
import { motion } from './motion'
import { makeFloorTexture, makeRadialGlow } from './textures'

// ── the floating glass platform ───────────────────────────────────────

export const PLATFORM_R = 6.6
const THICK = 0.9

/**
 * A thick glass disc floating in space: a glossy top that reflects the room,
 * a star map glowing inside the glass, a lit rim and side wall, and a glow
 * underneath so it reads as hovering over nothing.
 */
export function Platform() {
  const starMap = useMemo(makeFloorTexture, [])
  const glow = useMemo(() => makeRadialGlow('rgba(70,150,255,1)'), [])
  const sideMat = useMemo(() => edgeFadeMaterial('#7fc8ff', 0.35), [])

  return (
    <group position-y={FLOOR_Y}>
      {/* top: glossy, slightly see-through glass that mirrors the character and panels */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow onPointerOver={(e) => e.stopPropagation()}>
        <circleGeometry args={[PLATFORM_R, 96]} />
        <MeshReflectorMaterial
          color="#0c1828"
          metalness={0.4}
          roughness={0.35}
          resolution={1024}
          blur={[400, 120]}
          mixBlur={1}
          mixStrength={2.2}
          mirror={0.6}
          depthScale={0.6}
          minDepthThreshold={0.5}
          maxDepthThreshold={1.4}
          transparent
          opacity={0.78}
        />
      </mesh>

      {/* star map glowing just under the surface */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.006} raycast={() => null}>
        <circleGeometry args={[PLATFORM_R, 96]} />
        <meshBasicMaterial map={starMap} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* receives the character's shadow */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.012} receiveShadow raycast={() => null}>
        <circleGeometry args={[PLATFORM_R, 96]} />
        <shadowMaterial transparent opacity={0.6} depthWrite={false} />
      </mesh>

      {/* glowing rim on the top edge */}
      <mesh rotation-x={Math.PI / 2} raycast={() => null}>
        <torusGeometry args={[PLATFORM_R, 0.045, 12, 160]} />
        <meshBasicMaterial color="#a8e4ff" toneMapped={false} />
      </mesh>

      {/* side wall: bright at the top edge, fading toward the bottom */}
      <mesh position-y={-THICK / 2} material={sideMat} raycast={() => null}>
        <cylinderGeometry args={[PLATFORM_R, PLATFORM_R * 0.96, THICK, 160, 1, true]} />
      </mesh>

      {/* thinner, dimmer rim on the bottom edge */}
      <mesh rotation-x={Math.PI / 2} position-y={-THICK} raycast={() => null}>
        <torusGeometry args={[PLATFORM_R * 0.96, 0.025, 8, 160]} />
        <meshBasicMaterial color="#3d7bff" transparent opacity={0.8} toneMapped={false} />
      </mesh>

      {/* underside of the glass */}
      <mesh rotation-x={Math.PI / 2} position-y={-THICK} raycast={() => null}>
        <circleGeometry args={[PLATFORM_R * 0.96, 96]} />
        <meshBasicMaterial color="#06101d" side={THREE.DoubleSide} />
      </mesh>

      {/* faceted crystal base hanging underneath, like a floating island */}
      <Crystal />

      {/* soft blue glow spilling out below, as if it hovers on light */}
      <mesh rotation-x={-Math.PI / 2} position-y={-THICK - 0.6} raycast={() => null}>
        <planeGeometry args={[PLATFORM_R * 3.2, PLATFORM_R * 3.2]} />
        <meshBasicMaterial map={glow} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

/** Additive material whose opacity fades along the geometry's V (top → bottom). */
function edgeFadeMaterial(color: string, opacity: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
      void main() { gl_FragColor = vec4(uColor, uOpacity * (0.25 + 0.75 * vUv.y * vUv.y)); }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
}

// ── meteors ───────────────────────────────────────────────────────────

const METEORS = 9
const TRAIL = 7 // trail length

type Meteor = { head: THREE.Vector3; vel: THREE.Vector3; life: number; age: number; wait: number }

/** Shooting stars streaking through the sky around the ring, each with a fading tail. */
export function Meteors() {
  const refs = useRef<(THREE.Group | null)[]>([])
  const trailMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color('#bfe6ff') } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        // bright at the head (top, v = 1), gone at the tail
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying vec2 vUv;
          void main() { float a = pow(vUv.y, 2.2); gl_FragColor = vec4(mix(uColor, vec3(1.0), a * a), a); }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  const trailGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.1, 0.0, TRAIL, 8, 1, true)
    g.translate(0, -TRAIL / 2, 0) // head at the origin, tail trailing down -Y
    return g
  }, [])
  const meteors = useMemo<Meteor[]>(
    () => Array.from({ length: METEORS }, (_, i) => spawn({ head: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, age: 0, wait: i * 0.9 })),
    [],
  )
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const dir = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    meteors.forEach((m, i) => {
      const g = refs.current[i]
      if (!g) return
      if (m.wait > 0) {
        m.wait -= dt
        g.visible = false
        return
      }
      m.age += dt
      if (m.age > m.life) {
        spawn(m)
        g.visible = false
        return
      }
      m.head.addScaledVector(m.vel, dt)
      g.visible = true
      g.position.copy(m.head)
      g.quaternion.setFromUnitVectors(up, dir.copy(m.vel).normalize())
      // fade in and out over its short life
      const t = m.age / m.life
      g.scale.setScalar(Math.sin(Math.PI * Math.min(1, t * 1.2)) * 0.9 + 0.1)
    })
  })

  return (
    <>
      {meteors.map((_, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)} visible={false}>
          <mesh geometry={trailGeo} material={trailMat} raycast={() => null} />
          <mesh raycast={() => null}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} fog={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** Start a meteor somewhere in the sky beyond the ring, heading across and slightly down. */
function spawn(m: Meteor): Meteor {
  const a = Math.random() * Math.PI * 2
  const r = 22 + Math.random() * 30
  // mostly at heights you can see from inside the room, through the glass panels
  m.head.set(Math.cos(a) * r, -4 + Math.random() * 18, Math.sin(a) * r)
  // travel roughly sideways around the ring, dipping downward
  const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(Math.random() < 0.5 ? 1 : -1)
  const speed = 26 + Math.random() * 22
  m.vel.copy(tangent).add(new THREE.Vector3(0, -0.15 - Math.random() * 0.3, 0)).normalize().multiplyScalar(speed)
  m.life = 1.4 + Math.random() * 1.2
  m.age = 0
  m.wait = 0.3 + Math.random() * 2.5
  return m
}

// ── crystal base under the platform ───────────────────────────────────

function Crystal() {
  const { geo, edges } = useMemo(() => {
    // an upside-down, slightly irregular faceted cone
    const g = new THREE.ConeGeometry(PLATFORM_R * 0.92, 5.2, 9, 3)
    g.rotateX(Math.PI)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y > 2.5 || y < -2.5) continue // keep the rim round and the tip sharp
      const k = 1 + Math.sin(i * 12.9898) * 0.12
      p.setX(i, p.getX(i) * k)
      p.setZ(i, p.getZ(i) * k)
    }
    g.computeVertexNormals()
    g.translate(0, -THICK - 2.6, 0)
    return { geo: g, edges: new THREE.EdgesGeometry(g, 20) }
  }, [])
  return (
    <group raycast={() => null}>
      <mesh geometry={geo} raycast={() => null}>
        <meshStandardMaterial color="#0b1626" emissive="#06152c" metalness={0.7} roughness={0.35} flatShading />
      </mesh>
      <lineSegments geometry={edges} raycast={() => null}>
        <lineBasicMaterial color="#5fb8ff" transparent opacity={0.35} toneMapped={false} />
      </lineSegments>
    </group>
  )
}

// ── asteroids drifting around and below the platform ──────────────────

const ROCKS = 46

export function Asteroids() {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const rocks = useMemo(
    () =>
      Array.from({ length: ROCKS }, (_, i) => {
        // mostly in the gap between platform and panels, some far below
        const deep = i % 4 === 0
        return {
          a: Math.random() * Math.PI * 2,
          r: deep ? 3 + Math.random() * 9 : PLATFORM_R + 1 + Math.random() * 3,
          y: FLOOR_Y - (deep ? 5 + Math.random() * 7 : 0.6 + Math.random() * 3.5),
          s: 0.12 + Math.pow(Math.random(), 2) * (deep ? 0.9 : 0.45),
          speed: (0.03 + Math.random() * 0.05) * (Math.random() < 0.5 ? 1 : -1),
          spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.6),
          bob: Math.random() * Math.PI * 2,
        }
      }),
    [],
  )
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const k = 0.75 + ((Math.sin(i * 78.233) + 1) / 2) * 0.45
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const tmp = useMemo(() => new THREE.Object3D(), [])

  useFrame(({ clock }) => {
    const m = mesh.current
    if (!m) return
    const t = clock.elapsedTime
    rocks.forEach((k, i) => {
      const a = k.a + t * k.speed
      tmp.position.set(Math.cos(a) * k.r, k.y + Math.sin(t * 0.5 + k.bob) * 0.15, Math.sin(a) * k.r)
      tmp.rotation.set(t * k.spin.x, t * k.spin.y, t * k.spin.z)
      tmp.scale.setScalar(k.s)
      tmp.updateMatrix()
      m.setMatrixAt(i, tmp.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[geo, undefined, ROCKS]} raycast={() => null} castShadow>
      <meshStandardMaterial color="#3a4658" roughness={0.9} metalness={0.1} flatShading />
    </instancedMesh>
  )
}

// ── one big, slow comet ───────────────────────────────────────────────

/** A tapering ribbon in the XY plane: head at the origin, trailing down -Y, optionally curving toward +X. */
function ribbon(length: number, w0: number, w1: number, curve: number, segments = 48) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const cx = curve * t * t * length
    const y = -t * length
    const w = (w0 + (w1 - w0) * Math.pow(t, 0.8)) / 2
    pos.push(cx - w, y, 0, cx + w, y, 0)
    uv.push(0, 1 - t, 1, 1 - t)
    if (i < segments) {
      const a = i * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

/** Soft, streaky tail: bright at the head (v = 1), thin filaments, fading to nothing. */
function tailMaterial(color: string, falloff: number, streaks: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
      void main() {
        float along = vUv.y;
        float across = abs(vUv.x - 0.5) * 2.0;
        float body = pow(along, ${falloff.toFixed(2)}) * pow(clamp(1.0 - across, 0.0, 1.0), 1.5);
        // fine filaments running down the tail, slowly shimmering
        float f = sin(vUv.x * 61.0 + along * 7.0 + uTime * 0.6) * sin(vUv.x * 23.0 - along * 3.0) * 0.5 + 0.5;
        float streak = mix(1.0, 0.45 + 0.9 * f, ${streaks.toFixed(2)});
        vec3 col = mix(uColor, vec3(1.0), pow(along, 6.0) * 0.8);
        gl_FragColor = vec4(col, body * streak * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
}

const DUST = 360 // particles shed from the nucleus

/**
 * A large comet drifting slowly across the sky: a tiny bright nucleus in a soft coma,
 * a long straight blue ion tail, a broader curved dust tail, and dust shedding behind it.
 * It takes 20–40 s to cross, fades in and out at the ends, waits, then crosses on a new path.
 * The two views see different parts of the sky, so each pass picks a path the current view can see.
 */
export function Comet() {
  const group = useRef<THREE.Group>(null)
  const tails = useRef<THREE.Group>(null)
  const core = useMemo(() => makeRadialGlow('rgba(255,255,255,1)'), [])
  const coma = useMemo(() => makeRadialGlow('rgba(170,215,255,1)'), [])
  const ion = useMemo(() => ({ geo: ribbon(44, 0.25, 1.6, 0), mat: tailMaterial('#6fa8ff', 1.4, 0.7) }), [])
  const dust = useMemo(() => ({ geo: ribbon(30, 0.7, 7.5, 0.28), mat: tailMaterial('#fff1dc', 1.9, 0.45) }), [])
  const spriteMats = useRef<(THREE.SpriteMaterial | null)[]>([])

  // dust particles live in world space, so they hang back as the comet moves on
  const particles = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3))
    geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(DUST), 1))
    const mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float alpha; varying float vA;
        void main() {
          vA = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = 90.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(0.85, 0.92, 1.0, vA * pow(max(0.0, 1.0 - d), 2.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const state = Array.from({ length: DUST }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, life: 1 }))
    return { geo, mat, state, next: 0, carry: 0 }
  }, [])

  const path = useRef({ from: 0, to: 0, r: 0, y0: 0, y1: 0, dur: 30, t: 0, wait: 3, fade: 0 })
  const v = useMemo(
    () => ({ pos: new THREE.Vector3(), next: new THREE.Vector3(), dir: new THREE.Vector3(), view: new THREE.Vector3(), side: new THREE.Vector3(), normal: new THREE.Vector3(), m: new THREE.Matrix4() }),
    [],
  )

  const plan = () => {
    const p = path.current
    const overhead = motion.progress < 0.5
    const center = overhead ? Math.random() * Math.PI * 2 : -Math.PI / 2 + (Math.random() - 0.5) * 0.6
    const span = overhead ? 1.1 + Math.random() * 0.6 : 0.9 + Math.random() * 0.4
    const leftToRight = Math.random() < 0.5
    p.from = center + (leftToRight ? -span / 2 : span / 2)
    p.to = center + (leftToRight ? span / 2 : -span / 2)
    if (overhead) {
      // deep below the ring, seen past it when looking straight down
      p.r = 18 + Math.random() * 10
      p.y0 = -24 - Math.random() * 6
      p.y1 = p.y0 + (Math.random() - 0.5) * 4
    } else {
      // the band of sky just above the panels, seen from inside the room
      p.r = 36 + Math.random() * 6
      p.y0 = 12 + Math.random() * 3
      p.y1 = p.y0 - 1 - Math.random() * 2
    }
    p.dur = 20 + Math.random() * 20
    p.t = 0
  }
  const at = (t: number, out: THREE.Vector3) => {
    const p = path.current
    const a = p.from + (p.to - p.from) * t
    return out.set(Math.cos(a) * p.r, p.y0 + (p.y1 - p.y0) * t, Math.sin(a) * p.r)
  }

  useFrame(({ camera, clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const g = group.current
    const p = path.current
    if (!g || !tails.current) return

    let active = false
    if (p.wait > 0) {
      p.wait -= dt
      if (p.wait <= 0) plan()
    } else {
      p.t += dt / p.dur
      if (p.t >= 1) p.wait = 8 + Math.random() * 12 // rest before the next pass
      else active = true
    }

    // ── dust: keeps drifting and fading even after the comet has gone ──
    const d = particles
    const posAttr = d.geo.attributes.position as THREE.BufferAttribute
    const alphaAttr = d.geo.attributes.alpha as THREE.BufferAttribute
    if (active) {
      d.carry += dt * 70
      while (d.carry >= 1) {
        d.carry -= 1
        const s = d.state[d.next]
        d.next = (d.next + 1) % DUST
        s.p.copy(g.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6))
        // pushed back along the tail, spreading out a little
        s.v.copy(v.dir).multiplyScalar(-(1.2 + Math.random() * 2.8))
        s.v.add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7))
        s.age = 0
        s.life = 3 + Math.random() * 4
      }
    }
    for (let i = 0; i < DUST; i++) {
      const s = d.state[i]
      s.age += dt
      const k = s.age / s.life
      if (k < 1) s.p.addScaledVector(s.v, dt)
      posAttr.setXYZ(i, s.p.x, s.p.y, s.p.z)
      alphaAttr.setX(i, k < 1 ? (1 - k) * (1 - k) * 0.55 * p.fade : 0)
    }
    posAttr.needsUpdate = true
    alphaAttr.needsUpdate = true

    if (!active) {
      g.visible = false
      return
    }

    g.visible = true
    at(p.t, v.pos)
    at(Math.min(1, p.t + 0.001), v.next)
    v.dir.subVectors(v.next, v.pos).normalize()
    g.position.copy(v.pos)

    // fade in and out at the ends of the path
    p.fade = Math.min(1, p.t / 0.12, (1 - p.t) / 0.12)
    const time = clock.elapsedTime
    ion.mat.uniforms.uOpacity.value = 0.9 * p.fade
    dust.mat.uniforms.uOpacity.value = 0.55 * p.fade
    ion.mat.uniforms.uTime.value = dust.mat.uniforms.uTime.value = time
    const flicker = 1 + Math.sin(time * 3.1) * 0.04
    spriteMats.current.forEach((m, i) => m && (m.opacity = p.fade * [1, 0.7, 0.22][i] * flicker))

    // tails trail behind the head, turned flat toward the camera (right-handed basis: Z = X × Y)
    v.view.subVectors(camera.position, v.pos).normalize()
    v.side.crossVectors(v.dir, v.view).normalize()
    v.normal.crossVectors(v.side, v.dir).normalize()
    v.m.makeBasis(v.side, v.dir, v.normal)
    tails.current.quaternion.setFromRotationMatrix(v.m)
  })

  const sprite = (i: number, size: number, map: THREE.Texture) => (
    <sprite scale={[size, size, 1]} raycast={() => null}>
      <spriteMaterial ref={(m) => (spriteMats.current[i] = m)} map={map} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
    </sprite>
  )

  return (
    <>
      <group ref={group} visible={false}>
        <group ref={tails}>
          <mesh geometry={dust.geo} material={dust.mat} raycast={() => null} />
          <mesh geometry={ion.geo} material={ion.mat} raycast={() => null} />
        </group>
        {/* nucleus, inner coma, outer coma */}
        {sprite(0, 1.3, core)}
        {sprite(1, 4.5, coma)}
        {sprite(2, 13, coma)}
      </group>
      <points geometry={particles.geo} material={particles.mat} raycast={() => null} frustumCulled={false} />
    </>
  )
}

// ── the moon, hanging in the sky behind the starting view ─────────────

// Placed behind the camera's starting direction (+Z), above the horizon, closer than the
// star field so no star draws over it. Hidden while loading (camera looks straight down)
// and in the room's opening view (camera looks toward -Z); right-drag around to find it.
const MOON_POS = new THREE.Vector3(-10, 10, 58) // centre of its slow on-screen circle
const MOON_DRIFT_R = 4
const MOON_DRIFT_SPEED = (Math.PI * 2) / 600 // one loop every 10 minutes
const MOON_SPIN_SPEED = (Math.PI * 2) / 900 // one turn on its axis every 15 minutes
const REDUCED = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const MOON_R = 16
// lit from the left with a thin dark crescent on the right, like a waxing/waning gibbous moon
const SUN_DIR = new THREE.Vector3(0.72, 0.15, -0.68).normalize()

// NASA SVS CGI Moon Kit (public domain): LRO colour mosaic + LOLA elevation
const MOON_COLOR = '/textures/moon/moon_color_2k.jpg'
const MOON_HEIGHT = '/textures/moon/moon_height_1k.jpg'

export function Moon() {
  const group = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (REDUCED || !group.current || !body.current) return
    const t = clock.elapsedTime
    // the viewer looks toward +Z, so screen-right is -X: (-cos, +sin) runs counter-clockwise on screen
    const a = t * MOON_DRIFT_SPEED
    group.current.position.set(MOON_POS.x - Math.cos(a) * MOON_DRIFT_R, MOON_POS.y + Math.sin(a) * MOON_DRIFT_R, MOON_POS.z)
    body.current.rotation.y = Math.PI / 2 + t * MOON_SPIN_SPEED
  })
  const { map, height } = useMemo(() => {
    const loader = new THREE.TextureLoader()
    const map = loader.load(MOON_COLOR)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const height = loader.load(MOON_HEIGHT)
    height.wrapS = THREE.RepeatWrapping
    return { map, height }
  }, [])
  const halo = useMemo(() => makeRadialGlow('rgba(200,210,235,1)'), [])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: map },
          uHeight: { value: height },
          uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 512) },
          uSun: { value: SUN_DIR },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv; varying vec3 vN; varying vec3 vView;
          void main() {
            vUv = uv;
            vN = normalize(mat3(modelMatrix) * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vView = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap; uniform sampler2D uHeight; uniform vec2 uTexel; uniform vec3 uSun;
          varying vec2 vUv; varying vec3 vN; varying vec3 vView;
          void main() {
            vec3 n = normalize(vN);
            // relief from the elevation map: tilt the normal along the height slope (east / north)
            vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5));
            vec3 north = cross(n, east);
            float hL = texture2D(uHeight, vUv - vec2(uTexel.x, 0.0)).r;
            float hR = texture2D(uHeight, vUv + vec2(uTexel.x, 0.0)).r;
            float hD = texture2D(uHeight, vUv - vec2(0.0, uTexel.y)).r;
            float hU = texture2D(uHeight, vUv + vec2(0.0, uTexel.y)).r;
            vec3 bn = normalize(n - 3.0 * ((hR - hL) * east + (hU - hD) * north));

            vec3 albedo = texture2D(uMap, vUv).rgb;
            albedo = pow(albedo, vec3(1.25)); // a little more contrast between maria and highlands
            float d = dot(bn, uSun);
            float dSmooth = dot(n, uSun);
            // sharp but not hard terminator; dark side is near-black with a hint of earthshine
            float lit = smoothstep(-0.02, 0.18, dSmooth) * max(d, 0.0);
            vec3 col = albedo * (1.35 * lit * vec3(1.0, 0.99, 0.96) + vec3(0.012, 0.014, 0.02));
            // faint glow along the lit limb
            float rim = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 4.0);
            col += rim * smoothstep(0.0, 0.5, dSmooth) * 0.08;
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    [map, height],
  )

  return (
    <group ref={group} position={[MOON_POS.x - MOON_DRIFT_R, MOON_POS.y, MOON_POS.z]}>
      <sprite scale={[MOON_R * 3.6, MOON_R * 3.6, 1]} position={[0, 0, 0.5]} raycast={() => null}>
        <spriteMaterial map={halo} transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
      </sprite>
      {/* the near side (map centre) faces the room, as it always faces Earth */}
      <mesh ref={body} material={mat} rotation={[0.12, Math.PI / 2, -0.08]} raycast={() => null}>
        <sphereGeometry args={[MOON_R, 128, 96]} />
      </mesh>
    </group>
  )
}
