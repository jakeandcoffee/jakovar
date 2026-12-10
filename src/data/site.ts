// Everything personal about the site lives here. Edit freely.
export const site = {
  name: 'Jake Huang',
  introLine1: "I'm Jake.",
  introLine2: 'A front-end developer.',
  leftBlurb: 'Senior front-end developer building fast, accessible web experiences.',
  rightBlurb: 'From the first sketch to a fully working site.',
  links: {
    linkedin: '#', // TODO: your LinkedIn URL
    github: '#', // TODO: your GitHub URL
    contact: '#', // TODO: mailto: link or contact page
  },
  /**
   * The rigged character standing in the room. W A S D walks it.
   * Any .glb in /public works (e.g. a Mixamo character): name its clips
   * Idle / Walk, or the first clip plays as the idle loop.
   * Set to null to leave the room empty.
   */
  avatarUrl: '/models/person.glb' as string | null,
  avatarScale: 1.3,
}
