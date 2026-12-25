/**
 * Camera easing curves and deterministic helpers for smooth 2.5D animation.
 */

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export const EASING = {
  linear: (t) => t,
  easeIn: (t) => t * t * t,
  easeOut: (t) => 1 - Math.pow(1 - t, 3),
  easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  spring: (t) => {
    const c4 = (2 * Math.PI) / 3.4;
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -9 * t) * Math.sin((t * 9 - 0.75) * c4) + 1;
  }
};

export function applyEase(t, name = 'easeInOut') {
  const fn = EASING[name] || EASING.easeInOut;
  return fn(clamp(t, 0, 1));
}

/**
 * Deterministic hash noise in [-1, 1] for repeatable camera shake & particles.
 */
export function hashNoise(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * Interpolates camera keyframes at a given shot-relative time `localTime`.
 */
export function sampleCamera(cameraConfig, localTime, globalTime) {
  const keyframes = cameraConfig?.keyframes;
  if (!keyframes || keyframes.length === 0) {
    return { zoom: 1, panX: 0, panY: 0, shakeX: 0, shakeY: 0, shake: 0, rotation: 0 };
  }

  let prev = keyframes[0];
  let next = keyframes[keyframes.length - 1];

  if (localTime <= prev.t) {
    next = prev;
  } else if (localTime >= next.t) {
    prev = next;
  } else {
    for (let i = 0; i < keyframes.length - 1; i++) {
      const a = keyframes[i];
      const b = keyframes[i + 1];
      if (localTime >= a.t && localTime <= b.t) {
        prev = a;
        next = b;
        break;
      }
    }
  }

  const span = Math.max(0.0001, next.t - prev.t);
  const rawT = prev === next ? 0 : (localTime - prev.t) / span;
  const eased = applyEase(rawT, next.ease || prev.ease || 'easeInOut');

  const zoom = lerp(prev.zoom ?? 1, next.zoom ?? 1, eased);
  const panX = lerp(prev.panX ?? 0, next.panX ?? 0, eased);
  const panY = lerp(prev.panY ?? 0, next.panY ?? 0, eased);
  const shake = lerp(prev.shake ?? 0, next.shake ?? 0, eased);

  // Dual-frequency organic handheld/horror micro-shake
  const shakeMag = shake * 22;
  const shakeX =
    (Math.sin(globalTime * 31.3) * 0.5 + Math.cos(globalTime * 57.1) * 0.35 + hashNoise(Math.floor(globalTime * 24)) * 0.15) *
    shakeMag;
  const shakeY =
    (Math.cos(globalTime * 27.9) * 0.5 + Math.sin(globalTime * 61.7) * 0.35 + hashNoise(Math.floor(globalTime * 24) + 91) * 0.15) *
    shakeMag;
  const rotation = Math.sin(globalTime * 19.3) * shake * 0.012;

  return { zoom, panX, panY, shakeX, shakeY, shake, rotation };
}

export function formatTimecode(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}
