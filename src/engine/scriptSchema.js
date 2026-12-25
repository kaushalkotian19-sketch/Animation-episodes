/**
 * Schema normalization, shot lookup, and asset manifest extraction for script.json.
 */

export function normalizeScript(raw) {
  const shots = Array.isArray(raw?.shots) ? raw.shots : [];
  const computedDuration = shots.reduce((max, s) => Math.max(max, Number(s.end) || 0), 0);
  const meta = {
    id: raw?.meta?.id || 'ep01',
    episode: raw?.meta?.episode || 'EP01',
    title: raw?.meta?.title || 'Untitled Episode',
    subtitle: raw?.meta?.subtitle || '',
    width: Number(raw?.meta?.width) || 1920,
    height: Number(raw?.meta?.height) || 1080,
    fps: Number(raw?.meta?.fps) || 30,
    duration: Number(raw?.meta?.duration) || computedDuration || 10,
    assetBase: (raw?.meta?.assetBase || '/episodes/ep01').replace(/\/+$/, '')
  };

  return {
    meta,
    defaults: {
      mouthOpenThreshold: raw?.defaults?.mouthOpenThreshold ?? 0.085,
      passAsset: raw?.defaults?.passAsset || 'fx/pass_cyan.png',
      ambientAudio: raw?.defaults?.ambientAudio || null
    },
    characters: raw?.characters || {},
    shots: shots
      .map((shot, idx) => ({
        ...shot,
        id: shot.id || `shot_${String(idx + 1).padStart(2, '0')}`,
        label: shot.label || String(idx + 1).padStart(2, '0'),
        title: shot.title || `Shot ${idx + 1}`,
        start: Number(shot.start) || 0,
        end: Number(shot.end) || (Number(shot.start) || 0) + 4,
        world: shot.world === 'mirror' ? 'mirror' : 'real',
        portraits: Array.isArray(shot.portraits) ? shot.portraits : [],
        characters: Array.isArray(shot.characters) ? shot.characters : [],
        props: Array.isArray(shot.props) ? shot.props : [],
        dialogue: Array.isArray(shot.dialogue) ? shot.dialogue : [],
        sfx: Array.isArray(shot.sfx) ? shot.sfx : [],
        fx: {
          chalkBursts: Array.isArray(shot?.fx?.chalkBursts) ? shot.fx.chalkBursts : [],
          inkCapsule: shot?.fx?.inkCapsule || { active: false },
          worldFlash: Boolean(shot?.fx?.worldFlash),
          glitchAt: Array.isArray(shot?.fx?.glitchAt) ? shot.fx.glitchAt : []
        }
      }))
      .sort((a, b) => a.start - b.start)
  };
}

export function findShotAtTime(script, time) {
  const shots = script?.shots || [];
  if (shots.length === 0) return { shot: null, index: -1, localTime: 0, progress: 0 };

  let index = shots.findIndex((s) => time >= s.start && time < s.end);
  if (index === -1) {
    index = time < shots[0].start ? 0 : shots.length - 1;
  }

  const shot = shots[index];
  const duration = Math.max(0.001, shot.end - shot.start);
  const localTime = Math.max(0, Math.min(duration, time - shot.start));
  return { shot, index, localTime, progress: localTime / duration };
}

export function findActiveDialogue(shot, localTime) {
  if (!shot?.dialogue) return null;
  return shot.dialogue.find((d) => localTime >= d.start && localTime <= d.end) || null;
}

/**
 * Collects every unique asset slot referenced by script.json for the
 * drag-and-drop Asset Replacement panel and smart preloader.
 */
export function collectAssetManifest(script) {
  const seen = new Set();
  const items = [];
  const base = script?.meta?.assetBase || '/episodes/ep01';

  const pushItem = (entry) => {
    if (!entry.relPath || seen.has(entry.relPath)) return;
    seen.add(entry.relPath);
    const filename = entry.relPath.split('/').pop();
    items.push({
      key: entry.relPath,
      relPath: entry.relPath,
      url: `${base}/${entry.relPath}`,
      filename,
      category: entry.category,
      kind: entry.kind, // 'image' | 'audio'
      label: entry.label || filename,
      sublabel: entry.sublabel || entry.relPath,
      fallbackSynth: entry.fallbackSynth || null
    });
  };

  // Backgrounds
  for (const shot of script.shots) {
    if (shot.background?.src) {
      pushItem({
        relPath: shot.background.src,
        category: 'Backgrounds',
        kind: 'image',
        label: shot.background.label || shot.background.src.split('/').pop(),
        sublabel: shot.background.src
      });
    }
  }

  // Characters & all expression/lip-sync/doppelganger swap slots
  for (const [charId, charDef] of Object.entries(script.characters || {})) {
    const slots = charDef.slots || {};
    for (const [slotName, relPath] of Object.entries(slots)) {
      pushItem({
        relPath,
        category: `Character · ${charDef.name || charId}`,
        kind: 'image',
        label: slotName.replace('_', ' '),
        sublabel: relPath
      });
    }
  }

  // Foreground Props
  for (const shot of script.shots) {
    for (const prop of shot.props) {
      if (prop.src) {
        pushItem({
          relPath: prop.src,
          category: 'Foreground Props',
          kind: 'image',
          label: prop.label || prop.src.split('/').pop(),
          sublabel: prop.src
        });
      }
    }
  }

  // FX glowing cyan pass PNG
  if (script.defaults?.passAsset) {
    pushItem({
      relPath: script.defaults.passAsset,
      category: 'FX Overlays',
      kind: 'image',
      label: 'Glowing Cyan Pass',
      sublabel: script.defaults.passAsset
    });
  }

  // Audio cues (Dialogue + SFX)
  if (script.defaults?.ambientAudio?.src) {
    pushItem({
      relPath: script.defaults.ambientAudio.src,
      category: 'Audio · SFX',
      kind: 'audio',
      label: 'Ambient Drone Bed',
      sublabel: `${script.defaults.ambientAudio.src} (synth: ${script.defaults.ambientAudio.fallbackSynth || 'ambient_hum'})`,
      fallbackSynth: script.defaults.ambientAudio.fallbackSynth || 'ambient_hum'
    });
  }

  for (const shot of script.shots) {
    for (const d of shot.dialogue) {
      if (d.audio) {
        pushItem({
          relPath: d.audio,
          category: 'Audio · Dialogue',
          kind: 'audio',
          label: `${shot.label} · ${d.speaker}`,
          sublabel: d.text
        });
      }
    }
    for (const sfx of shot.sfx) {
      if (sfx.audio) {
        pushItem({
          relPath: sfx.audio,
          category: 'Audio · SFX',
          kind: 'audio',
          label: sfx.name || sfx.id,
          sublabel: `${sfx.audio} (synth: ${sfx.fallbackSynth || 'none'})`,
          fallbackSynth: sfx.fallbackSynth || null
        });
      }
    }
  }

  return items;
}
