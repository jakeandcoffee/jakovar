import { Suspense, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles, Stars, useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { site } from '../data/site'
import { FLOOR_Y, R } from './layout'
import { clamp, damp, motion } from './motion'
import { Asteroids, Comet, Meteors, Moon, Platform, PLATFORM_R } from './Space'

// how far from the center the character may walk (the panels sit at R)
const WALK_RADIUS = PLATFORM_R - 0.8
const WALK_SPEED = 2.4 // units per second
// the model looks down -Z, so turn it half way round to face the camera at rest
const FACING = Math.PI

export function Room() {
  const group = useRef<THREE.Group>(null)
  const platform = useRef<THREE.Group>(null)

  useFrame(() => {
    const room = clamp((motion.progress - 0.35) / 0.5)
    const rise = (1 - room) * -1.5
    // the camera flies through the center, so the character steps aside
    if (group.current) {
      group.current.visible = motion.fly < 0.35 && room > 0.01
      group.current.position.y = rise
    }
    // the platform grows out of the dark as we enter the room
    if (platform.current) {
      platform.current.visible = motion.fly < 0.6 && room > 0.01
      platform.current.position.y = rise
      platform.current.scale.setScalar(Math.max(0.01, 0.4 + 0.6 * room))
    }
  })

  return (
    <>
      <hemisphereLight args={['#c9d6ee', '#07090e', 1.1]} />
      {/* key light: casts the character's shadow */}
      <directionalLight
        position={[4, 10, 7]}
        intensity={2.6}
        color="#eef3ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-WALK_RADIUS - 3}
        shadow-camera-right={WALK_RADIUS + 3}
        shadow-camera-top={WALK_RADIUS + 3}
        shadow-camera-bottom={-WALK_RADIUS - 3}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
      {/* cool rim light from behind so the figure separates from the dark */}
      <pointLight position={[0, 1, -7]} intensity={35} distance={22} color="#4f8dff" />
      <pointLight position={[-5, -1, 5]} intensity={14} distance={16} color="#46d6ff" />

      {/* deep space all around, and stardust drifting inside the ring */}
      <Stars radius={70} depth={60} count={6000} factor={4} saturation={0} fade speed={0.6} />
      <Sparkles count={150} scale={[R * 1.7, 9, R * 1.7]} size={2.2} speed={0.25} opacity={0.6} color="#cfe0ff" />

      <Meteors />
      <Comet />
      <Moon />

      {/* the glass platform the character stands on, floating in space */}
      <group ref={platform}>
        <Platform />
        <Asteroids />
      </group>

      <group ref={group}>
        <group position-y={FLOOR_Y}>
          {site.avatarUrl && (
            <Suspense fallback={null}>
              <Character url={site.avatarUrl} />
            </Suspense>
          )}
        </group>
      </group>
    </>
  )
}

// ── keyboard ──────────────────────────────────────────────────────────
const keys = new Set<string>()
const WALK_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD']
if (typeof window !== 'undefined') {
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    keys.add(e.code)
    if (motion.walk && WALK_KEYS.includes(e.code)) e.preventDefault()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => keys.clear())
}

type Clip = 'Idle' | 'Walk'

/**
 * A rigged person (site.avatarUrl). W A S D walks, relative to the view.
 * Expects clips named Idle / Walk; falls back to the first clip.
 */
function Character({ url }: { url: string }) {
  const { scene, animations } = useGLTF(url)
  const root = useRef<THREE.Group>(null)
  const { actions, names } = useAnimations(animations, root)
  const current = useRef<Clip | null>(null)
  const heading = useRef(FACING)
  const facing = useRef(FACING) // direction to face; starts toward the camera

  useEffect(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
        m.frustumCulled = false // skinned meshes can be culled wrongly mid-animation
        m.raycast = () => {} // never block clicks on the panels
      }
    })
  }, [scene])

  const clip = (name: Clip) => actions[name] ?? (names.length ? actions[names[0]] : null)

  const play = (name: Clip) => {
    const next = clip(name)
    if (!next) return
    // skip only if this clip is really playing; the mixer can be stopped under us
    // (e.g. on remount), which would leave the model frozen in its arms-up bind pose
    if (current.current === name && next.isRunning()) return
    const prev = current.current ? clip(current.current) : null
    next.reset().setEffectiveWeight(1).fadeIn(0.25).play()
    if (prev && prev !== next) prev.fadeOut(0.25)
    current.current = name
  }

  useEffect(() => {
    current.current = null
    play('Idle')
    return () => {
      current.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const g = root.current
    if (!g) return

    // W A S D, relative to where the camera looks
    let ix = 0
    let iz = 0
    if (motion.walk) {
      if (keys.has('KeyW')) iz -= 1
      if (keys.has('KeyS')) iz += 1
      if (keys.has('KeyA')) ix -= 1
      if (keys.has('KeyD')) ix += 1
    }
    const c = Math.cos(motion.viewYaw)
    const sn = Math.sin(motion.viewYaw)
    const x = ix * c + iz * sn
    const z = -ix * sn + iz * c
    const moving = ix !== 0 || iz !== 0
    play(moving ? 'Walk' : 'Idle')

    if (moving) {
      const len = Math.hypot(x, z)
      const step = WALK_SPEED * dt
      g.position.x += (x / len) * step
      g.position.z += (z / len) * step
      // stay inside the ring
      const r = Math.hypot(g.position.x, g.position.z)
      if (r > WALK_RADIUS) {
        g.position.x *= WALK_RADIUS / r
        g.position.z *= WALK_RADIUS / r
      }
      facing.current = Math.atan2(x, z) + FACING
    }
    // keep facing the last direction walked (and finish the turn after the key is released)
    turnToward(facing.current, 12, dt)
    g.rotation.y = heading.current
  })

  function turnToward(want: number, rate: number, dt: number) {
    const diff = Math.atan2(Math.sin(want - heading.current), Math.cos(want - heading.current))
    heading.current = damp(heading.current, heading.current + diff, rate, dt)
  }

  return (
    <group ref={root} position={[0, 0, 0.5]} scale={site.avatarScale}>
      <primitive object={scene} />
    </group>
  )
}
