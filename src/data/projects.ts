// Your projects. 12–24 works best: they are repeated to fill the 36 wall slots.
//
// To use a real screenshot, put it in /public/projects (about 1600×1000, WebP or JPG)
// and set `image: '/projects/my-shot.webp'`. Until then a colored placeholder card is drawn.
// `video` is an optional short muted clip shown in the hover preview card.

/** live = the site is up; progress = still being built. Shown as a glowing dot (see STATUS). */
export type Status = 'live' | 'progress'

export const STATUS: Record<Status, { label: string; color: string }> = {
  live: { label: 'Live', color: '#3ee08f' },
  progress: { label: 'In progress', color: '#ffc94a' },
}

export type Look = { bg: string; fg: string; orb: string; btn: string; btnFg: string }

export type Project = {
  slug: string
  title: string
  kind: string
  summary: string
  role: string
  year: string
  stack: string
  client: string
  url: string
  status: Status
  image?: string
  video?: string
  look: Look
}

const looks: Look[] = [
  { bg: '#1a2c52', fg: '#ffffff', orb: '#7fb2ff', btn: '#ffffff', btnFg: '#13213d' },
  { bg: '#0d5a6a', fg: '#eafcff', orb: '#46d6ff', btn: '#eafcff', btnFg: '#0d3f4a' },
  { bg: '#1e2633', fg: '#eef3fa', orb: '#9fc3ff', btn: '#eef3fa', btnFg: '#161c26' },
  { bg: '#143a4a', fg: '#ffffff', orb: '#5fe0ff', btn: '#ffffff', btnFg: '#0d2833' },
  { bg: '#12344d', fg: '#e8f4ff', orb: '#4fd1ff', btn: '#4fd1ff', btnFg: '#0b2233' },
  { bg: '#2a3442', fg: '#ffffff', orb: '#ffd08a', btn: '#ffffff', btnFg: '#1d242e' },
  { bg: '#151a24', fg: '#f4f6fb', orb: '#5b8cff', btn: '#5b8cff', btnFg: '#ffffff' },
  { bg: '#18263d', fg: '#ffffff', orb: '#7fe3ff', btn: '#7fe3ff', btnFg: '#0c1422' },
  { bg: '#1c3a66', fg: '#ffffff', orb: '#bfe3ff', btn: '#ffffff', btnFg: '#142a4a' },
  { bg: '#0f4a4f', fg: '#ffffff', orb: '#8affd8', btn: '#ffffff', btnFg: '#0a3236' },
]

const placeholder = (n: number, title: string, kind: string, look: number, status: Status = 'live'): Project => ({
  slug: `project-${String(n).padStart(2, '0')}`,
  title,
  kind,
  summary: '[One or two lines on the problem, what you built and the result.]',
  role: '[Lead front-end]',
  year: '[Year]',
  stack: '[React, GSAP]',
  client: '[Client]',
  url: '#',
  status,
  look: looks[look % looks.length],
})

export const projects: Project[] = [
  placeholder(1, 'Brand site', 'Brand site', 0),
  placeholder(2, 'HCP portal', 'Portal', 1),
  placeholder(3, 'iOS app', 'Mobile app', 4, 'progress'),
  placeholder(4, 'Campaign', 'Campaign', 7),
  placeholder(5, 'Dashboard', 'Dashboard', 5),
  placeholder(6, 'Microsite', 'Microsite', 3, 'progress'),
  placeholder(7, 'Design system', 'Design system', 2),
  placeholder(8, 'Product launch', 'Landing page', 8),
  placeholder(9, 'Data story', 'Interactive', 6, 'progress'),
  placeholder(10, 'E-commerce', 'Storefront', 9),
  placeholder(11, 'Booking flow', 'Web app', 0),
  placeholder(12, '3D configurator', 'WebGL', 7, 'progress'),
]
