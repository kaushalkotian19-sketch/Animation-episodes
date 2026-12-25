/**
 * Dimension & Horror FX Layer:
 * - World color grade ("real" tungsten vs "mirror" cold moonlight blue monochrome)
 * - Liquid-mercury ripple distortion on the mirror zone (canvas slice warp + specular chrome)
 * - Chalk-dust particle burst simulator
 * - Moving eye overlay coordinates for framed portraits
 * - Ink Capsule blackout masking everything except the glowing cyan pass PNG
 */

import { hashNoise, clamp } from './easing.js';
import { drawPlaceholderCyanPass } from './placeholders.js';

export class ChalkBurstSystem {
  constructor() {
    this.particles = [];
    this.triggeredKeys = new Set();
  }

  resetTriggers() {
    this.triggeredKeys.clear();
  }

  clear() {
    this.particles = [];
    this.triggeredKeys.clear();
  }

  /**
   * Spawn an explosive chalk-dust puff at (x, y).
   */
  spawn({ x = 960, y = 540, count = 88, spread = 2.5, power = 1.0 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const speed = (120 + Math.random() * 440) * power * (spread / 2.2);
      const isCloud = Math.random() < 0.28;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (60 + Math.random() * 140) * power,
        size: isCloud ? 18 + Math.random() * 34 : 2.5 + Math.random() * 6.5,
        life: 0,
        maxLife: isCloud ? 1.5 + Math.random() * 1.4 : 0.9 + Math.random() * 1.35,
        isCloud,
        swirl: (Math.random() - 0.5) * 1.8,
        alpha: isCloud ? 0.16 + Math.random() * 0.16 : 0.6 + Math.random() * 0.35
      });
    }
  }

  /**
   * Check shot script chalk burst cues and spawn on threshold crossing.
   */
  syncCues(shot, localTime, prevLocalTime) {
    if (!shot?.fx?.chalkBursts) return;
    shot.fx.chalkBursts.forEach((burst, idx) => {
      const key = `${shot.id}_${idx}`;
      if (localTime < prevLocalTime - 0.2) {
        this.triggeredKeys.delete(key);
      }
      if (
        !this.triggeredKeys.has(key) &&
        localTime >= burst.at &&
        localTime <= burst.at + 0.35
      ) {
        this.triggeredKeys.add(key);
        this.spawn(burst);
      }
    });
  }

  update(dt) {
    const step = clamp(dt, 0, 0.05);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += step;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const drag = p.isCloud ? 0.92 : 0.955;
      p.vx *= Math.pow(drag, step * 60);
      p.vy *= Math.pow(drag, step * 60);
      p.vy += (p.isCloud ? -18 : 110) * step;
      p.vx += Math.sin(p.life * 4.5 + p.swirl * 3) * 38 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      if (p.isCloud) {
        p.size += 16 * step;
      }
    }
  }

  render(ctx, world) {
    if (this.particles.length === 0) return;
    ctx.save();
    const isMirror = world === 'mirror';

    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const fade = Math.pow(1 - t, 1.35);
      const a = p.alpha * fade;

      if (p.isCloud) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        if (isMirror) {
          g.addColorStop(0, `rgba(195, 232, 248, ${a})`);
          g.addColorStop(1, 'rgba(130, 200, 230, 0)');
        } else {
          g.addColorStop(0, `rgba(244, 240, 232, ${a})`);
          g.addColorStop(1, 'rgba(220, 212, 198, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isMirror
          ? `rgba(216, 244, 255, ${a})`
          : `rgba(250, 246, 238, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/**
 * Renders the liquid-mercury ripple distortion zone in world space.
 * Uses an offscreen buffer sliced with dual-frequency sine wave displacement
 * so the distortion captures 100% faithfully in MediaRecorder video exports!
 */
export function renderMirrorMercuryZone({
  ctx,
  zone,
  sourceCanvas,
  world,
  time,
  rippleStrength = 1.0
}) {
  if (!zone?.enabled) return;
  const { x, y, width, height, radius = 12 } = zone;
  const intensity = clamp((zone.intensity ?? 0.4) * rippleStrength, 0, 1.5);
  const isMirror = world === 'mirror';

  ctx.save();

  // Outer antique/steel frame around the mirror zone
  ctx.beginPath();
  ctx.roundRect(x - 12, y - 12, width + 24, height + 24, radius + 4);
  ctx.fillStyle = isMirror ? '#162738' : '#2a221d';
  ctx.fill();
  ctx.strokeStyle = isMirror ? 'rgba(130, 224, 255, 0.55)' : 'rgba(205, 172, 128, 0.48)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Clip strictly inside the glass mirror rect
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.clip();

  // Base liquid-mercury gradient fill
  const mercGrad = ctx.createLinearGradient(x, y, x + width, y + height);
  if (isMirror) {
    mercGrad.addColorStop(0, '#0a1c2b');
    mercGrad.addColorStop(0.35, '#2b5570');
    mercGrad.addColorStop(0.55, '#6cb2d1');
    mercGrad.addColorStop(0.75, '#19354a');
    mercGrad.addColorStop(1, '#08131d');
  } else {
    mercGrad.addColorStop(0, '#182026');
    mercGrad.addColorStop(0.45, '#465661');
    mercGrad.addColorStop(0.7, '#222b33');
    mercGrad.addColorStop(1, '#11161b');
  }
  ctx.fillStyle = mercGrad;
  ctx.fillRect(x, y, width, height);

  // Horizontal slice displacement of reflected scene / doppelganger content
  if (sourceCanvas) {
    const stripH = 6;
    const amp = 2 + intensity * 26;
    for (let sy = 0; sy < height; sy += stripH) {
      const normY = sy / height;
      const waveA = Math.sin(normY * 18 + time * (3.2 + intensity * 2.5));
      const waveB = Math.cos(normY * 41 - time * 5.1) * 0.45;
      const dx = (waveA + waveB) * amp;
      ctx.save();
      ctx.globalAlpha = isMirror ? 0.92 : 0.78;
      ctx.drawImage(
        sourceCanvas,
        0,
        (sy / height) * sourceCanvas.height,
        sourceCanvas.width,
        (stripH / height) * sourceCanvas.height,
        x + dx,
        y + sy,
        width,
        stripH + 1
      );
      ctx.restore();
    }
  }

  // Concentric liquid-mercury expanding ripples
  const cx = x + width * 0.5;
  const cy = y + height * 0.48;
  const rippleCount = Math.max(2, Math.round(2 + intensity * 4));
  for (let i = 0; i < rippleCount; i++) {
    const phase = (time * (0.38 + intensity * 0.25) + i / rippleCount) % 1;
    const rx = (0.1 + phase * 0.85) * width * 0.72;
    const ry = rx * 1.18;
    const alpha = (1 - phase) * (0.12 + intensity * 0.34);

    ctx.strokeStyle = isMirror
      ? `rgba(176, 240, 255, ${alpha})`
      : `rgba(218, 230, 238, ${alpha * 0.8})`;
    ctx.lineWidth = (1.5 + (1 - phase) * 3.2) * Math.max(0.6, intensity);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Diagonal molten chrome specular bands
  const bandX = ((time * 95) % (width + 260)) - 130;
  const sheen = ctx.createLinearGradient(x + bandX - 90, y, x + bandX + 90, y + height * 0.35);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, isMirror ? `rgba(200, 248, 255, ${0.18 + intensity * 0.14})` : `rgba(255, 255, 255, ${0.12 + intensity * 0.08})`);
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, width, height);

  // Subtle mirror glass inner vignette
  const innerVig = ctx.createRadialGradient(cx, cy, width * 0.2, cx, cy, height * 0.7);
  innerVig.addColorStop(0, 'rgba(0,0,0,0)');
  innerVig.addColorStop(1, isMirror ? 'rgba(2, 10, 20, 0.55)' : 'rgba(6, 8, 12, 0.45)');
  ctx.fillStyle = innerVig;
  ctx.fillRect(x, y, width, height);

  // Subtle label tag inside bottom of mirror
  if (zone.label) {
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillStyle = isMirror ? 'rgba(176, 238, 255, 0.55)' : 'rgba(232, 238, 242, 0.42)';
    ctx.textAlign = 'center';
    ctx.fillText(`MERCURY · ${zone.label}`, cx, y + height - 18);
  }

  ctx.restore();
}

/**
 * Draws the moving eye overlay precisely aligned to framed portrait coordinates.
 */
export function renderPortraitEyeOverlay(ctx, portrait, world, time) {
  const {
    x,
    y,
    eyeOffsetY = -16,
    eyeSpacing = 30,
    eyeWidth = 20,
    eyeHeight = 10,
    lookMode = 'track',
    blinkRate = 4.2,
    irisColor = '#7f92a3'
  } = portrait;

  const isMirror = world === 'mirror';

  // Compute gaze vector in [-1, 1]
  let gx = 0;
  let gy = 0;
  let pupilScale = 1.0;

  if (lookMode === 'snap_to_camera') {
    gx = Math.sin(time * 28) * 0.04;
    gy = Math.cos(time * 34) * 0.04;
    pupilScale = isMirror ? 0.55 : 0.78;
  } else if (lookMode === 'dart') {
    const step = Math.floor(time * 1.4);
    gx = hashNoise(step * 7.3) * 0.85;
    gy = hashNoise(step * 13.7 + 4) * 0.45;
    pupilScale = 0.72;
  } else {
    // Slow uncanny figure-eight tracking across room
    gx = Math.sin(time * 0.85) * 0.72;
    gy = Math.sin(time * 1.7) * 0.25;
  }

  // Smooth periodic blink
  const blinkPhase = time % Math.max(2, blinkRate);
  const openness = blinkPhase > blinkRate - 0.16 ? Math.abs(blinkPhase - (blinkRate - 0.08)) / 0.08 : 1;

  const eyeYs = y + eyeOffsetY;
  const eyes = [x - eyeSpacing * 0.5, x + eyeSpacing * 0.5];

  ctx.save();
  for (const ex of eyes) {
    ctx.save();
    ctx.translate(ex, eyeYs);

    const h = Math.max(1.5, eyeHeight * openness);

    // Clip almond sclera shape
    ctx.beginPath();
    ctx.moveTo(-eyeWidth * 0.5, 0);
    ctx.quadraticCurveTo(0, -h, eyeWidth * 0.5, 0);
    ctx.quadraticCurveTo(0, h, -eyeWidth * 0.5, 0);
    ctx.closePath();
    ctx.fillStyle = isMirror ? '#cde6f2' : '#e6dfd3';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Iris + pupil
    const ix = gx * (eyeWidth * 0.26);
    const iy = gy * (eyeHeight * 0.28);
    const ir = eyeHeight * 0.52;

    if (isMirror || lookMode === 'snap_to_camera') {
      ctx.shadowColor = irisColor;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = isMirror ? '#63d2ff' : irisColor;
    ctx.beginPath();
    ctx.arc(ix, iy, ir, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#090d12';
    ctx.beginPath();
    ctx.arc(ix, iy, ir * 0.5 * pupilScale, 0, Math.PI * 2);
    ctx.fill();

    // Wet specular catchlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(ix - ir * 0.28, iy - ir * 0.28, Math.max(1.2, ir * 0.22), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Dark eyelid outline
    ctx.strokeStyle = isMirror ? '#09131d' : '#1b1414';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-eyeWidth * 0.5, 0);
    ctx.quadraticCurveTo(0, -h, eyeWidth * 0.5, 0);
    ctx.stroke();

    ctx.restore();
  }
  ctx.restore();
}

/**
 * Applies Real / Mirror world color grade, vignette, glitch slice, and subtle grain.
 */
export function applyWorldGrade(ctx, w, h, world, time, options = {}) {
  const { grainCanvas = null, glitchIntensity = 0, flashAlpha = 0 } = options;

  ctx.save();
  if (world === 'mirror') {
    // High-contrast cold moonlight blue monochrome grade (keeps shadows deep & crisp!)
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = 'hsl(205, 8%, 48%)';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'multiply';
    const coolShade = ctx.createRadialGradient(w * 0.5, h * 0.4, w * 0.16, w * 0.5, h * 0.5, w * 0.72);
    coolShade.addColorStop(0, 'rgba(138, 206, 245, 0.96)');
    coolShade.addColorStop(0.55, 'rgba(54, 108, 152, 0.94)');
    coolShade.addColorStop(1, 'rgba(8, 20, 36, 0.98)');
    ctx.fillStyle = coolShade;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(42, 132, 200, 0.32)';
    ctx.fillRect(0, 0, w, h);

    // Subtle moonlight rim bloom
    ctx.globalCompositeOperation = 'screen';
    const moonBloom = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    moonBloom.addColorStop(0, 'rgba(86, 198, 250, 0.1)');
    moonBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = moonBloom;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'source-over';

    // Crisp dark edge vignette + subtle scanlines in Mirror dimension
    const edgeVig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.22, w * 0.5, h * 0.5, w * 0.72);
    edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
    edgeVig.addColorStop(1, 'rgba(2, 8, 16, 0.62)');
    ctx.fillStyle = edgeVig;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(8, 22, 36, 0.12)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1.5);
    }
  } else {
    // Warm tungsten Real world cinematic vignette
    const warmVig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.24, w * 0.5, h * 0.5, w * 0.72);
    warmVig.addColorStop(0, 'rgba(255, 210, 140, 0.04)');
    warmVig.addColorStop(0.65, 'rgba(18, 12, 8, 0.14)');
    warmVig.addColorStop(1, 'rgba(8, 5, 4, 0.62)');
    ctx.fillStyle = warmVig;
    ctx.fillRect(0, 0, w, h);
  }

  // Subtle film grain texture
  if (grainCanvas) {
    ctx.globalAlpha = world === 'mirror' ? 0.075 : 0.045;
    const gx = Math.floor(hashNoise(Math.floor(time * 24)) * 64);
    const gy = Math.floor(hashNoise(Math.floor(time * 24) + 17) * 64);
    ctx.drawImage(grainCanvas, gx - 64, gy - 64, w + 128, h + 128);
    ctx.globalAlpha = 1;
  }

  // Brief chromatic/horror glitch tear
  if (glitchIntensity > 0.01) {
    ctx.globalCompositeOperation = 'screen';
    const bands = Math.ceil(4 + glitchIntensity * 8);
    for (let i = 0; i < bands; i++) {
      const y = (hashNoise(i * 19.3 + Math.floor(time * 30)) * 0.5 + 0.5) * h;
      const bh = 6 + (hashNoise(i * 7.1 + time * 12) * 0.5 + 0.5) * 34;
      ctx.fillStyle = i % 2 === 0
        ? `rgba(74, 226, 255, ${0.22 * glitchIntensity})`
        : `rgba(255, 86, 86, ${0.18 * glitchIntensity})`;
      ctx.fillRect(0, y, w, bh);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Cut/world-switch shutter flash
  if (flashAlpha > 0.01) {
    ctx.fillStyle = world === 'mirror'
      ? `rgba(182, 238, 255, ${flashAlpha})`
      : `rgba(255, 240, 214, ${flashAlpha})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

/**
 * Ink Capsule Blackout: masks the ENTIRE frame in organic pitch-black ink
 * except for a glowing cyan pass PNG floating in the cutout.
 */
export function renderInkCapsuleBlackout({
  ctx,
  maskCanvas,
  w,
  h,
  amount,
  passImage,
  passX = w * 0.5,
  passY = h * 0.48,
  passScale = 1.0,
  time = 0
}) {
  if (amount <= 0.005 || !maskCanvas) return;

  const mctx = maskCanvas.getContext('2d');
  mctx.clearRect(0, 0, w, h);

  // Fill pure pitch-black ink layer
  mctx.globalCompositeOperation = 'source-over';
  mctx.fillStyle = `rgba(1, 3, 6, ${clamp(amount * 0.99, 0, 1)})`;
  mctx.fillRect(0, 0, w, h);

  // Organic swirling ink cutout hole around the glowing cyan pass
  const pulse = 1 + Math.sin(time * 2.5) * 0.04;
  const baseRadius = (230 + (1 - amount) * 520) * passScale * pulse;

  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  const lobes = 48;
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const wobble =
      Math.sin(a * 5 + time * 2.2) * 16 +
      Math.cos(a * 9 - time * 1.6) * 10 +
      Math.sin(a * 3 + time * 0.9) * 12;
    const rx = baseRadius * 0.96 + wobble;
    const ry = baseRadius * 1.18 + wobble;
    const px = passX + Math.cos(a) * rx;
    const py = passY + Math.sin(a) * ry;
    if (i === 0) mctx.moveTo(px, py);
    else mctx.lineTo(px, py);
  }
  mctx.closePath();
  mctx.fillStyle = 'rgba(0,0,0,1)';
  mctx.filter = 'blur(26px)';
  mctx.fill();
  mctx.filter = 'none';

  // Draw the mask onto main frame
  ctx.save();
  ctx.drawImage(maskCanvas, 0, 0, w, h);

  // Now render the glowing cyan pass PNG directly inside the ink capsule opening!
  ctx.globalAlpha = clamp(amount * 1.15, 0, 1);
  if (passImage) {
    const aspect = passImage.naturalWidth / Math.max(1, passImage.naturalHeight);
    const drawH = 380 * passScale;
    const drawW = drawH * aspect;

    // Luminous cyan bloom behind real uploaded PNG
    const glow = ctx.createRadialGradient(passX, passY, 16, passX, passY, drawH * 0.95);
    glow.addColorStop(0, `rgba(88, 238, 255, ${0.42 * (0.88 + Math.sin(time * 2.6) * 0.12)})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(passX, passY, drawH * 0.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(passX, passY);
    ctx.rotate(Math.sin(time * 1.1) * 0.03);
    ctx.shadowColor = '#3de8ff';
    ctx.shadowBlur = 32;
    ctx.drawImage(passImage, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    drawPlaceholderCyanPass(ctx, passX, passY, passScale, time);
  }

  // Orbiting cyan spark motes around the pass
  for (let i = 0; i < 14; i++) {
    const angle = time * (0.6 + (i % 4) * 0.18) + (i * Math.PI * 2) / 14;
    const dist = (155 + Math.sin(time * 1.7 + i) * 32) * passScale;
    const sx = passX + Math.cos(angle) * dist * 0.85;
    const sy = passY + Math.sin(angle) * dist * 1.08;
    const sa = 0.4 + 0.5 * Math.sin(time * 4 + i * 2);
    ctx.fillStyle = `rgba(142, 248, 255, ${sa * amount})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
