import React, { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeScript, collectAssetManifest, findShotAtTime } from './engine/scriptSchema.js';
import { AssetManager } from './engine/assetManager.js';
import { AnimeCompositor } from './engine/compositor.js';
import { AudioLipSyncEngine } from './engine/audio.js';
import { createCanvasRecorder } from './engine/recorder.js';
import StudioHeader from './components/StudioHeader.jsx';
import StageCanvas from './components/StageCanvas.jsx';
import TimelineDeck from './components/TimelineDeck.jsx';
import AssetDrawer from './components/AssetDrawer.jsx';
import ExportModal from './components/ExportModal.jsx';

export default function App() {
  const canvasRef = useRef(null);
  const compositorRef = useRef(null);
  const assetManagerRef = useRef(null);
  const audioRef = useRef(null);
  const recorderRef = useRef(null);

  const [script, setScript] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [manifest, setManifest] = useState([]);
  const [assetSnapshot, setAssetSnapshot] = useState({ version: 0, entries: {} });

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [muted, setMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [worldOverride, setWorldOverride] = useState('auto'); // 'auto' | 'real' | 'mirror'
  const [inkCapsuleOverride, setInkCapsuleOverride] = useState(false);
  const [rippleStrength, setRippleStrength] = useState(1.0);
  const [mouthThreshold, setMouthThreshold] = useState(0.085);

  const [amplitude, setAmplitude] = useState(0);
  const [isMouthOpen, setIsMouthOpen] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 980 : true
  );
  const [exportOpen, setExportOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const [exportResult, setExportResult] = useState(null);
  const [exportError, setExportError] = useState(null);

  // Refs synced for the tight requestAnimationFrame loop (avoids React re-render stalls)
  const stateRef = useRef({
    script: null,
    isPlaying: false,
    currentTime: 0,
    loopEnabled: true,
    showSubtitles: true,
    worldOverride: 'auto',
    inkCapsuleOverride: false,
    rippleStrength: 1.0,
    isRecording: false,
    recordStartPerf: 0,
    burnSubtitlesOverride: null
  });

  useEffect(() => {
    stateRef.current.script = script;
    stateRef.current.isPlaying = isPlaying;
    stateRef.current.loopEnabled = loopEnabled;
    stateRef.current.showSubtitles = showSubtitles;
    stateRef.current.worldOverride = worldOverride;
    stateRef.current.inkCapsuleOverride = inkCapsuleOverride;
    stateRef.current.rippleStrength = rippleStrength;
    stateRef.current.isRecording = isRecording;
  }, [
    script,
    isPlaying,
    loopEnabled,
    showSubtitles,
    worldOverride,
    inkCapsuleOverride,
    rippleStrength,
    isRecording
  ]);

  // Initialize engines once
  useEffect(() => {
    const audio = new AudioLipSyncEngine();
    const assets = new AssetManager((snap) => setAssetSnapshot(snap));
    audioRef.current = audio;
    assetManagerRef.current = assets;

    if (canvasRef.current) {
      compositorRef.current = new AnimeCompositor(canvasRef.current, assets);
    }

    return () => {
      recorderRef.current?.stop();
      audio.dispose();
      assets.dispose();
    };
  }, []);

  // Load script.json and probe assets silently (falling back cleanly to silhouettes)
  const loadNormalizedScript = useCallback(async (normalized) => {
    setScript(normalized);
    setLoadError(null);
    setMouthThreshold(normalized.defaults.mouthOpenThreshold);
    audioRef.current?.setMouthThreshold(normalized.defaults.mouthOpenThreshold);

    const items = collectAssetManifest(normalized);
    setManifest(items);
    await assetManagerRef.current?.loadManifest(items, audioRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/episodes/ep01/script.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} fetching /episodes/ep01/script.json`);
        return res.json();
      })
      .then((raw) => {
        if (!cancelled) {
          loadNormalizedScript(normalizeScript(raw));
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [loadNormalizedScript]);

  // Main 60fps requestAnimationFrame render & lip-sync loop
  useEffect(() => {
    let rafId = 0;
    let lastPerf = performance.now();
    let uiTick = 0;

    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastPerf) / 1000));
      lastPerf = now;

      const s = stateRef.current;
      const activeScript = s.script;

      if (activeScript) {
        if (s.isPlaying) {
          let nextTime = s.currentTime + dt;
          const dur = activeScript.meta.duration;

          if (nextTime >= dur) {
            if (s.isRecording) {
              nextTime = dur;
              s.currentTime = nextTime;
              recorderRef.current?.stop();
              setIsPlaying(false);
              setIsRecording(false);
            } else if (s.loopEnabled) {
              nextTime = 0;
              audioRef.current?.resetTriggers();
              audioRef.current?.stopAllOneShots();
              compositorRef.current?.chalkSystem.resetTriggers();
            } else {
              nextTime = dur;
              setIsPlaying(false);
              audioRef.current?.stopAmbient();
            }
          }
          s.currentTime = nextTime;
        }

        const { shot, localTime } = findShotAtTime(activeScript, s.currentTime);
        audioRef.current?.syncTimeline(shot, localTime, s.isPlaying);
        const lip = audioRef.current?.sampleLipSync() || { amplitude: 0, isMouthOpen: false };

        const subsToDraw =
          s.burnSubtitlesOverride !== null ? s.burnSubtitlesOverride : s.showSubtitles;

        compositorRef.current?.renderFrame({
          script: activeScript,
          time: s.currentTime,
          worldOverride: s.worldOverride,
          inkCapsuleOverride: s.inkCapsuleOverride,
          rippleStrength: s.rippleStrength,
          showSubtitles: subsToDraw,
          isMouthOpen: lip.isMouthOpen,
          dt
        });

        // Throttle React UI state updates to ~20Hz so canvas stays silky 60fps
        uiTick += dt;
        if (uiTick >= 0.05) {
          uiTick = 0;
          setCurrentTime(s.currentTime);
          setAmplitude(lip.amplitude);
          setIsMouthOpen(lip.isMouthOpen);
          if (s.isRecording) {
            setRecordElapsed((now - s.recordStartPerf) / 1000);
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Playback controls
  const seekTo = useCallback((nextTime) => {
    const dur = stateRef.current.script?.meta?.duration || 33;
    const clamped = Math.max(0, Math.min(dur, nextTime));
    stateRef.current.currentTime = clamped;
    setCurrentTime(clamped);
    audioRef.current?.resetTriggers();
    audioRef.current?.stopAllOneShots();
    compositorRef.current?.chalkSystem.resetTriggers();
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    audio?.ensureContext();
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        if (stateRef.current.currentTime >= (stateRef.current.script?.meta?.duration || 33) - 0.05) {
          stateRef.current.currentTime = 0;
          setCurrentTime(0);
          audio?.resetTriggers();
          compositorRef.current?.chalkSystem.resetTriggers();
        }
        audio?.startAmbient(stateRef.current.script?.defaults?.ambientAudio);
      } else {
        audio?.stopAllOneShots();
        audio?.stopAmbient();
      }
      return next;
    });
  }, []);

  const handleRestart = useCallback(() => {
    seekTo(0);
    if (!stateRef.current.isPlaying) {
      audioRef.current?.ensureContext();
      audioRef.current?.startAmbient(stateRef.current.script?.defaults?.ambientAudio);
      setIsPlaying(true);
    }
  }, [seekTo]);

  const jumpToShot = useCallback(
    (index) => {
      const shots = stateRef.current.script?.shots || [];
      if (!shots.length) return;
      const safe = Math.max(0, Math.min(shots.length - 1, index));
      seekTo(shots[safe].start);
    },
    [seekTo]
  );

  const handlePrevShot = useCallback(() => {
    if (!script) return;
    const { index } = findShotAtTime(script, stateRef.current.currentTime);
    jumpToShot(Math.max(0, index - 1));
  }, [script, jumpToShot]);

  const handleNextShot = useCallback(() => {
    if (!script) return;
    const { index } = findShotAtTime(script, stateRef.current.currentTime);
    jumpToShot(Math.min(script.shots.length - 1, index + 1));
  }, [script, jumpToShot]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleMouthThresholdChange = useCallback((val) => {
    setMouthThreshold(val);
    audioRef.current?.setMouthThreshold(val);
  }, []);

  const handleTriggerChalkBurst = useCallback(() => {
    compositorRef.current?.triggerChalkBurst(960, 560);
    audioRef.current?.triggerHorrorSynth('chalk_burst', 0.35, 1.1);
  }, []);

  const handleToggleInkCapsule = useCallback(() => {
    setInkCapsuleOverride((prev) => {
      const next = !prev;
      audioRef.current?.triggerHorrorSynth(next ? 'ink_blackout' : 'pass_glow', 0.32, 1.3);
      return next;
    });
  }, []);

  const handleWorldOverrideChange = useCallback((mode) => {
    setWorldOverride(mode);
    compositorRef.current?.triggerWorldFlash();
    if (mode === 'mirror') {
      audioRef.current?.triggerHorrorSynth('mirror_ripple', 0.28, 1.2);
    }
  }, []);

  // Drag-and-drop asset replacement handlers
  const handleReplaceAsset = useCallback(async (relPath, file) => {
    await assetManagerRef.current?.replaceAsset(relPath, file, audioRef.current);
  }, []);

  const handleBatchDrop = useCallback(
    async (files) => {
      const list = Array.from(files);
      const jsonFile = list.find((f) => f.name.toLowerCase().endsWith('.json'));
      if (jsonFile) {
        try {
          const parsed = JSON.parse(await jsonFile.text());
          await loadNormalizedScript(normalizeScript(parsed));
        } catch {
          // Ignore invalid JSON during batch drop
        }
      }
      const mediaFiles = list.filter((f) => !f.name.toLowerCase().endsWith('.json'));
      if (mediaFiles.length === 0) return { matched: [], unmatched: [] };
      return assetManagerRef.current?.matchAndReplaceBatch(mediaFiles, audioRef.current);
    },
    [loadNormalizedScript]
  );

  const handleResetAsset = useCallback(async (relPath) => {
    await assetManagerRef.current?.resetAsset(relPath, audioRef.current);
  }, []);

  const handleHotReloadScript = useCallback(
    async (rawJson) => {
      seekTo(0);
      await loadNormalizedScript(normalizeScript(rawJson));
    },
    [loadNormalizedScript, seekTo]
  );

  // MediaRecorder Canvas Export
  const handleStartExport = useCallback(
    ({ mimeType, videoBitsPerSecond, includeAudio, burnSubtitles, fromStart }) => {
      setExportError(null);
      if (exportResult?.url) {
        URL.revokeObjectURL(exportResult.url);
        setExportResult(null);
      }

      try {
        const audio = audioRef.current;
        audio?.ensureContext();
        const audioTrack = includeAudio ? audio?.getAudioStreamTrack() : null;

        if (fromStart) {
          seekTo(0);
        }

        stateRef.current.burnSubtitlesOverride = burnSubtitles;
        stateRef.current.recordStartPerf = performance.now();
        setRecordElapsed(0);

        const rec = createCanvasRecorder({
          canvas: canvasRef.current,
          audioTrack,
          fps: script?.meta?.fps || 30,
          videoBitsPerSecond,
          mimeType,
          onStop: (result) => {
            stateRef.current.burnSubtitlesOverride = null;
            setIsRecording(false);
            setIsPlaying(false);
            audio?.stopAmbient();
            audio?.stopAllOneShots();
            setExportResult(result);
          },
          onError: (err) => {
            stateRef.current.burnSubtitlesOverride = null;
            setIsRecording(false);
            setIsPlaying(false);
            setExportError(err.message);
          }
        });

        recorderRef.current = rec;
        setIsRecording(true);
        audio?.startAmbient(script?.defaults?.ambientAudio);
        setIsPlaying(true);
      } catch (err) {
        stateRef.current.burnSubtitlesOverride = null;
        setExportError(err.message);
      }
    },
    [exportResult, script, seekTo]
  );

  const handleStopExport = useCallback(() => {
    recorderRef.current?.stop();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === '[') {
        handlePrevShot();
      } else if (e.key === ']') {
        handleNextShot();
      } else if (e.key === 'ArrowLeft') {
        seekTo(stateRef.current.currentTime - 1);
      } else if (e.key === 'ArrowRight') {
        seekTo(stateRef.current.currentTime + 1);
      } else if (e.key.toLowerCase() === 'm') {
        handleWorldOverrideChange(worldOverride === 'mirror' ? 'real' : 'mirror');
      } else if (e.key.toLowerCase() === 's') {
        setShowSubtitles((v) => !v);
      } else if (e.key.toLowerCase() === 'b') {
        handleTriggerChalkBurst();
      } else if (e.key.toLowerCase() === 'i') {
        handleToggleInkCapsule();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    togglePlay,
    handlePrevShot,
    handleNextShot,
    seekTo,
    handleWorldOverrideChange,
    worldOverride,
    handleTriggerChalkBurst,
    handleToggleInkCapsule
  ]);

  // Derived active shot/world for Studio UI theming
  const shotState = script
    ? findShotAtTime(script, currentTime)
    : { shot: null, index: -1 };
  const activeShot = shotState.shot;
  const activeWorld =
    worldOverride === 'auto' ? activeShot?.world || 'real' : worldOverride;

  return (
    <div className="studio-app" data-world={activeWorld}>
      <StudioHeader
        script={script}
        worldOverride={worldOverride}
        activeWorld={activeWorld}
        onWorldOverrideChange={handleWorldOverrideChange}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
        onOpenExport={() => setExportOpen(true)}
      />

      <div className="studio-body">
        <div className="stage-column">
          <StageCanvas
            canvasRef={canvasRef}
            activeShot={activeShot}
            activeWorld={activeWorld}
            worldOverride={worldOverride}
            isRecording={isRecording}
            recordElapsed={recordElapsed}
            loadError={loadError}
            onFilesDropped={handleBatchDrop}
          />

          <TimelineDeck
            script={script}
            currentTime={currentTime}
            activeShotIndex={shotState.index}
            isPlaying={isPlaying}
            loopEnabled={loopEnabled}
            muted={muted}
            showSubtitles={showSubtitles}
            amplitude={amplitude}
            mouthThreshold={mouthThreshold}
            isMouthOpen={isMouthOpen}
            onTogglePlay={togglePlay}
            onRestart={handleRestart}
            onPrevShot={handlePrevShot}
            onNextShot={handleNextShot}
            onJumpShot={jumpToShot}
            onScrub={seekTo}
            onToggleLoop={() => setLoopEnabled((v) => !v)}
            onToggleMute={handleToggleMute}
            onToggleSubtitles={() => setShowSubtitles((v) => !v)}
          />
        </div>

        <AssetDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          manifest={manifest}
          assetSnapshot={assetSnapshot}
          script={script}
          rippleStrength={rippleStrength}
          onRippleStrengthChange={setRippleStrength}
          mouthThreshold={mouthThreshold}
          onMouthThresholdChange={handleMouthThresholdChange}
          inkCapsuleOverride={inkCapsuleOverride}
          onToggleInkCapsule={handleToggleInkCapsule}
          onTriggerChalkBurst={handleTriggerChalkBurst}
          onTriggerSynthPreview={(kind) =>
            audioRef.current?.triggerHorrorSynth(kind, 0.36, 1.45)
          }
          onReplaceAsset={handleReplaceAsset}
          onBatchDrop={handleBatchDrop}
          onResetAsset={handleResetAsset}
          onPreviewAudio={(item) => audioRef.current?.previewAudioItem(item)}
          onHotReloadScript={handleHotReloadScript}
        />
      </div>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        script={script}
        isRecording={isRecording}
        recordElapsed={recordElapsed}
        exportResult={exportResult}
        exportError={exportError}
        onStartExport={handleStartExport}
        onStopExport={handleStopExport}
        onClearResult={() => {
          if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
          setExportResult(null);
        }}
      />
    </div>
  );
}
