import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CAM_FLY_DIST, CAM_ROOM, CAM_TOP_Y, FLOOR_Y, R } from './layout'
import { clamp, damp, easeInOut, lerp, motion } from './motion'

const FOG_TOP = new THREE.Color('#030407')
const FOG_ROOM = new THREE.Color('#0a0f18')
const FLY_SECONDS = 1.3
const SHOT_SECONDS = 0.95 // zoom into the punch close-up
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * The whole visit is three numbers, as in the prototype:
 * tilt (looking down → eye level), push (high above → inside), spin (gallery rotation).
 */
export function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const { camera, scene, size } = useThree()
  const shot = useRef({ k: 0, close: 0, push: 0, yaw: 0, y: 0 })
  const last = useRef({ p: -1, f: -1 })

  useEffect(() => {
    scene.fog = new THREE.Fog(FOG_TOP, 80, 140)
  }, [scene])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const m = motion

    // scroll progress, smoothed
    m.progress = reducedMotion ? m.target : damp(m.progress, m.target, 5, dt)
    if (Math.abs(m.progress - m.target) < 1e-4) m.progress = m.target
    const k = easeInOut(clamp(m.progress))

    // fly in / out of a panel, on a fixed timeline
    const step = reducedMotion ? 1 : dt / FLY_SECONDS
    const before = m.flyLinear
    m.flyLinear = m.flyTarget > m.flyLinear ? Math.min(m.flyTarget, m.flyLinear + step) : Math.max(m.flyTarget, m.flyLinear - step)
    m.fly = easeInOut(m.flyLinear)
    if (before < 1 && m.flyLinear === 1 && m.flyTarget === 1) m.onArrive?.()
    if (before > 0 && m.flyLinear === 0 && m.flyTarget === 0) m.onLeave?.()

    // spin: focus on a panel, or drift with inertia
    if (m.focusSpin !== null) {
      m.spin = reducedMotion ? m.focusSpin : damp(m.spin, m.focusSpin, 6, dt)
      m.spinVel = 0
    } else if (!m.dragging) {
      const idle = m.hovering ? 0 : 0.035
      m.spinVel = damp(m.spinVel, idle, 1.6, dt)
      m.spin += m.spinVel * dt
    }

    // camera (wider lens on portrait screens so the ring still fits)
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    const fov = aspect < 1 ? 50 + (1 - aspect) * 62 : 50
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    const f = m.fly
    const tilt = lerp(-Math.PI / 2, -0.035, k)
    const y = lerp(CAM_TOP_Y, CAM_ROOM.y, Math.pow(k, 0.8))
    const z = lerp(0, CAM_ROOM.z, k)
    // right-drag orbit around the room's center
    let yaw = m.viewYaw
    const el = m.viewEl * (1 - f) * k
    let px = Math.sin(yaw) * Math.cos(el) * z
    let py = y + Math.sin(el) * z
    let pz = Math.cos(yaw) * Math.cos(el) * z
    let pitch = tilt - el

    // the punch: swing in beside the character for a close-up of the fist meeting the glass
    const sh = shot.current
    if (m.strike) {
      sh.yaw = m.strike.yaw
      sh.y = m.strike.y
    }
    const shotStep = reducedMotion ? 1 : dt / SHOT_SECONDS
    sh.k = clamp(sh.k + (m.strike ? shotStep : -shotStep))
    // wide while the character flies; just before impact, cut to the far side of the glass
    if (m.strike) {
      sh.close = m.strike.near ? 1 : 0
      sh.push = m.strike.near ? sh.push + dt : 0
    }
    if (sh.k > 0) {
      const s = easeInOut(sh.k)
      const dx = -Math.sin(sh.yaw)
      const dz = -Math.cos(sh.yaw)
      const rx = -dz
      const rz = dx
      // wide: side-on to the whole flight path, from the platform out to the panel
      const c = sh.close
      const midY = (sh.y + FLOOR_Y + 1.5) / 2
      const wide = { x: dx * R * 0.58 + rx * 7.6, y: midY + 1.4, z: dz * R * 0.58 + rz * 7.6, lx: dx * R * 0.66, ly: midY, lz: dz * R * 0.66 }
      // close: outside the ring looking back in, head-on: the fist comes through the glass
      // at the camera with the head and shoulders right behind it (slowly pushing in)
      const out = R + 1.55 - 0.3 * (1 - Math.exp(-sh.push * 1.5))
      const close = { x: dx * out - rx * 0.4, y: sh.y - 0.2, z: dz * out - rz * 0.4, lx: dx * (R - 0.8), ly: sh.y - 0.1, lz: dz * (R - 0.8) }
      const cx = lerp(wide.x, close.x, c)
      const cy = lerp(wide.y, close.y, c)
      const cz = lerp(wide.z, close.z, c)
      const lx = lerp(wide.lx, close.lx, c) - cx
      const ly = lerp(wide.ly, close.ly, c) - cy
      const lz = lerp(wide.lz, close.lz, c) - cz
      const shotYaw = Math.atan2(-lx, -lz)
      const shotPitch = Math.atan2(ly, Math.hypot(lx, lz))
      px = lerp(px, cx, s)
      py = lerp(py, cy, s)
      pz = lerp(pz, cz, s)
      yaw = yaw + wrap(shotYaw - yaw) * s
      pitch = lerp(pitch, shotPitch, s)
    }
    // fly toward the clicked panel wherever it sits on the ring (no turning the ring first)
    const fd = R - CAM_FLY_DIST
    const fx = -Math.sin(m.flyYaw) * fd
    const fz = -Math.cos(m.flyYaw) * fd
    camera.position.set(lerp(px, fx, f), lerp(py, m.flyY, f), lerp(pz, fz, f))
    camera.rotation.order = 'YXZ'
    camera.rotation.set(lerp(pitch, 0, f), yaw + wrap(m.flyYaw - yaw) * f, 0)
    // a short jolt when the glass breaks
    if (m.shake > 0.002) {
      const a = m.shake * m.shake * 0.22
      camera.position.x += (Math.random() - 0.5) * a
      camera.position.y += (Math.random() - 0.5) * a
      camera.rotation.z = (Math.random() - 0.5) * a * 0.15
      m.shake = reducedMotion ? 0 : damp(m.shake, 0, 7, dt)
    }

    // fog closes in as we enter the room
    const fog = scene.fog as THREE.Fog
    fog.color.copy(FOG_TOP).lerp(FOG_ROOM, k)
    fog.near = lerp(80, 16, k)
    fog.far = lerp(140, 58, k)

    // DOM overlays read these as CSS variables
    if (Math.abs(last.current.p - k) > 0.001 || Math.abs(last.current.f - f) > 0.001) {
      last.current = { p: k, f }
      const s = document.documentElement.style
      s.setProperty('--p', k.toFixed(4))
      s.setProperty('--fly', f.toFixed(4))
    }
  })

  return null
}
