# Episode 01 Assets (`public/episodes/ep01/`)

Until you place painted PNGs or audio files here, KageFrame renders clean labeled silhouettes and Web Audio horror synth fallbacks so the full timeline plays immediately.

Drop real files in matching subfolders (or drag-and-drop them live inside the Studio Assets drawer to preview via Object URLs):

```text
public/episodes/ep01/
├── script.json
├── bg/
│   ├── hallway_east.png        # 1920x1080 painted background
│   ├── mirror_alcove.png       # 1920x1080 painted background
│   └── gallery_wall.png        # 1920x1080 painted background
├── chars/
│   ├── ren_idle.png            # Transparent PNG, anchored at bottom center
│   ├── ren_mouth_closed.png    # Used when AnalyserNode amplitude < threshold
│   ├── ren_mouth_open.png      # Used when AnalyserNode amplitude >= threshold
│   ├── ren_blink.png           # Auto-swapped during natural blink intervals
│   ├── ren_scared.png          # Scared expression slot
│   └── ren_doppelganger.png    # Mirror/doppelganger swap slot
├── props/
│   ├── fg_doorframe_left.png   # Foreground parallax PNG
│   ├── fg_chalk_tray.png       # Foreground parallax PNG
│   ├── fg_shards_top.png       # Foreground parallax PNG
│   └── fg_lantern_right.png    # Foreground parallax PNG
├── fx/
│   └── pass_cyan.png           # Glowing cyan pass revealed during Ink Capsule blackout
└── audio/
    ├── d01_ren.mp3             # Dialogue cues (MP3/WAV)
    ├── d02_ren.mp3
    ├── d03_ren.mp3
    ├── d04_doppel.mp3
    ├── d05_ren.mp3
    ├── d06_ren.mp3
    ├── sfx_ambient_drone.mp3   # Ambient bed (loops softly)
    ├── sfx_footstep.wav
    ├── sfx_mirror_ripple.wav
    ├── sfx_chalk_burst.wav
    ├── sfx_stinger.wav
    ├── sfx_heartbeat.wav
    ├── sfx_ink_blackout.wav
    └── sfx_pass_glow.wav
```

Tip: Re-run `git push` after adding files to `public/episodes/ep01/` and Vercel will serve them directly with zero config changes.
