import * as THREE from 'three'
import { STATUS, type Project } from '../data/projects'

const W = 1120
const H = 680
const RADIUS = 28

export type PanelArt = { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement; thumb: () => string }

/** Draws a project card (placeholder, or the real screenshot once it loads) onto a canvas texture. */
export function makePanelArt(p: Project, index: number): PanelArt {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8

  drawPlaceholder(ctx, p, index)

  if (p.image) {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      drawImage(ctx, img, p)
      texture.needsUpdate = true
    }
    img.src = p.image
  }

  let cached: string | null = null
  const thumb = () => p.image ?? (cached ??= canvas.toDataURL('image/webp', 0.85))
  return { texture, canvas, thumb }
}

function clipCard(ctx: CanvasRenderingContext2D) {
  ctx.clearRect(0, 0, W, H)
  ctx.beginPath()
  ctx.roundRect(0, 0, W, H, RADIUS)
  ctx.clip()
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, p: Project, index: number) {
  const L = p.look
  ctx.save()
  clipCard(ctx)
  // tinted glass: see-through, frosted toward the top
  ctx.globalAlpha = 0.5
  ctx.fillStyle = L.bg
  ctx.fillRect(0, 0, W, H)
  ctx.globalAlpha = 1
  const frost = ctx.createLinearGradient(0, 0, 0, H)
  frost.addColorStop(0, 'rgba(255,255,255,0.10)')
  frost.addColorStop(1, 'rgba(255,255,255,0.02)')
  ctx.fillStyle = frost
  ctx.fillRect(0, 0, W, H)

  // orb
  const g = ctx.createRadialGradient(W - 170, H - 150, 10, W - 120, H - 80, 300)
  g.addColorStop(0, L.orb)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalAlpha = 0.6
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(W - 90, H - 60, 240, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1

  // fake nav
  ctx.fillStyle = L.fg
  ctx.globalAlpha = 0.45
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.roundRect(68 + i * 84, 64, 68, 16, 8)
    ctx.fill()
  }
  ctx.globalAlpha = 0.7

  // tag
  ctx.font = '500 28px Inter, sans-serif'
  ctx.letterSpacing = '5px'
  ctx.fillText(`PROJECT ${String(index + 1).padStart(2, '0')}`, 68, 170)
  ctx.globalAlpha = 1
  ctx.letterSpacing = '0px'

  // title
  ctx.font = '400 104px "Instrument Serif", Georgia, serif'
  ctx.fillText(p.title, 64, 270, W - 130)

  // button
  ctx.font = '600 28px Inter, sans-serif'
  const label = 'View work'
  const bw = ctx.measureText(label).width + 72
  ctx.fillStyle = L.btn
  ctx.beginPath()
  ctx.roundRect(68, 320, bw, 72, 36)
  ctx.fill()
  ctx.fillStyle = L.btnFg
  ctx.fillText(label, 104, 366)
  glassFinish(ctx)
  drawStatus(ctx, p)
  ctx.restore()
}

/** Glowing status dot in the top-right corner: green = live, yellow = in progress. */
function drawStatus(ctx: CanvasRenderingContext2D, p: Project) {
  const { color } = STATUS[p.status]
  const x = W - 72
  const y = 72
  ctx.save()
  // soft halo
  const halo = ctx.createRadialGradient(x, y, 0, x, y, 56)
  halo.addColorStop(0, color + 'aa')
  halo.addColorStop(0.35, color + '44')
  halo.addColorStop(1, color + '00')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(x, y, 56, 0, Math.PI * 2)
  ctx.fill()
  // ring and core
  ctx.shadowColor = color
  ctx.shadowBlur = 24
  ctx.strokeStyle = color + '99'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(x, y, 24, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath()
  ctx.arc(x - 4, y - 4, 4.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Light sheen across the top and a bright beveled edge, so every card reads as glass. */
function glassFinish(ctx: CanvasRenderingContext2D) {
  const sheen = ctx.createLinearGradient(0, 0, W * 0.55, H)
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)')
  sheen.addColorStop(0.35, 'rgba(255,255,255,0.05)')
  sheen.addColorStop(0.6, 'rgba(255,255,255,0)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, W, H)

  const edge = ctx.createLinearGradient(0, 0, W, H)
  edge.addColorStop(0, 'rgba(255,255,255,0.75)')
  edge.addColorStop(0.5, 'rgba(180,205,240,0.22)')
  edge.addColorStop(1, 'rgba(140,220,255,0.6)')
  ctx.strokeStyle = edge
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(2.5, 2.5, W - 5, H - 5, RADIUS - 2)
  ctx.stroke()
}

function drawImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, p: Project) {
  ctx.save()
  clipCard(ctx)
  const s = Math.max(W / img.width, H / img.height)
  const w = img.width * s
  const h = img.height * s
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
  glassFinish(ctx)
  drawStatus(ctx, p)
  ctx.restore()
}

/** Soft rounded halo used behind a hovered panel. */
export function makeGlowTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 340
  const ctx = c.getContext('2d')!
  ctx.shadowColor = 'rgba(110,180,255,1)'
  ctx.shadowBlur = 44
  ctx.fillStyle = '#9fd8ff'
  ctx.beginPath()
  ctx.roundRect(48, 48, 512 - 96, 340 - 96, 18)
  ctx.fill()
  ctx.fill() // second pass doubles the halo strength
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Dark glass floor: a soft nebula glow with faint orbit rings and scattered stars. */
export function makeFloorTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const ctx = c.getContext('2d')!
  const S = 1024
  const m = S / 2
  const g = ctx.createRadialGradient(m, m, 0, m, m, m)
  g.addColorStop(0, 'rgba(46,78,130,0.8)')
  g.addColorStop(0.25, 'rgba(22,36,62,0.8)')
  g.addColorStop(0.6, 'rgba(9,14,24,0.8)')
  g.addColorStop(1, 'rgba(3,4,8,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)

  // a cyan swirl off-center, like a nebula arm
  const arm = ctx.createRadialGradient(m * 1.35, m * 0.8, 0, m * 1.35, m * 0.8, m * 0.6)
  arm.addColorStop(0, 'rgba(70,200,255,0.16)')
  arm.addColorStop(1, 'rgba(70,214,255,0)')
  ctx.fillStyle = arm
  ctx.fillRect(0, 0, S, S)

  // orbit rings
  ctx.lineWidth = 2
  for (const [r, a] of [[0.3, 0.35], [0.52, 0.25], [0.74, 0.15]] as const) {
    ctx.strokeStyle = `rgba(170,200,240,${a * 0.7})`
    ctx.beginPath()
    ctx.arc(m, m, m * r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // stars
  for (let i = 0; i < 700; i++) {
    const ang = Math.random() * Math.PI * 2
    const rad = Math.sqrt(Math.random()) * m * 0.95
    const size = Math.random() < 0.08 ? 2.4 : 1.1
    ctx.fillStyle = `rgba(230,235,255,${0.3 + Math.random() * 0.7})`
    ctx.beginPath()
    ctx.arc(m + Math.cos(ang) * rad, m + Math.sin(ang) * rad, size, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Soft round glow (center color fading to transparent). */
export function makeRadialGlow(color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, color)
  g.addColorStop(0.35, color.replace(/[\d.]+\)$/, '0.35)'))
  g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
