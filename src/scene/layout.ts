import { projects } from '../data/projects'

// The gallery is the inside of a cylinder: ROWS × COLS curved panels.
export const R = 11 // cylinder radius
export const COLS = 12
export const ROW_Y = [3.6, 0, -3.6] // top, middle, bottom
export const PANEL_W = 5.55 // arc length of a panel
export const PANEL_H = 3.4

// Room pieces
export const FLOOR_Y = -3.75

// Camera stops
export const CAM_TOP_Y = 34 // overhead, looking straight down
export const CAM_ROOM = { y: -0.45, z: 8.3 } // inside, eye level
export const CAM_FLY_DIST = 4.4 // distance from a panel when flown into

export type Slot = {
  slot: number
  row: number
  col: number
  angle: number // radians around the Y axis
  y: number
  project: number // index into projects
}

export const slots: Slot[] = ROW_Y.flatMap((y, row) =>
  Array.from({ length: COLS }, (_, col) => {
    const slot = row * COLS + col
    return {
      slot,
      row,
      col,
      angle: (col / COLS) * Math.PI * 2,
      y,
      // offset each row so stacked panels show different projects
      project: (col + row * 5) % projects.length,
    }
  }),
)

/** The slot for a project, preferring the middle row. */
export function slotForProject(project: number): Slot {
  return slots.find((s) => s.project === project && s.row === 1) ?? slots.find((s) => s.project === project) ?? slots[0]
}

/** Gallery spin that puts `angle` straight in front of the camera, nearest to `current`. */
export function spinToFace(angle: number, current: number) {
  const target = -angle
  const TAU = Math.PI * 2
  return target + Math.round((current - target) / TAU) * TAU
}
