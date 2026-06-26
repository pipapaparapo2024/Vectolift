# VectoLift

Static editor inspired by [3dsvg.design](https://3dsvg.design/) — upload SVG paths, extrude to 3D, style materials, animate, and export PNG.

**Rebrand** of the open-source [renatoworks/3dsvg](https://github.com/renatoworks/3dsvg) editor UI. Core 3D logic uses local **Three.js** (no CDN).

## Stack

- `index.html` + `app.js` — vanilla ES modules
- `vendor/three.module.js`, `OrbitControls.js`, `SVGLoader.js`
- `images/icon.svg` — favicon

## Features

| Area | Details |
|------|---------|
| Input | SVG file upload, drag-and-drop, pixel draw, code editor, star example |
| 3D | ExtrudeGeometry, bevel smoothness, orbit controls |
| Style | Object color, depth, background, material presets |
| Motion | Float, spin, pulse; optional cursor orbit |
| Export | PNG capture (bottom shutter) |

## Local development

```powershell
cd 3dsvg
npx serve -p 3461
```

Open [http://localhost:3461](http://localhost:3461) — requires HTTP for ES modules.

## GitHub Pages

1. Push to [pipapaparapo2024/Vectolift](https://github.com/pipapaparapo2024/Vectolift)
2. Workflow `.github/workflows/pages.yml` → `gh-pages` branch
3. **Settings → Pages → Deploy from branch → gh-pages / (root)**

## Note on cloning

The live site is a Next.js app; this folder is a **static rebuild** with local assets per workspace rules. Pixel draw, PNG/video export, and core 3D editing are included; full upstream parity (embed, text fonts) lives in the [renatoworks/3dsvg](https://github.com/renatoworks/3dsvg) monorepo.

## License

UI clone for portfolio/education. Three.js — MIT. Original 3dsvg project — MIT.
