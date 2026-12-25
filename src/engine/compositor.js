/**
 * Hybrid 2.5D Anime Compositor Engine (HTML5 Canvas 1920x1080 logical pipeline).
 * Combines parallax layers, keyframed camera, character expression & lip-sync swaps,
 * ambient drifting dust, mirror liquid-mercury ripples, portrait eye tracking,
 * chalk-dust bursts, Ink Capsule pass blackout, world color grades, and subtitles.
 */

import { sampleCamera, clamp } from './easing.js';
import { findShotAtTime, findActiveDialogue } from './scriptSchema.js';
import {
  drawPlaceholderBackground,
  drawBackgroundSignage,
  drawPlaceholderPortrait,
  drawPlaceholderCharacter,
  drawPlaceholderProp
} from './placeholders.js';
import {
  ChalkBurstSystem,
  renderMirrorMercuryZone,
  renderPortraitEyeOverlay,
  applyWorldGrade,
  renderInkCapsuleBlackout
} from './fx.js';

export class AnimeCompositor {
  constructor(canvas, assetManager) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.assetManager = assetManager;

    this.width = 1920;
    this.height = 1080;
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    // Offscreen canvases for Mirror zone reflection & Ink Capsule blackout
    this.mirrorSourceCanvas = document.createElement('canvas');
    this.mirrorSourceCanvas.width = 560;
    this.mirrorSourceCanvas.height = 760;

    this.inkMaskCanvas = document.createElement('canvas');
    this.inkMaskCanvas.width = this.width;
    this.inkMaskCanvas.height = this.height;

    this.grainCanvas = this.buildGrainCanvas();
    this.chalkSystem = new ChalkBurstSystem();
    this.dust = this.buildDustParticles(96);

    this.prevLocalTime = 0;
    this.prevShotId = null;
    this.prevWorld = null;
    this.worldFlashAlpha = 0;
    this.lastRenderTime = performance.now();
  }

  buildGrainCanvas() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(c.width, c.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  buildDustParticles(count) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: Math.random() * 1920,
        y: Math.random() * 1080,
        r: 1.2 + Math.random() * 3.1,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        depth: 0.35 + Math.random() * 0.9
      });
    }
    return arr;
  }

  triggerChalkBurst(x = 960, y = 620) {
    this.chalkSystem.spawn({ x, y, count: 110, spread: 2.8, power: 1.15 });
  }

  triggerWorldFlash() {
    this.worldFlashAlpha = 0.68;
  }

  resolveCharacterSlot(charInstance, shot, localTime, globalTime, activeDialogue, isMouthOpen) {
    let slot = charInstance.slot || 'idle';

    // Apply script expression cues
    if (Array.isArray(charInstance.expressionCues)) {
      for (const cue of charInstance.expressionCues) {
        const end = cue.at + (cue.duration ?? 2);
        if (localTime >= cue.at && localTime <= end) {
          slot = cue.slot;
        }
      }
    }

    // Automatic lip-sync override when this character is speaking
    if (activeDialogue && activeDialogue.characterId === charInstance.id) {
      if (slot !== 'doppelganger') {
        slot = isMouthOpen ? 'mouth_open' : 'mouth_closed';
      }
    } else if (charInstance.blink && slot === 'idle') {
      // Natural periodic auto-blink every ~3.9 seconds
      const cycle = (globalTime + charInstance.id.length * 1.1) % 3.9;
      if (cycle > 3.74) {
        slot = 'blink';
      }
    }

    return slot;
  }

  renderMirrorReflectionBuffer(shot, script, world, globalTime) {
    const mctx = this.mirrorSourceCanvas.getContext('2d');
    const mw = this.mirrorSourceCanvas.width;
    const mh = this.mirrorSourceCanvas.height;

    mctx.clearRect(0, 0, mw, mh);

    // Subtle reflected hallway silhouette
    const bgGrad = mctx.createLinearGradient(0, 0, 0, mh);
    if (world === 'mirror') {
      bgGrad.addColorStop(0, '#0a1927');
      bgGrad.addColorStop(0.6, '#143047');
      bgGrad.addColorStop(1, '#08131d');
    } else {
      bgGrad.addColorStop(0, '#161c22');
      bgGrad.addColorStop(0.6, '#273038');
      bgGrad.addColorStop(1, '#0f1418');
    }
    mctx.fillStyle = bgGrad;
    mctx.fillRect(0, 0, mw, mh);

    // Flipped ceiling perspective lines inside reflection
    mctx.strokeStyle = world === 'mirror' ? 'rgba(130, 224, 255, 0.16)' : 'rgba(210, 225, 235, 0.1)';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.moveTo(0, mh * 0.18);
    mctx.lineTo(mw, mh * 0.18);
    mctx.moveTo(0, mh * 0.78);
    mctx.lineTo(mw, mh * 0.78);
    mctx.stroke();

    // Draw mirrored character/doppelganger silhouette inside the glass
    const charInst = shot?.characters?.[0];
    if (charInst) {
      const charDef = script?.characters?.[charInst.id];
      const doppelSlot = world === 'mirror' ? 'doppelganger' : 'idle';
      const doppelPath = charDef?.slots?.[doppelSlot];
      const doppelImg = doppelPath ? this.assetManager.getImage(doppelPath) : null;

      mctx.save();
      mctx.translate(mw * 0.5, mh * 1.04);
      mctx.scale(-0.88, 0.88);
      if (doppelImg) {
        const aspect = doppelImg.naturalWidth / Math.max(1, doppelImg.naturalHeight);
        const dh = 760;
        const dw = dh * aspect;
        mctx.globalAlpha = world === 'mirror' ? 0.9 : 0.45;
        mctx.drawImage(doppelImg, -dw / 2, -dh, dw, dh);
      } else {
        mctx.globalAlpha = world === 'mirror' ? 0.88 : 0.4;
        drawPlaceholderCharacter(mctx, charDef, doppelSlot, world, globalTime, true);
      }
      mctx.restore();
    }
  }

  renderFrame({
    script,
    time,
    worldOverride = 'auto',
    inkCapsuleOverride = false,
    rippleStrength = 1.0,
    showSubtitles = true,
    isMouthOpen = false,
    dt = null
  }) {
    if (!script) return null;

    const now = performance.now();
    const delta = dt !== null ? dt : clamp((now - this.lastRenderTime) / 1000, 0, 0.05);
    this.lastRenderTime = now;

    const { shot, index, localTime } = findShotAtTime(script, time);
    if (!shot) return null;

    const world = worldOverride === 'auto' ? shot.world : worldOverride;
    const activeDialogue = findActiveDialogue(shot, localTime);

    // Detect shot change or world switch for subtle shutter flash
    if (this.prevShotId !== shot.id) {
      if (this.prevShotId !== null) {
        this.chalkSystem.clear();
        if (shot.fx?.worldFlash) {
          this.worldFlashAlpha = 0.65;
        }
      }
      this.prevShotId = shot.id;
      this.prevLocalTime = localTime;
    }
    if (this.prevWorld !== null && this.prevWorld !== world) {
      this.worldFlashAlpha = Math.max(this.worldFlashAlpha, 0.42);
    }
    this.prevWorld = world;

    // Sync & update chalk-dust particle bursts
    this.chalkSystem.syncCues(shot, localTime, this.prevLocalTime);
    this.chalkSystem.update(delta);
    this.prevLocalTime = localTime;

    // Decay world flash
    if (this.worldFlashAlpha > 0) {
      this.worldFlashAlpha = Math.max(0, this.worldFlashAlpha - delta * 2.8);
    }

    // Check script glitch moments
    let glitchIntensity = 0;
    for (const gt of shot.fx?.glitchAt || []) {
      const dist = Math.abs(localTime - gt);
      if (dist < 0.2) {
        glitchIntensity = Math.max(glitchIntensity, 1 - dist / 0.2);
      }
    }

    // Compute smooth interpolated camera
    const cam = sampleCamera(shot.camera, localTime, time);

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Base clear
    ctx.fillStyle = world === 'mirror' ? '#070e16' : '#0f0c0b';
    ctx.fillRect(0, 0, w, h);

    // Helper for applying 2.5D parallax camera transform
    const withParallax = (parallaxFactor, fn) => {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(cam.rotation * parallaxFactor);
      const z = 1 + (cam.zoom - 1) * (0.45 + 0.55 * parallaxFactor);
      ctx.scale(z, z);
      ctx.translate(
        -w / 2 - (cam.panX + cam.shakeX) * parallaxFactor,
        -h / 2 - (cam.panY + cam.shakeY) * parallaxFactor
      );
      fn();
      ctx.restore();
    };

    // LAYER 1: Background PNG (or labeled architectural silhouette) + Signage (flips in mirror world!)
    withParallax(0.55, () => {
      const bgImg = this.assetManager.getImage(shot.background?.src);
      if (bgImg) {
        // Cover fit inside 1920x1080
        const imgAspect = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight);
        const targetAspect = w / h;
        let dw = w;
        let dh = h;
        let dx = 0;
        let dy = 0;
        if (imgAspect > targetAspect) {
          dw = h * imgAspect;
          dx = (w - dw) / 2;
        } else {
          dh = w / imgAspect;
          dy = (h - dh) / 2;
        }
        ctx.drawImage(bgImg, dx - 60, dy - 34, dw + 120, dh + 68);
      } else {
        drawPlaceholderBackground(ctx, w, h, shot.background, world, time);
      }

      // Dynamic background signage plaques (text horizontally flips in mirror world)
      drawBackgroundSignage(ctx, shot.background?.signage, world);

      // LAYER 2: Framed portraits + moving eye overlay coordinates
      for (const portrait of shot.portraits) {
        if (!bgImg) {
          drawPlaceholderPortrait(ctx, portrait, world);
        }
        renderPortraitEyeOverlay(ctx, portrait, world, time);
      }

      // LAYER 3: Mirror zone with liquid-mercury ripple distortion
      if (shot.mirrorZone?.enabled) {
        this.renderMirrorReflectionBuffer(shot, script, world, time);
        renderMirrorMercuryZone({
          ctx,
          zone: shot.mirrorZone,
          sourceCanvas: this.mirrorSourceCanvas,
          world,
          time,
          rippleStrength
        });
      }
    });

    // LAYER 4: Mid-ground character sprite PNGs (idle/talk/blink/scared/doppelganger)
    withParallax(0.85, () => {
      for (const charInst of shot.characters) {
        const charDef = script.characters?.[charInst.id];
        const activeSlot = this.resolveCharacterSlot(
          charInst,
          shot,
          localTime,
          time,
          activeDialogue,
          isMouthOpen
        );

        // Fallback resolution chain: exact slot -> talk -> idle
        const slotPath =
          charDef?.slots?.[activeSlot] ||
          charDef?.slots?.idle ||
          null;
        const img = slotPath ? this.assetManager.getImage(slotPath) : null;

        const swayAmp = charInst.sway ?? 1.0;
        const breatheY = Math.sin(time * 2.2 + charInst.x * 0.01) * 4 * swayAmp;
        const breatheScale = 1 + Math.sin(time * 2.2) * 0.008 * swayAmp;

        ctx.save();
        ctx.translate(charInst.x, charInst.y);

        // Grounding ambient shadow ellipse
        ctx.fillStyle = world === 'mirror' ? 'rgba(2, 10, 18, 0.52)' : 'rgba(10, 6, 4, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, -4, 128 * (charInst.scale || 1), 24 * (charInst.scale || 1), 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(0, breatheY);
        ctx.scale(
          (charInst.flipX ? -1 : 1) * (charInst.scale || 1) * breatheScale,
          (charInst.scale || 1) * breatheScale
        );

        if (img) {
          const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
          const drawH = 740;
          const drawW = drawH * aspect;
          ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
        } else {
          drawPlaceholderCharacter(
            ctx,
            charInst.flipX ? { ...charDef, _flipLabel: true } : charDef,
            activeSlot,
            world,
            time,
            false
          );
        }

        ctx.restore();
      }
    });

    // LAYER 5: Ambient drifting dust particles
    const dustCfg = shot.dust || { count: 44, speed: 0.65, opacity: 0.4 };
    const dustCount = Math.min(this.dust.length, dustCfg.count ?? 44);
    ctx.save();
    for (let i = 0; i < dustCount; i++) {
      const d = this.dust[i];
      const speed = (dustCfg.speed ?? 0.65) * d.depth;
      const px = ((d.x + time * d.vx * speed + Math.sin(time * 0.7 + d.phase) * 28) % w + w) % w;
      const py = ((d.y + time * d.vy * speed) % h + h) % h;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 2.1 + d.phase);
      const a = (dustCfg.opacity ?? 0.4) * twinkle * 0.78;
      ctx.fillStyle =
        world === 'mirror'
          ? `rgba(176, 236, 255, ${a})`
          : `rgba(255, 226, 178, ${a})`;
      ctx.beginPath();
      ctx.arc(px, py, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // LAYER 6: Chalk-dust particle burst (script cues + manual trigger)
    withParallax(0.95, () => {
      this.chalkSystem.render(ctx, world);
    });

    // LAYER 7: Foreground props (higher parallax for true 2.5D depth)
    for (const prop of shot.props) {
      withParallax(prop.parallax || 1.2, () => {
        const propImg = this.assetManager.getImage(prop.src);
        if (propImg) {
          ctx.save();
          ctx.translate(prop.x, prop.y);
          ctx.scale(prop.scale || 1, prop.scale || 1);
          ctx.globalAlpha = prop.opacity ?? 0.94;
          ctx.drawImage(propImg, -propImg.naturalWidth / 2, -propImg.naturalHeight / 2);
          ctx.restore();
        } else {
          drawPlaceholderProp(ctx, prop, world);
        }
      });
    }

    // LAYER 8: World Dimension & Horror Post-FX Grade
    applyWorldGrade(ctx, w, h, world, time, {
      grainCanvas: this.grainCanvas,
      glitchIntensity,
      flashAlpha: this.worldFlashAlpha
    });

    // LAYER 9: Ink Capsule Blackout masking everything except the glowing cyan pass PNG
    const inkCfg = shot.fx?.inkCapsule;
    let inkAmount = 0;
    if (inkCapsuleOverride) {
      inkAmount = 1;
    } else if (inkCfg?.active) {
      const dur = shot.end - shot.start;
      const fi = inkCfg.fadeIn ?? 0.55;
      const fo = inkCfg.fadeOut ?? 0.5;
      const inFactor = clamp(localTime / Math.max(0.05, fi), 0, 1);
      const outFactor = clamp((dur - localTime) / Math.max(0.05, fo), 0, 1);
      inkAmount = Math.min(inFactor, outFactor);
    }

    if (inkAmount > 0.005) {
      const passImg = this.assetManager.getImage(script.defaults?.passAsset);
      renderInkCapsuleBlackout({
        ctx,
        maskCanvas: this.inkMaskCanvas,
        w,
        h,
        amount: inkAmount,
        passImage: passImg,
        passX: inkCfg?.passX ?? w * 0.5,
        passY: inkCfg?.passY ?? h * 0.48,
        passScale: inkCfg?.passScale ?? 1.05,
        time
      });
    }

    // LAYER 10: Cinema Subtitle Overlay (burned on canvas so MediaRecorder export includes it!)
    if (showSubtitles && activeDialogue) {
      this.renderSubtitles(ctx, w, h, activeDialogue, world);
    }

    return {
      shot,
      shotIndex: index,
      world,
      activeDialogue,
      inkAmount,
      camera: cam
    };
  }

  renderSubtitles(ctx, w, h, dialogue, world) {
    const isMirror = world === 'mirror';
    ctx.save();

    const maxWidth = w * 0.72;
    const baseY = h - 78;

    ctx.font = '600 38px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Word-wrap into 1–2 crisp lines
    const words = (dialogue.text || '').split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);

    const lineH = 50;
    const longest = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
    const boxW = longest + 76;
    const boxH = lines.length * lineH + 40;
    const boxY = baseY - boxH / 2;

    // Subtle dark broadcast bar
    ctx.beginPath();
    ctx.roundRect(w / 2 - boxW / 2, boxY - 12, boxW, boxH + 10, 10);
    ctx.fillStyle = 'rgba(6, 9, 14, 0.76)';
    ctx.fill();
    ctx.strokeStyle = isMirror ? 'rgba(105, 214, 250, 0.28)' : 'rgba(232, 179, 102, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Speaker tag
    if (dialogue.speaker) {
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillStyle = isMirror ? '#73d8ff' : '#f0b865';
      ctx.fillText(dialogue.speaker.toUpperCase(), w / 2, boxY + 12);
    }

    // Crisp subtitle lines with shadow
    ctx.font = '600 36px "Inter", system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f6f5f0';
    lines.forEach((line, idx) => {
      const ly = boxY + 46 + idx * lineH;
      ctx.fillText(line, w / 2, ly);
    });

    ctx.restore();
  }
}
