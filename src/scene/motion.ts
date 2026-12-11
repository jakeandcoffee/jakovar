// Per-frame values shared between DOM handlers and the render loop.
// Kept outside React state so scrolling and dragging never re-render.
export const motion = {
  /** 0 = overhead, 1 = inside the room (from scroll) */
  target: 0,
  progress: 0,
  /** gallery rotation and its velocity (rad, rad/s) */
  spin: 0,
  spinVel: 0,
  dragging: false,
  dragMoved: 0,
  /** where the gallery should turn to while a project is focused */
  focusSpin: null as number | null,
  /** 0 = in the room, 1 = flown into a panel */
  flyTarget: 0,
  flyLinear: 0,
  fly: 0,
  flyY: 0,
  /** camera yaw that looks straight at the panel being flown into */
  flyYaw: 0,
  onArrive: null as null | (() => void),
  onLeave: null as null | (() => void),
  /** normalized pointer, -1..1 */
  pointerX: 0,
  pointerY: 0,
  hovering: false,
  /** W A S D moves the character (only in the room, nothing else open) */
  walk: false,
  /** right-drag orbit around the room: yaw (rad) and elevation (rad, + = above) */
  viewYaw: 0,
  viewEl: 0,
  /** click-to-open: the character leaps at this panel (world yaw and height) and punches it */
  strike: null as null | { yaw: number; y: number; started?: boolean; near?: boolean; hit?: boolean },
  /** called once, the moment the fist meets the glass */
  onHit: null as null | (() => void),
  /** camera shake, 0..1, decays on its own */
  shake: 0,
}

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt))
