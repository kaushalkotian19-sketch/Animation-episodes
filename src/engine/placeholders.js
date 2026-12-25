/**
 * Clean, cinematic labeled silhouette placeholders rendered whenever painted PNGs
 * are not yet uploaded to public/episodes/ep01/. Zero broken images.
 */

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawSlotLabel(ctx, text, x, y, world, align = 'left') {
  ctx.save();
  ctx.font = '600 18px "JetBrains Mono", monospace';
  const metrics = ctx.measureText(text);
  const padX = 10;
  const w = metrics.width + padX * 2;
  const h = 30;
  const drawX = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const drawY = y - h / 2;

  roundRectPath(ctx, drawX, drawY, w, h, 5);
  ctx.fillStyle = world === 'mirror' ? 'rgba(8, 18, 28, 0.72)' : 'rgba(18, 14, 12, 0.68)';
  ctx.fill();
  ctx.strokeStyle = world === 'mirror' ? 'rgba(105, 210, 245, 0.35)' : 'rgba(232, 179, 102, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = world === 'mirror' ? 'rgba(182, 232, 250, 0.88)' : 'rgba(244, 224, 192, 0.86)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, drawX + padX, y + 1);
  ctx.restore();
}

export function drawPlaceholderBackground(ctx, w, h, bgConfig, world, time) {
  const isMirror = world === 'mirror';
  const scene = bgConfig?.scene || 'corridor';

  // Base ambient room gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (isMirror) {
    baseGrad.addColorStop(0, '#09131d');
    baseGrad.addColorStop(0.55, '#102233');
    baseGrad.addColorStop(1, '#081018');
  } else {
    baseGrad.addColorStop(0, '#17141a');
    baseGrad.addColorStop(0.52, '#2b2220');
    baseGrad.addColorStop(1, '#141112');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon architectural guide
  const vpX = scene === 'gallery' ? w * 0.5 : scene === 'alcove' ? w * 0.52 : w * 0.54;
  const vpY = h * 0.48;
  const floorY = h * 0.78;

  // Ceiling slab
  ctx.fillStyle = isMirror ? '#0c1824' : '#1b1616';
  ctx.fillRect(0, 0, w, h * 0.16);

  // Perspective floor plane
  const floorGrad = ctx.createLinearGradient(0, floorY - 120, 0, h);
  if (isMirror) {
    floorGrad.addColorStop(0, '#0f2030');
    floorGrad.addColorStop(1, '#060c13');
  } else {
    floorGrad.addColorStop(0, '#2a201b');
    floorGrad.addColorStop(1, '#100c0b');
  }
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY - 40, w, h - floorY + 40);

  // Wainscot paneling along the back wall
  ctx.fillStyle = isMirror ? 'rgba(18, 38, 56, 0.75)' : 'rgba(54, 38, 30, 0.65)';
  ctx.fillRect(0, h * 0.58, w, h * 0.2);
  ctx.strokeStyle = isMirror ? 'rgba(125, 190, 224, 0.16)' : 'rgba(220, 178, 128, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.58);
  ctx.lineTo(w, h * 0.58);
  ctx.moveTo(0, floorY);
  ctx.lineTo(w, floorY);
  ctx.stroke();

  // Floorboard perspective lines
  ctx.save();
  ctx.strokeStyle = isMirror ? 'rgba(110, 180, 220, 0.12)' : 'rgba(218, 168, 118, 0.12)';
  ctx.lineWidth = 1.5;
  for (let i = -8; i <= 8; i++) {
    const endX = vpX + i * 260;
    ctx.beginPath();
    ctx.moveTo(vpX + i * 32, floorY - 40);
    ctx.lineTo(endX, h + 40);
    ctx.stroke();
  }
  ctx.restore();

  // Scene-specific architectural silhouettes
  if (scene === 'corridor') {
    // Receding hallway doorframes on left/right
    const leftDoors = [
      { x: 140, w: 150, y: 240, h: 520 },
      { x: 560, w: 105, y: 315, h: 425 }
    ];
    for (const d of leftDoors) {
      ctx.fillStyle = isMirror ? '#091420' : '#181211';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = isMirror ? 'rgba(120, 200, 235, 0.22)' : 'rgba(215, 170, 115, 0.2)';
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x, d.y, d.w, d.h);
      // Small frosted pane
      ctx.fillStyle = isMirror ? 'rgba(122, 204, 240, 0.09)' : 'rgba(244, 186, 108, 0.1)';
      ctx.fillRect(d.x + 18, d.y + 24, d.w - 36, d.h * 0.36);
    }

    // Far end double doors & vanishing glow
    const endGlow = ctx.createRadialGradient(vpX, vpY, 20, vpX, vpY, 340);
    if (isMirror) {
      endGlow.addColorStop(0, 'rgba(120, 215, 255, 0.24)');
      endGlow.addColorStop(1, 'rgba(10, 20, 32, 0)');
    } else {
      endGlow.addColorStop(0, 'rgba(242, 168, 88, 0.22)');
      endGlow.addColorStop(1, 'rgba(24, 18, 16, 0)');
    }
    ctx.fillStyle = endGlow;
    ctx.fillRect(vpX - 380, vpY - 260, 760, 560);

    // Tall corridor windows casting volumetric light shafts on floor
    for (let i = 0; i < 3; i++) {
      const wx = 1540 + i * 118;
      const wy = 190 + i * 24;
      const ww = 72;
      const wh = 340 - i * 28;
      ctx.fillStyle = isMirror ? 'rgba(160, 224, 255, 0.18)' : 'rgba(255, 200, 128, 0.16)';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = isMirror ? 'rgba(160, 224, 255, 0.25)' : 'rgba(255, 200, 128, 0.22)';
      ctx.strokeRect(wx, wy, ww, wh);

      // Diagonal light shaft
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.lineTo(wx - 280, h);
      ctx.lineTo(wx - 430, h);
      ctx.closePath();
      const shaftGrad = ctx.createLinearGradient(wx, wy + wh, wx - 320, h);
      if (isMirror) {
        shaftGrad.addColorStop(0, 'rgba(130, 212, 255, 0.14)');
        shaftGrad.addColorStop(1, 'rgba(130, 212, 255, 0)');
      } else {
        shaftGrad.addColorStop(0, 'rgba(244, 184, 102, 0.14)');
        shaftGrad.addColorStop(1, 'rgba(244, 184, 102, 0)');
      }
      ctx.fillStyle = shaftGrad;
      ctx.fill();
      ctx.restore();
    }
  } else if (scene === 'alcove') {
    // Deep recessed mirror alcove pilasters
    const pilasters = [190, 690, 1410, 1730];
    for (const px of pilasters) {
      ctx.fillStyle = isMirror ? '#0b1826' : '#1b1413';
      ctx.fillRect(px - 28, h * 0.12, 56, h * 0.72);
      ctx.strokeStyle = isMirror ? 'rgba(130, 206, 240, 0.18)' : 'rgba(224, 178, 120, 0.15)';
      ctx.strokeRect(px - 28, h * 0.12, 56, h * 0.72);
    }

    // Soft overhead beam spotlighting mirror wall
    const spot = ctx.createRadialGradient(1085, 360, 40, 1085, 480, 560);
    if (isMirror) {
      spot.addColorStop(0, 'rgba(118, 216, 255, 0.22)');
      spot.addColorStop(1, 'rgba(8, 16, 26, 0)');
    } else {
      spot.addColorStop(0, 'rgba(240, 186, 114, 0.2)');
      spot.addColorStop(1, 'rgba(20, 14, 12, 0)');
    }
    ctx.fillStyle = spot;
    ctx.fillRect(420, 0, 1280, 1080);

    // Tall chalk locker bank silhouette on right
    ctx.fillStyle = isMirror ? '#0e1d2b' : '#211917';
    ctx.fillRect(1480, 390, 320, 440);
    ctx.strokeStyle = isMirror ? 'rgba(125, 198, 232, 0.18)' : 'rgba(222, 178, 126, 0.14)';
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(1480 + i * 80, 390, 80, 440);
    }
  } else {
    // Gallery wall with vertical framing & dramatic moonlight skylight
    for (let i = 0; i < 6; i++) {
      const x = 140 + i * 310;
      ctx.fillStyle = isMirror ? 'rgba(18, 36, 52, 0.45)' : 'rgba(46, 36, 32, 0.45)';
      ctx.fillRect(x, 120, 220, 620);
    }
    // Cold skylight beam across portrait zone
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(460, 0);
    ctx.lineTo(840, 0);
    ctx.lineTo(980, h);
    ctx.lineTo(310, h);
    ctx.closePath();
    const beam = ctx.createLinearGradient(620, 0, 620, h);
    beam.addColorStop(0, isMirror ? 'rgba(125, 220, 255, 0.18)' : 'rgba(244, 190, 118, 0.16)');
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.fill();
    ctx.restore();
  }

  // Flickering ceiling fluorescent fixtures
  const flicker = 0.78 + Math.sin(time * 21.0) * 0.06 + (Math.sin(time * 7.3) > 0.94 ? -0.35 : 0);
  const fixtures = [w * 0.28, w * 0.52, w * 0.76];
  for (let i = 0; i < fixtures.length; i++) {
    const fx = fixtures[i];
    const fy = h * 0.08;
    const alpha = (i === 1 ? flicker : 0.72) * (isMirror ? 0.65 : 0.58);
    ctx.fillStyle = isMirror ? `rgba(182, 232, 255, ${alpha})` : `rgba(255, 226, 178, ${alpha})`;
    roundRectPath(ctx, fx - 72, fy, 144, 12, 6);
    ctx.fill();
    const glow = ctx.createRadialGradient(fx, fy + 6, 8, fx, fy + 40, 210);
    glow.addColorStop(0, isMirror ? `rgba(130, 212, 255, ${alpha * 0.35})` : `rgba(245, 198, 128, ${alpha * 0.3})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 220, 0, 440, 260);
  }

  // Subtle architectural grid corners + filename placeholder label
  ctx.save();
  ctx.strokeStyle = isMirror ? 'rgba(110, 210, 245, 0.12)' : 'rgba(232, 179, 102, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 8]);
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.restore();

  drawSlotLabel(ctx, `BG · ${bgConfig?.label || 'scene.png'} [SILHOUETTE]`, 62, h - 56, world, 'left');
}

/**
 * Draws signage plaques embedded in the background. When world === "mirror",
 * text is cleanly horizontally flipped to sell the Mirror dimension!
 */
export function drawBackgroundSignage(ctx, signageList, world) {
  if (!Array.isArray(signageList) || signageList.length === 0) return;
  const isMirror = world === 'mirror';

  for (const sign of signageList) {
    ctx.save();
    ctx.translate(sign.x, sign.y);

    // Plaque frame
    const sw = sign.width || 280;
    const sh = sign.height || 76;
    roundRectPath(ctx, -sw / 2, -sh / 2, sw, sh, 6);
    ctx.fillStyle = isMirror ? '#101d29' : sign.bg || '#1e222a';
    ctx.fill();
    ctx.strokeStyle = isMirror ? '#6fb2d6' : sign.border || '#8d7b63';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner bevel
    roundRectPath(ctx, -sw / 2 + 5, -sh / 2 + 5, sw - 10, sh - 10, 3);
    ctx.strokeStyle = isMirror ? 'rgba(130, 215, 255, 0.25)' : 'rgba(255, 232, 194, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Flip ONLY text in mirror world
    if (isMirror) {
      ctx.scale(-1, 1);
    }

    ctx.fillStyle = isMirror ? '#d6effc' : sign.color || '#efe2cb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText(sign.text || '', 0, sign.subtext ? -9 : 0);

    if (sign.subtext) {
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillStyle = isMirror ? 'rgba(150, 216, 248, 0.72)' : 'rgba(232, 212, 180, 0.72)';
      ctx.fillText(sign.subtext, 0, 17);
    }

    ctx.restore();
  }
}

/**
 * Draws the framed portrait silhouette backing before the moving eye overlay is painted.
 */
export function drawPlaceholderPortrait(ctx, portrait, world) {
  const isMirror = world === 'mirror';
  const { x, y, width, height, label } = portrait;

  ctx.save();
  ctx.translate(x, y);

  // Drop shadow on wall
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(-width / 2 + 10, -height / 2 + 14, width, height);

  // Ornate frame outer
  roundRectPath(ctx, -width / 2 - 12, -height / 2 - 12, width + 24, height + 24, 5);
  ctx.fillStyle = isMirror ? '#1d2d3d' : '#3a2c22';
  ctx.fill();
  ctx.strokeStyle = isMirror ? '#6fa8c9' : '#9c7d55';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner dark canvas
  ctx.fillStyle = isMirror ? '#09141f' : '#191414';
  ctx.fillRect(-width / 2, -height / 2, width, height);

  // Head & shoulders oil-painting silhouette
  ctx.fillStyle = isMirror ? '#172d40' : '#2f2523';
  ctx.beginPath();
  ctx.ellipse(0, height * 0.42, width * 0.44, height * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -height * 0.08, width * 0.25, height * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rim around hairline
  ctx.strokeStyle = isMirror ? 'rgba(130, 215, 255, 0.22)' : 'rgba(235, 192, 130, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -height * 0.12, width * 0.25, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  // Tiny plate underneath
  ctx.fillStyle = isMirror ? 'rgba(140, 210, 245, 0.6)' : 'rgba(224, 188, 128, 0.65)';
  ctx.fillRect(-width * 0.22, height / 2 + 16, width * 0.44, 10);

  if (label) {
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillStyle = isMirror ? 'rgba(170, 224, 248, 0.7)' : 'rgba(238, 215, 178, 0.65)';
    ctx.textAlign = 'center';
    ctx.fillText(label.toUpperCase(), 0, height / 2 + 40);
  }

  ctx.restore();
}

/**
 * Draws an expressive anime silhouette character anchored at bottom center (0, 0).
 * Clearly shows every expression slot: idle, mouth_closed, mouth_open, blink, scared, doppelganger.
 */
export function drawPlaceholderCharacter(ctx, charDef, slot, world, time, isGhost = false) {
  const isDoppel = slot === 'doppelganger' || isGhost;
  const isScared = slot === 'scared';
  const isBlink = slot === 'blink';
  const isMouthOpen = slot === 'mouth_open';
  const isMirror = world === 'mirror';

  ctx.save();

  const bodyFill = isDoppel
    ? 'rgba(14, 28, 42, 0.92)'
    : isMirror
    ? '#10202e'
    : '#1b171b';
  const rimColor = isDoppel
    ? 'rgba(92, 224, 255, 0.85)'
    : isMirror
    ? 'rgba(145, 220, 255, 0.62)'
    : 'rgba(244, 192, 114, 0.62)';
  const skinFill = isDoppel
    ? '#7a98a8'
    : isMirror
    ? '#9eb4c4'
    : '#d8c3b2';

  const shoulderLift = isScared ? -14 : 0;
  const tremble = isScared ? Math.sin(time * 42) * 2.2 : 0;
  ctx.translate(tremble, 0);

  // Subtle doppelganger chromatic echo outline
  if (isDoppel) {
    ctx.save();
    ctx.translate(Math.sin(time * 9) * 5 - 4, 0);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#4ad8ff';
    ctx.beginPath();
    ctx.ellipse(0, -565, 68, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-132, 0);
    ctx.lineTo(-110, -415);
    ctx.quadraticCurveTo(0, -468, 110, -415);
    ctx.lineTo(132, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Trousers / legs silhouette
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(-88, -220);
  ctx.lineTo(-96, 0);
  ctx.lineTo(-22, 0);
  ctx.lineTo(-8, -195);
  ctx.lineTo(8, -195);
  ctx.lineTo(22, 0);
  ctx.lineTo(96, 0);
  ctx.lineTo(88, -220);
  ctx.closePath();
  ctx.fill();

  // Blazer torso
  ctx.beginPath();
  ctx.moveTo(-118, -210);
  ctx.lineTo(-124, -408 + shoulderLift);
  ctx.quadraticCurveTo(-84, -455 + shoulderLift, -36, -466 + shoulderLift);
  ctx.lineTo(36, -466 + shoulderLift);
  ctx.quadraticCurveTo(84, -455 + shoulderLift, 124, -408 + shoulderLift);
  ctx.lineTo(118, -210);
  ctx.closePath();
  ctx.fillStyle = bodyFill;
  ctx.fill();

  // Blazer rim lighting
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-122, -404 + shoulderLift);
  ctx.quadraticCurveTo(-84, -452 + shoulderLift, -36, -464 + shoulderLift);
  ctx.moveTo(122, -404 + shoulderLift);
  ctx.quadraticCurveTo(84, -452 + shoulderLift, 36, -464 + shoulderLift);
  ctx.stroke();

  // Shirt V & tie
  ctx.fillStyle = isDoppel ? '#2d4b5e' : isMirror ? '#bad2e0' : '#ece3d5';
  ctx.beginPath();
  ctx.moveTo(-30, -466 + shoulderLift);
  ctx.lineTo(0, -370 + shoulderLift);
  ctx.lineTo(30, -466 + shoulderLift);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isDoppel ? '#54e2ff' : isMirror ? '#265c78' : '#9c3a32';
  ctx.beginPath();
  ctx.moveTo(-6, -448 + shoulderLift);
  ctx.lineTo(6, -448 + shoulderLift);
  ctx.lineTo(11, -362 + shoulderLift);
  ctx.lineTo(0, -342 + shoulderLift);
  ctx.lineTo(-11, -362 + shoulderLift);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = skinFill;
  ctx.fillRect(-19, -502 + shoulderLift, 38, 44);

  // Head silhouette (anime chin taper)
  const headY = -568 + shoulderLift * 0.6;
  ctx.beginPath();
  ctx.moveTo(-54, headY - 12);
  ctx.quadraticCurveTo(-56, headY + 46, 0, headY + 72);
  ctx.quadraticCurveTo(56, headY + 46, 54, headY - 12);
  ctx.quadraticCurveTo(52, headY - 78, 0, headY - 82);
  ctx.quadraticCurveTo(-52, headY - 78, -54, headY - 12);
  ctx.closePath();
  ctx.fillStyle = skinFill;
  ctx.fill();

  // Stylized dark anime hair crown + bangs
  ctx.fillStyle = isDoppel ? '#091520' : '#14131a';
  ctx.beginPath();
  ctx.moveTo(-62, headY - 4);
  ctx.quadraticCurveTo(-68, headY - 88, 0, headY - 96);
  ctx.quadraticCurveTo(68, headY - 88, 64, headY - 2);
  ctx.lineTo(52, headY + 8);
  ctx.lineTo(42, headY - 26);
  ctx.lineTo(28, headY - 2);
  ctx.lineTo(14, headY - 34);
  ctx.lineTo(-4, headY + 4);
  ctx.lineTo(-22, headY - 32);
  ctx.lineTo(-36, headY - 2);
  ctx.lineTo(-50, headY - 28);
  ctx.closePath();
  ctx.fill();

  // Hair specular rim
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, headY - 30, 56, Math.PI * 1.22, Math.PI * 1.78);
  ctx.stroke();

  // Eyes by expression slot
  const eyeY = headY + 6;
  const eyeXs = [-23, 23];

  if (isBlink) {
    ctx.strokeStyle = '#18141c';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (const ex of eyeXs) {
      ctx.beginPath();
      ctx.moveTo(ex - 11, eyeY + 2);
      ctx.quadraticCurveTo(ex, eyeY + 8, ex + 11, eyeY + 2);
      ctx.stroke();
    }
  } else if (isDoppel) {
    // Uncanny glowing eyes
    for (const ex of eyeXs) {
      ctx.fillStyle = '#07111a';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5ee8ff';
      ctx.shadowColor = '#5ee8ff';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  } else if (isScared) {
    // Wide trembling eyes with tiny pupils + sweat drop
    for (const ex of eyeXs) {
      ctx.fillStyle = '#f6f8fa';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 13, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1820';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#151921';
      ctx.beginPath();
      ctx.arc(ex + Math.sin(time * 36) * 1.2, eyeY + 1, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sweat drop
    ctx.fillStyle = '#8ee4ff';
    ctx.beginPath();
    ctx.moveTo(42, headY - 6);
    ctx.quadraticCurveTo(49, headY + 10, 42, headY + 16);
    ctx.quadraticCurveTo(35, headY + 10, 42, headY - 6);
    ctx.fill();
  } else {
    // Calm anime eyes
    for (const ex of eyeXs) {
      ctx.fillStyle = '#f5f2ed';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isMirror ? '#2c688a' : '#4d3a2c';
      ctx.beginPath();
      ctx.arc(ex, eyeY, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 2, eyeY - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#16141a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(ex - 12, eyeY - 5);
      ctx.quadraticCurveTo(ex, eyeY - 10, ex + 12, eyeY - 5);
      ctx.stroke();
    }
  }

  // Mouth by expression / lip-sync slot
  const mouthY = headY + 42;
  if (isDoppel) {
    // Distorted wide smile
    ctx.strokeStyle = '#6ce8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, mouthY - 2);
    ctx.quadraticCurveTo(0, mouthY + 20, 26, mouthY - 4);
    ctx.stroke();
  } else if (isMouthOpen) {
    // Lip-sync open mouth!
    ctx.fillStyle = '#471b1d';
    ctx.beginPath();
    ctx.ellipse(0, mouthY, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4ede8';
    ctx.fillRect(-7, mouthY - 7, 14, 3);
    ctx.strokeStyle = '#221417';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (isScared) {
    // Parted gasp mouth
    ctx.fillStyle = '#331c20';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + 2, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Clean closed mouth line
    ctx.strokeStyle = '#382624';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, mouthY);
    ctx.quadraticCurveTo(0, mouthY + 2, 10, mouthY);
    ctx.stroke();
  }

  // Subtle silhouette label pill underneath shoulder line (hidden for ghost mirror reflection)
  if (!isGhost) {
    const tag = `${(charDef?.name || 'CHAR').toUpperCase()} / ${slot.toUpperCase()}`;
    ctx.save();
    if (charDef?._flipLabel) ctx.scale(-1, 1);
    drawSlotLabel(ctx, tag, 0, -145, world, 'center');
    ctx.restore();
  }

  ctx.restore();
}

export function drawPlaceholderProp(ctx, prop, world) {
  const isMirror = world === 'mirror';
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.scale(prop.scale || 1, prop.scale || 1);
  ctx.globalAlpha = prop.opacity ?? 0.92;

  const fill = isMirror ? '#060c14' : '#0f0b0a';
  const stroke = isMirror ? 'rgba(120, 200, 240, 0.22)' : 'rgba(220, 174, 118, 0.18)';

  if (prop.kind === 'doorframe_left') {
    ctx.fillStyle = fill;
    ctx.fillRect(-150, -580, 180, 1160);
    ctx.fillRect(-150, -580, 290, 90);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(-150, -580, 180, 1160);
  } else if (prop.kind === 'chalk_tray') {
    ctx.fillStyle = fill;
    ctx.fillRect(-210, -18, 420, 36);
    ctx.fillStyle = isMirror ? '#c4ecff' : '#ece7de';
    ctx.fillRect(-110, -28, 48, 10);
    ctx.fillRect(30, -26, 36, 9);
    ctx.strokeStyle = stroke;
    ctx.strokeRect(-210, -18, 420, 36);
  } else if (prop.kind === 'shards') {
    ctx.fillStyle = isMirror ? 'rgba(125, 224, 255, 0.26)' : 'rgba(240, 214, 178, 0.2)';
    ctx.strokeStyle = isMirror ? 'rgba(180, 242, 255, 0.5)' : 'rgba(245, 220, 180, 0.35)';
    ctx.lineWidth = 2;
    const polys = [
      [[-90, -110], [10, -60], [-40, 40]],
      [[30, -90], [120, -20], [50, 70]],
      [[-10, 40], [45, 95], [-60, 115]]
    ];
    for (const p of polys) {
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (prop.kind === 'lantern') {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -320);
    ctx.lineTo(0, -60);
    ctx.stroke();
    roundRectPath(ctx, -40, -60, 80, 116, 12);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isMirror ? 'rgba(98, 220, 255, 0.45)' : 'rgba(248, 186, 98, 0.42)';
    ctx.fillRect(-24, -40, 48, 76);
  } else {
    ctx.fillStyle = fill;
    roundRectPath(ctx, -70, -70, 140, 140, 10);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Glowing cyan pass PNG placeholder revealed during the Ink Capsule blackout!
 */
export function drawPlaceholderCyanPass(ctx, cx, cy, scale = 1, time = 0) {
  const w = 248 * scale;
  const h = 368 * scale;
  const pulse = 0.88 + Math.sin(time * 2.8) * 0.12;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(time * 1.15) * 0.032);

  // Outer luminous cyan bloom rings
  const halo = ctx.createRadialGradient(0, 0, w * 0.15, 0, 0, h * 0.95);
  halo.addColorStop(0, `rgba(92, 238, 255, ${0.42 * pulse})`);
  halo.addColorStop(0.45, `rgba(40, 188, 240, ${0.18 * pulse})`);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, h * 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Pass card body
  ctx.shadowColor = '#3de8ff';
  ctx.shadowBlur = 32 * pulse;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, 18 * scale);
  const cardGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  cardGrad.addColorStop(0, '#0b2f3d');
  cardGrad.addColorStop(0.5, '#0e475c');
  cardGrad.addColorStop(1, '#082633');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Glowing cyan rim border
  ctx.strokeStyle = `rgba(118, 246, 255, ${0.9 * pulse})`;
  ctx.lineWidth = 3.2 * scale;
  ctx.stroke();

  // Lanyard slot hole at top
  roundRectPath(ctx, -28 * scale, -h / 2 + 18 * scale, 56 * scale, 12 * scale, 6 * scale);
  ctx.fillStyle = '#02070a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 244, 255, 0.7)';
  ctx.lineWidth = 1.5 * scale;
  ctx.stroke();

  // Inner sigil ring
  ctx.strokeStyle = `rgba(128, 248, 255, ${0.72 * pulse})`;
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.arc(0, -18 * scale, 68 * scale, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([7 * scale, 6 * scale]);
  ctx.beginPath();
  ctx.arc(0, -18 * scale, 82 * scale, time * 0.4, time * 0.4 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center kanji seal (鏡 = Mirror)
  ctx.fillStyle = '#c8fbff';
  ctx.shadowColor = '#4deeff';
  ctx.shadowBlur = 18;
  ctx.font = `700 ${Math.round(74 * scale)}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('鏡', 0, -14 * scale);
  ctx.shadowBlur = 0;

  // Pass header & code
  ctx.font = `600 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = 'rgba(174, 246, 255, 0.9)';
  ctx.fillText('BOUNDARY PASS', 0, 94 * scale);
  ctx.font = `700 ${Math.round(22 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('NO. 03-B', 0, 122 * scale);

  // Micro barcode
  ctx.fillStyle = 'rgba(135, 244, 255, 0.78)';
  const barStart = -66 * scale;
  for (let i = 0; i < 20; i++) {
    const bw = (i % 3 === 0 ? 4 : i % 2 === 0 ? 2.5 : 1.5) * scale;
    ctx.fillRect(barStart + i * 6.7 * scale, 144 * scale, bw, 18 * scale);
  }

  // Animated scan shimmer line
  const scanY = -h / 2 + ((time * 120) % h);
  const scanGrad = ctx.createLinearGradient(0, scanY - 18, 0, scanY + 18);
  scanGrad.addColorStop(0, 'rgba(110, 248, 255, 0)');
  scanGrad.addColorStop(0.5, 'rgba(160, 252, 255, 0.35)');
  scanGrad.addColorStop(1, 'rgba(110, 248, 255, 0)');
  ctx.fillStyle = scanGrad;
  ctx.fillRect(-w / 2 + 4, scanY - 18, w - 8, 36);

  ctx.restore();
}
