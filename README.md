# KageFrame — Hybrid 2D Anime Compositor Studio

Mobile-friendly React + Vite + HTML5 Canvas 2.5D compositor studio driven by `public/episodes/ep01/script.json` and ready to deploy cleanly on Vercel.

## Features

- **Layered 2.5D Renderer** (`src/engine/compositor.js`): 1920×1080 logical canvas with background PNGs, mid-ground character sprites (`idle`, `mouth_closed`, `mouth_open`, `blink`, `scared`, `doppelganger`), foreground parallax props, ambient drifting dust motes, and keyframed camera `zoom`, `pan`, and `shake`.
- **Smart Labeled Silhouette Fallbacks** (`src/engine/placeholders.js`): Plays immediately with zero broken images until you add painted PNGs to `public/episodes/ep01/`.
- **Dimension & Horror FX Layer** (`src/engine/fx.js`):
  - One-toggle `world: "real" | "mirror"` color grade (cold moonlight blue monochrome, high contrast, scanlines, horizontally flipped background signage text).
  - Liquid-mercury ripple distortion on the mirror zone (captured faithfully inside exported video!).
  - Chalk-dust particle burst (script-triggered and live manual trigger).
  - Moving eye overlay coordinates for framed portraits (`track`, `dart`, `snap_to_camera`).
  - Ink Capsule blackout masking everything except the glowing cyan pass PNG.
- **Audio + Lip-Sync** (`src/engine/audio.js`): Loads MP3/WAV cues from `script.json`, automatically falls back to procedural Web Audio horror synths when files are missing, and drives `mouth_closed` ↔ `mouth_open` swaps via a dedicated dialogue `AnalyserNode`.
- **Studio Controls**: Play/Pause, touch/drag scrub bar with FX & dialogue markers, shot jumper, Mirror/Real toggle, drag-and-drop asset replacement panel (single-slot or batch filename auto-match via Object URLs), live subtitle overlay, and Canvas + Audio `MediaRecorder` export (`.webm`/`.mp4`).

## Local Development

```bash
npm install
npm run dev
```

## Deploy on Vercel

Push this repository to GitHub and import it in Vercel — `vercel.json` is preconfigured for Vite (`npm run build` → `dist`) and serves `public/episodes/ep01/` assets directly.

See [`public/episodes/ep01/README.md`](public/episodes/ep01/README.md) for drop-in PNG/MP3/WAV asset naming.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause |
| `[` / `]` | Previous / Next shot |
| `←` / `→` | Scrub 1s |
| `M` | Toggle Mirror / Real grade |
| `S` | Toggle subtitles |
| `B` | Trigger Chalk Burst |
| `I` | Toggle Ink Capsule blackout |
