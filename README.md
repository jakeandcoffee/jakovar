# Jakovar · jakovar.com

The Jakovar brand website: a 3D portfolio gallery.
Stack: Vite + React + TypeScript + React Three Fiber.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

## Publish (Hostinger)
1. `npm run build`
2. Upload the **contents** of `dist/` into `public_html/` (File Manager or FTP).
3. Leave `public_html/api/` (the WiggleSpark server) alone: don't delete it while replacing files.

Routing uses `#/work/<slug>`, so no rewrite rules are needed.

## Other pages
Static pages under `public/` are copied to the site as they are:
- `public/wigglespark/privacy/` → jakovar.com/wigglespark/privacy/
- `public/wigglespark/terms/` → jakovar.com/wigglespark/terms/

## The visit
1. **Overhead ring:** camera looks straight down a cylinder of 3 × 12 curved project panels.
2. **Scroll in:** scroll progress drives three values: tilt (−90° → eye level), push (high above → inside), spin.
3. **Room:** orange fog, sandy floor, rock, figure in the middle. Drag (or ← →) to spin; hover lifts + glows a panel and shows a preview card.
4. **Click:** gallery turns the panel to face you, the camera flies in, the project page opens at `#/work/<slug>`.
   Back button / browser back flies out again. "All projects (list view)" is the plain HTML fallback.

## Make it yours
| What | Where |
| --- | --- |
| Name, intro, blurbs, links | `src/data/site.ts` |
| Projects (title, summary, role, year, stack, client, url) | `src/data/projects.ts` |
| Screenshots (~1600×1000 WebP/JPG) | `public/projects/`, then `image: '/projects/x.webp'` |
| Hover preview clips (short, muted MP4) | `video: '/projects/x.mp4'` |
| 3D avatar (.glb, first clip = idle) | `public/avatar.glb` + `avatarUrl` in `site.ts` |
| Ring size, rows, camera stops | `src/scene/layout.ts` |
| Colors | `src/styles.css` (`:root`) and `src/scene/CameraRig.tsx` (fog) |

## Files
- `src/scene/CameraRig.tsx`: scroll → camera, fly-in timeline, spin inertia, fog, CSS vars `--p` / `--fly`
- `src/scene/Gallery.tsx`: curved panels, hover lift + glow, click
- `src/scene/Room.tsx`: lights, floor, rock, stand-in figure / GLB avatar
- `src/scene/textures.ts`: panel art (placeholder card or your screenshot), glow, floor
- `src/ui/*`: header/intro/hover card, project page, list view
