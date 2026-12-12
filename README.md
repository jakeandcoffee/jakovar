# Jakovar · jakovar.com

The portfolio site of Jake Huang, a front-end developer, built as a 3D gallery you step into.

Visitors start high above a ring of glowing glass panels floating in space. Scrolling dives the camera down into the ring, where a 3D character stands on a glass platform among stars, asteroids, a comet and the moon. Each panel is a project. Click one and the character flies at it Superman-style, punches through the glass, and the project page opens. A plain HTML list view covers anyone who wants the work without the 3D.

**Stack:** Vite · React 19 · TypeScript · Three.js via React Three Fiber and drei.

---

## Run it locally

You need [Node.js](https://nodejs.org/) 20.19+ or 22.12+ (Vite's minimum).

```bash
npm install        # once
npm run dev        # dev server with hot reload → http://localhost:5173
npm run build      # type-check, then build the static site into dist/
npm run preview    # serve the built dist/ locally to check it
```

The build is a plain static site with no server code, so any static host works.

### Publish (Hostinger)

1. `npm run build`
2. Upload the **contents** of `dist/` into `public_html/` (File Manager or FTP).
3. Leave `public_html/api/` (the WiggleSpark server) alone: don't delete it while replacing files.

Routing uses the URL hash (`#/work/<slug>`), so the host needs no rewrite rules.

---

## How to use the site

| Action | What happens |
| --- | --- |
| Scroll | Dive from the overhead view down into the ring |
| Drag (or ← →) | Spin the ring of panels |
| Right-drag | Orbit the camera around the room |
| W A S D | Walk the character around the platform |
| Hover a panel | Panel lifts and glows, a preview card appears |
| Click a panel | Character punches through it, project page opens |
| Esc / browser back | Leave the project page and fly back out |
| "All projects (list view)" | Plain HTML list of every project |

Panels and the character only respond once you have scrolled all the way in. Before that, a hint offers to glide you in.

---

## Techniques used

**Scroll-driven camera.** Scroll position becomes a single progress value from 0 (overhead) to 1 (in the room). The camera's tilt, height, distance and the fog are all interpolated from that value, so the whole dive is one continuous, reversible animation. A spacer `div` provides the scroll length.

**Render-loop state kept outside React.** Per-frame values such as spin, velocity, fly progress and pointer position live in a plain mutable object ([src/scene/motion.ts](src/scene/motion.ts)) that DOM handlers write and `useFrame` reads. Scrolling and dragging never trigger React re-renders. React state is reserved for discrete changes: which mode you're in, which panel is hovered, which page is open.

**Frame-rate-independent easing.** Motion uses exponential damping (`damp`) and cubic ease-in-out, with the delta time capped, so animations look the same at 30 or 144 fps. Spin keeps inertia after a drag.

**Procedural geometry.** The panels are curved strips cut from a cylinder (36 slots in 3 rows of 12) and built from scratch. The asteroids are displaced icosahedrons drawn in a single `InstancedMesh`. The crystal under the platform is a jittered cone, and the comet tails are tapered ribbons built vertex by vertex.

**Canvas-generated textures.** Panel cards, glows, the star-map floor and halos are drawn with the 2D Canvas API and uploaded as `CanvasTexture`. Projects without a screenshot still get a styled placeholder card, and a real image replaces it once it loads. Fonts are loaded before the cards are drawn so the text renders correctly.

**Custom GLSL shaders.** Hand-written shaders draw the fading platform edge, the meteor trails, the comet's streaky ion and dust tails and its particles, the shattering glass shards, and the moon. The moon shader uses NASA elevation data to bump the surface normals and lights them with a soft terminator line between day and night.

**Character animation with procedural posing.** The character is a rigged Mixamo `.glb` that plays Idle and Walk clips through drei's `useAnimations`. W A S D movement is relative to the camera and kept inside the platform. The flying punch is posed in code: an `aimBone` helper rotates each bone toward a target direction (arms, legs, head, every finger curled into a fist), the body follows an arc, and it is positioned so the fist lands exactly on the glass.

**Cinematic camera moves.** Opening a project runs a timed sequence: a wide side-on shot of the flight, a cut to the far side of the glass for the impact, camera shake, the shatter, then the fly-in. If the character is missing, a timeout skips straight to the fly-in so nothing gets stuck.

**Real-time reflections and shadows.** The platform uses drei's `MeshReflectorMaterial` to mirror the character and panels. A directional light casts soft shadows (`shadows="percentage"`).

**Hash routing and history.** Every project has a deep link (`#/work/<slug>`). The browser back and forward buttons fly out of and into panels, and opening a link directly skips the intro animation.

**Accessibility and fallbacks.** `prefers-reduced-motion` turns off the punch, smooth scrolling, damping and the moon's drift. The list view is plain HTML. The field of view widens on portrait screens so the ring still fits on phones.

**CSS bridged to the 3D scene.** The camera rig writes `--p` (dive progress) and `--fly` (fly-in progress) as CSS variables each frame, so the HTML overlays fade and move in sync with the 3D scene without React being involved.

---

## Make it yours

| What | Where |
| --- | --- |
| Name, intro, blurbs, links | [src/data/site.ts](src/data/site.ts) |
| Projects (title, summary, role, year, stack, client, url, status) | [src/data/projects.ts](src/data/projects.ts) |
| Screenshots (~1600×1000 WebP/JPG) | `public/projects/`, then `image: '/projects/x.webp'` |
| Hover preview clips (short, muted MP4) | `video: '/projects/x.mp4'` |
| 3D character (.glb, clips named `Idle` / `Walk`) | `public/models/` + `avatarUrl` in `site.ts` (`null` for none) |
| Ring size, rows, camera stops | [src/scene/layout.ts](src/scene/layout.ts) |
| Colors | [src/styles.css](src/styles.css) (`:root`) and [src/scene/CameraRig.tsx](src/scene/CameraRig.tsx) (fog) |

The current project list is tracked in [instructions/gallery-list.md](instructions/gallery-list.md).

## Project layout

```
src/
  App.tsx              modes (explore → flying → project → returning), scroll, input, routing
  data/                site.ts (personal info), projects.ts (the work)
  scene/
    CameraRig.tsx      scroll → camera, fly-in and punch shots, spin inertia, fog, CSS vars
    Gallery.tsx        curved panels, intro swirl, hover lift + glow, glass shatter
    Room.tsx           lights, stars, platform, and the walking / punching character
    Space.tsx          glass platform, crystal base, asteroids, meteors, comet, moon
    textures.ts        canvas-drawn panel cards, glows, star-map floor
    layout.ts          ring dimensions, slot positions, camera stops
    motion.ts          shared per-frame state + easing helpers
  ui/                  HTML overlays: header, intro, hover card, project page, list view
public/
  models/person.glb    the character
  textures/moon/       NASA SVS CGI Moon Kit (public domain) colour + height maps
  wigglespark/         static privacy and terms pages → jakovar.com/wigglespark/…
```
