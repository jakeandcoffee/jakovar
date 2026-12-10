import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CAM_FLY_DIST, CAM_ROOM, CAM_TOP_Y, R } from './layout'
import { clamp, damp, easeInOut, lerp, motion } from './motion'

const FOG_TOP = new THREE.Color('#030407')
const FOG_ROOM = new THREE.Color('#0a0f18')
const FLY_SECONDS = 1.3

/**
 * The whole visit is three numbers, as in the prototype:
 * tilt (looking down → eye level), push (high above → inside), spin (gallery rotation).
 */
export function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const { camera, scene, size } = useThree()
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
    const yaw = m.viewYaw
    const el = m.viewEl * (1 - f) * k
    const px = Math.sin(yaw) * Math.cos(el) * z
    const py = y + Math.sin(el) * z
    const pz = Math.cos(yaw) * Math.cos(el) * z
    // fly toward the clicked panel wherever it sits on the ring (no turning the ring first)
    const fd = R - CAM_FLY_DIST
    const fx = -Math.sin(m.flyYaw) * fd
    const fz = -Math.cos(m.flyYaw) * fd
    camera.position.set(lerp(px, fx, f), lerp(py, m.flyY, f), lerp(pz, fz, f))
    camera.rotation.order = 'YXZ'
    camera.rotation.set(lerp(tilt - el, 0, f), lerp(yaw, m.flyYaw, f), 0)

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
