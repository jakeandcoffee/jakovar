import { Suspense, useEffect, useMemo, useRef } from 'react'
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

// ── click-to-open: fly at the panel like Superman, fist first ─────────
const TAKEOFF_T = 0.25 // turn toward the panel
const FLY_T = 1.0 // fly to it, speeding up into the glass
const TILT_PART = 0.35 // share of the flight spent tipping the body level
const ARC = 0.9 // how high the flight path bows
const UP = new THREE.Vector3(0, 1, 0)
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _d = new THREE.Vector3()
const _q1 = new THREE.Quaternion()
const _q2 = new THREE.Quaternion()
const _q3 = new THREE.Quaternion()

type Strike = {
  t: number
  from: THREE.Vector3 // where the character stood (local)
  yaw: number // heading toward the panel
  handStart: THREE.Vector3 | null // fist position at take-off (world)
  impact: THREE.Vector3 // where the fist meets the glass (world)
  hit: boolean
}

/** Turn `bone` so that it points (toward `child`) along the world direction `dir`, blended by `w`. */
function aimBone(bone: THREE.Object3D, child: THREE.Object3D, dir: THREE.Vector3, w: number) {
  if (!bone.parent || w <= 0) return
  bone.updateWorldMatrix(true, true)
  bone.getWorldPosition(_a)
  child.getWorldPosition(_b)
  const cur = _b.sub(_a).normalize()
  const delta = _q1.setFromUnitVectors(cur, dir)
  const want = _q2.copy(delta).multiply(bone.getWorldQuaternion(_q3))
  const local = bone.parent.getWorldQuaternion(_q3).invert().multiply(want)
  bone.quaternion.slerp(local, w)
  bone.updateWorldMatrix(false, true)
}

const ease = (t: number) => t * t * (3 - 2 * t)

type Finger = THREE.Object3D[] // knuckle → tip, 4 joints
function fingers(get: (n: string) => THREE.Object3D | null, side: 'Right' | 'Left') {
  const chain = (f: string) => [1, 2, 3, 4].map((i) => get(`${side}Hand${f}${i}`))
  const all = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'].map(chain)
  return all.every((c) => c.every(Boolean)) ? (all as Finger[]) : null
}

const _f = new THREE.Vector3()
const _g = new THREE.Vector3()
/** Curl a hand's fingers into a fist (thumb wrapped across the front). */
function makeFist(hand: THREE.Object3D, f: Finger[] | null, w: number, wrist?: THREE.Vector3) {
  if (!f || w <= 0) return
  const [index, middle, , pinky, thumb] = f
  // straight wrist, so the fist lines up with the forearm
  if (wrist) aimBone(hand, middle[0], wrist, w)
  hand.updateWorldMatrix(true, true)
  const h = hand.getWorldPosition(new THREE.Vector3())
  const fdir = middle[0].getWorldPosition(_f).sub(h).normalize() // along the fingers
  const across = pinky[0].getWorldPosition(_g).sub(index[0].getWorldPosition(_f)).normalize()
  const palm = new THREE.Vector3().crossVectors(fdir, across).normalize()
  // the thumb sits on the palm side
  if (palm.dot(thumb[3].getWorldPosition(_f).sub(h)) < 0) palm.negate()
  const bend = (deg: number) => {
    const a = (deg * Math.PI) / 180
    return fdir.clone().multiplyScalar(Math.cos(a)).addScaledVector(palm, Math.sin(a)).normalize()
  }
  for (const c of f.slice(0, 4)) {
    aimBone(c[0], c[1], bend(95), w)
    aimBone(c[1], c[2], bend(205), w)
    aimBone(c[2], c[3], bend(280), w)
  }
  // thumb folded down over the front of the curled index and middle fingers
  const toPinky = across
  aimBone(thumb[0], thumb[1], fdir.clone().multiplyScalar(0.55).addScaledVector(palm, 0.75).addScaledVector(toPinky, 0.2).normalize(), w)
  aimBone(thumb[1], thumb[2], toPinky.clone().multiplyScalar(0.8).addScaledVector(palm, 0.55).normalize(), w)
  aimBone(thumb[2], thumb[3], toPinky.clone().multiplyScalar(0.9).addScaledVector(fdir, -0.2).normalize(), w)
}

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
  const strike = useRef<Strike | null>(null)
  const bones = useMemo(() => {
    const get = (n: string) => scene.getObjectByName('mixamorig' + n) ?? scene.getObjectByName('mixamorig:' + n) ?? null
    return {
      rArm: get('RightArm'),
      rFore: get('RightForeArm'),
      rHand: get('RightHand'),
      lArm: get('LeftArm'),
      lFore: get('LeftForeArm'),
      lHand: get('LeftHand'),
      rUpLeg: get('RightUpLeg'),
      rLeg: get('RightLeg'),
      rFoot: get('RightFoot'),
      lUpLeg: get('LeftUpLeg'),
      lLeg: get('LeftLeg'),
      lFoot: get('LeftFoot'),
      neck: get('Neck'),
      head: get('Head'),
      headTop: get('HeadTop_End'),
      rFingers: fingers(get, 'Right'),
      lFingers: fingers(get, 'Left'),
    }
  }, [scene])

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

    if (motion.strike || strike.current) {
      runStrike(g, dt)
      return
    }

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

  function runStrike(g: THREE.Group, dt: number) {
    const ms = motion.strike
    // the camera is through the glass: put the character back where it stood
    if (!ms || motion.fly > 0.5) {
      if (strike.current && motion.fly > 0.5) {
        g.position.copy(strike.current.from)
        g.rotation.set(0, heading.current, 0)
        const idle = clip('Idle')
        if (idle) idle.paused = false
        motion.strike = null
        strike.current = null
        play('Idle')
      }
      return
    }
    if (!strike.current) {
      const dir = _d.set(-Math.sin(ms.yaw), 0, -Math.cos(ms.yaw))
      const impact = new THREE.Vector3(dir.x * (R - 0.12), ms.y, dir.z * (R - 0.12))
      // face along the flight, i.e. from where we stand toward the impact
      g.getWorldPosition(_a)
      const yaw = Math.atan2(impact.x - _a.x, impact.z - _a.z) + FACING
      strike.current = { t: 0, from: g.position.clone(), yaw, handStart: null, impact, hit: false }
      facing.current = yaw
      ms.started = true
      play('Idle')
    }
    const st = strike.current
    st.t += dt
    turnToward(st.yaw, 16, dt)
    const k = clamp((st.t - TAKEOFF_T) / FLY_T)
    if (k <= 0) {
      g.rotation.set(0, heading.current, 0)
      return
    }
    const rHand = bones.rHand
    if (!bones.rArm || !bones.rFore || !rHand) {
      if (k >= 1 && !st.hit) {
        st.hit = true
        motion.onHit?.()
      }
      return
    }
    if (!st.handStart) {
      g.updateWorldMatrix(true, true)
      st.handStart = rHand.getWorldPosition(new THREE.Vector3())
    }

    // the fist's path: a gentle arc that speeds up into the glass
    const path = (p: number, out: THREE.Vector3) =>
      out.lerpVectors(st.handStart!, st.impact, p).addScaledVector(UP, 4 * ARC * p * (1 - p))
    const p = k * (0.35 + 0.65 * k)
    const fist = path(p, new THREE.Vector3())
    const along = path(Math.min(1, p + 0.02), new THREE.Vector3()).sub(path(Math.max(0, p - 0.02), _b)).normalize()

    // tip the body level along the flight: head first, fist out front
    const b = ease(clamp(k / TILT_PART))
    const elev = Math.asin(clamp(along.y, -1, 1))
    g.rotation.order = 'YXZ'
    g.rotation.set(-(Math.PI / 2 - elev) * b, heading.current, 0)

    // pose, as in the classic flying hero: right fist punched straight ahead, left arm bent
    // with its fist tucked by the chest, head up looking where it flies, legs trailing back
    const side = new THREE.Vector3().crossVectors(along, UP).normalize() // character's right
    const back = along.clone().negate()
    const dorsal = new THREE.Vector3().crossVectors(side, along).normalize() // out of the character's back
    const chest = dorsal.clone().negate()
    aimBone(bones.rArm, bones.rFore, along, b)
    aimBone(bones.rFore, rHand, along, b)
    if (bones.lArm && bones.lFore && bones.lHand) {
      const upper = back.clone().multiplyScalar(0.55).addScaledVector(side, -0.6).addScaledVector(chest, 0.3).normalize()
      const fore = along.clone().multiplyScalar(0.55).addScaledVector(side, 0.45).addScaledVector(chest, 0.3).normalize()
      aimBone(bones.lArm, bones.lFore, upper, b)
      aimBone(bones.lFore, bones.lHand, fore, b)
    }
    if (bones.neck && bones.head && bones.headTop) {
      // chin up, face forward
      aimBone(bones.neck, bones.head, along.clone().multiplyScalar(0.35).addScaledVector(dorsal, 0.95).normalize(), b)
      aimBone(bones.head, bones.headTop, dorsal.clone().addScaledVector(along, -0.15).normalize(), b)
    }
    makeFist(rHand, bones.rFingers, b, along)
    if (bones.lHand) makeFist(bones.lHand, bones.lFingers, b)
    if (bones.rUpLeg && bones.rLeg && bones.rFoot) {
      aimBone(bones.rUpLeg, bones.rLeg, back.clone().addScaledVector(side, 0.06).normalize(), b)
      aimBone(bones.rLeg, bones.rFoot, back, b)
    }
    if (bones.lUpLeg && bones.lLeg && bones.lFoot) {
      // one knee bent a little, the classic flying pose
      aimBone(bones.lUpLeg, bones.lLeg, back.clone().addScaledVector(side, -0.06).normalize(), b)
      aimBone(bones.lLeg, bones.lFoot, back.clone().addScaledVector(UP, 0.45).normalize(), b)
    }

    // place the body so the fist is exactly on its path
    g.updateWorldMatrix(true, true)
    const offset = rHand.getWorldPosition(_a).sub(g.getWorldPosition(_b))
    g.position.copy(g.parent!.worldToLocal(fist.sub(offset)))

    // nearly there: the camera cuts to the far side of the glass
    if (k >= 0.9) ms.near = true

    // fist meets the glass: freeze right there while it shatters
    if (k >= 1 && !st.hit) {
      st.hit = true
      const idle = clip('Idle')
      if (idle) idle.paused = true
      ms.hit = true
      motion.onHit?.()
    }
  }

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
