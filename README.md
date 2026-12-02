# Healthier

Design explorations for Healthier: hero studies, landing pages, a hospital tower, Sphero identity work and type studies. Each exploration is its own page under `app/sandbox`, and most are live Three.js or WebGL scenes tuned with [DialKit](https://www.npmjs.com/package/dialkit) panels.

All names, figures, studies and patient details shown in these pages are placeholders.

## Running it

Use Node.js 20.9 or newer (see `.nvmrc`).

```bash
npm ci
npm run dev
```

Then open [the explorations index](http://localhost:3000/), which lists every study.

To check and build:

```bash
npm run lint
npm run typecheck
npm run build
npm start
```

## How the project is laid out

| Path | What it holds |
| --- | --- |
| `app/page.tsx` | The explorations index. Studies are grouped as Latest, Saved versions, Hero studies, Type studies, Hospital towers, Sky studies, Hospital elevations, and Sphero and identity. |
| `app/sandbox/<study>/` | One folder per study: its `page.tsx`, its view, its scene or shader, its DialKit controls and its CSS module. |
| `app/sandbox/settings-kit.ts` | Creates a DialKit panel with a **Reset to Defaults** button. Every panel uses it. |
| `public/fonts` | ABC Diatype, ABC Diatype Mono, KMR Melange Grotesk and Univers Next. These are licensed typefaces; keep this repository private unless the licences allow otherwise. |
| `public/logos` | Healthier marks, and the HIPAA and AICPA SOC logos used on the Reticles page. |
| `public/tower`, `public/tex`, `public/models` | Scans, textures and models for the hospital and landing page, with their credits. |
| `scripts/cloud-studies` | Tools for the baked sky studies. |

### Conventions

- **Saved versions are frozen.** A study listed under Saved versions is a copy of a working study at the moment it was saved, with its own DialKit ids so its settings never mix with the working copy. Make changes in the working copy (for example `reticle-orbs`), never in the `-saved` folder.
- **Every DialKit panel has Reset to Defaults**, which restores the panel's declared defaults. When a default changes, the panel id is bumped (for example `reticle-orbs-roll-2`) so stored values from older visits don't hide the new default.
- **This is Next.js 16.** Its APIs differ from earlier versions; read `node_modules/next/dist/docs/` before changing framework code (see `AGENTS.md`).

## Hero studies

### Reticles (`app/sandbox/reticle-orbs`)

The current hero. A headline on the left, and on the right a phone in front of a field of typeset cancer research: charts, tables, genes, trial results and literature notes, fading toward the headline and the top and bottom edges.

- **Glass balls** roll over the research behind the phone. Each is drawn in a fragment shader (`shader.ts`) as a solid ball of glass that magnifies and refracts the page under it, with a pool of light gathered in its lower half. Every ball is lit the same way, from the lamp above the phone, so none turns dark near it.
- **A cross inside each ball**: three hairline square bars, traced through the refracting glass. It turns as the ball rolls, as a ball turning on a table would, and settles square to the reader as the ball comes to rest, so it reads as a plus from above (`roll.ts`).
- **Stops**: each ball rolls to a piece of data on the page (a chart, a table row, a finding), rests, and moves on. Stops are chosen where the research is visible, clear of the phone and the other balls, and never near the headline, and no ball rolls past the headline (`orbs.ts`).
- **Outline state (off by default)**: with Reticle › show on, the glass gives way at each stop to a flat outline, a plus and a ring of dial ticks with one long tick that sweeps round, slows and stops on what it has found, then returns to glass.
- **Phone screen** (`phone-screen.tsx`): the app's research-brief screen, drawn at 402 × 874 and scaled to the phone. It has a status bar, the blue mark, the brief headline, a questions card, a researching card with progress steps and two buttons, and a floating frosted-glass tab bar with an Ask button.
- **Compliance** (`compliance.tsx`): HIPAA and AICPA SOC logos where a QR code used to be, turned into one flat color with an SVG filter, white in dark mode and 30% grey in light mode, shown only once both have loaded.
- **Light mode** is the default, with the page at `#F7F7F5`.

DialKit panels: Appearance, Roll (count, size, speed, rest, apart, lock), Cross (show, color, size), Lamp, Glass (body color, solidity, magnification, refraction, dispersion, fade), Pool of light, Reticle, Page, Light mode and Entrance.

**Reticles · Phone** (`reticle-orbs-saved`) is the saved version from before the rolling balls, with orbs orbiting the phone.

### Research field (`app/sandbox/research-field`)

The same headline over a full field of research data, with glass orbs that hop between places, rest, and show curved labels while they "think". The orbs are real Three.js spheres with a traced-glass material, a shared gradient wrapped around their lower rim, and icons inside that bend with the glass. **Research field** under Saved versions (`research-field-saved`) is the tilted version with reticles; `research-field-v1` is the version from before the Three.js rebuild.

### Glass ring studies

`glass-ring`, `glass-ring-threads`, `glass-ring-metadata`, `glass-ring-mono` and `glass-ring-flat` explore the Healthier mark as a glass ring with metadata around it. `glass-ring-color` and `glass-ring-metadata-saved` are saved versions.

## Type studies

`case-lenses` and `case-type` set a patient case in type, read through lenses. `case-lenses-saved` is a saved version and `case-flat` a flat variant.

## Hospital towers

- [Hospital tower](http://localhost:3000/sandbox/hospital) opens on the crown of a 12-floor clinical tower. Scroll to descend to the entrance, or use the camera panel to adjust the starting and ending heights. The Tower lighting panel controls the setting sun, sky fill and reflections, ward and entrance fixtures, contact shadows, reflective paving and water, and fixture glow. [Tower asset credits](public/tower/CREDITS.md) list the local scans, photographs and generated texture atlases. The earlier six-floor hospital is available in [elevation](http://localhost:3000/sandbox/hospital/elevation) and [one-point perspective](http://localhost:3000/sandbox/hospital/perspective).
- [Gradient hospital tower](http://localhost:3000/sandbox/hospital/gradient) has twelve pill-shaped floors and a side elevator. The freestanding roof logo is off by default; enable **Show Rooftop Logo** in **Tower controls** to display it. Its baked cumulus sky lights the white mineral slabs and reflects in the glass and metal. The [projected glass tower](http://localhost:3000/sandbox/hospital/gradient/next) uses frosted, transmissive floor plates and luminous white pane joints. The [original gradient](http://localhost:3000/sandbox/hospital/gradient/original) and the [sky studies](http://localhost:3000/sandbox/cloud-studies) are also available.

### Hospital blueprint studies

All three are live Three.js scenes with a fixed, front-facing orthographic camera, moving Spheros, and a dark mode switch.

| Study | Preview | Model |
| --- | --- | --- |
| Milan, default | [Five-floor blueprint](http://localhost:3000/sandbox/hospital/blueprint) | [milan.ts](app/sandbox/hospital/blueprint/milan.ts) models two glass wings with sloping rooflines, recessed bridges, and a sheltered ground floor. |
| Original | [Six-floor blueprint](http://localhost:3000/sandbox/hospital/blueprint/original) | [building.ts](app/sandbox/hospital/building.ts) builds the exposed frame, exterior promenade, and lift in blueprint mode. |
| Terraced | [Stepped hospital blueprint](http://localhost:3000/sandbox/hospital/blueprint/terraced) | The [roof profile](app/sandbox/hospital/blueprint/terraced.ts) steps through the upper wards of the [original hospital model](app/sandbox/hospital/building.ts), from a six-floor clinical wing to a four-floor wing. |

## Sphero and identity

- [Glowing spheres](http://localhost:3000/sandbox/glowing-spheres) and its variants (sky, lanes, machine, gradient, orbits) animate the Sphero pair with glowing, dipped materials.
- [Sphero landing page](http://localhost:3000/landing) serves the original design from `public/index.html`. Its modules, models, textures and fonts use relative paths, and it loads Three.js 0.170.0 from jsDelivr. It came from `~/Healthier-Sphero`, branch `landing-page-v29`, commit `00989cab8d0c4c2510fe411e4428b64328f6fd48`, under `06-landing/`. Texture credits are in `public/tex/CREDITS.txt`.
- [Sphero material sandbox](http://localhost:3000/sandbox) is an independent Three.js scene: drag to orbit, scroll or pinch to zoom, and choose a body finish in DialKit. The aluminum materials live in `app/sandbox/aluminum.ts`; the geometry, warm backlight and reflected floor lighting live in `app/sandbox/sphero-scene.tsx`. The head diameter is 55.5% of the body diameter, and the gap between the spheres is 20% of the head diameter.
- `two-hospital-plus-logos` compares two hospital-plus marks.

## Not yet checked

The most recent studies (Reticles, Research field) were built and reviewed in a preview without a full `next build`, lint or type check, and haven't been tried in Firefox, on phones or with reduced motion. Run the checks above before relying on them.
