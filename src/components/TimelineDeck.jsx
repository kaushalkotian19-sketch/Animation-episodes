import React, { useRef } from 'react';
import { formatTimecode } from '../engine/easing.js';
import {
  IconPlay,
  IconPause,
  IconPrev,
  IconNext,
  IconRestart,
  IconLoop,
  IconVolumeOn,
  IconVolumeOff,
  IconSubtitles
} from './Icons.jsx';

export default function TimelineDeck({
  script,
  currentTime,
  activeShotIndex,
  isPlaying,
  loopEnabled,
  muted,
  showSubtitles,
  amplitude,
  mouthThreshold,
  isMouthOpen,
  onTogglePlay,
  onRestart,
  onPrevShot,
  onNextShot,
  onJumpShot,
  onScrub,
  onToggleLoop,
  onToggleMute,
  onToggleSubtitles
}) {
  const trackRef = useRef(null);
  const draggingRef = useRef(false);
  const duration = script?.meta?.duration || 1;
  const progressPct = Math.max(0, Math.min(100, (currentTime / duration) * 100));

  const scrubFromClientX = (clientX) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onScrub(ratio * duration);
  };

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    scrubFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    scrubFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <section className="timeline-deck" aria-label="Playback timeline and shot controls">
      <div className="transport-row">
        <div className="transport-left">
          <button
            id="btn-prev-shot"
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onPrevShot}
            title="Previous shot ([)"
            aria-label="Previous shot"
          >
            <IconPrev />
          </button>

          <button
            id="btn-play-pause"
            type="button"
            className="play-btn"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <IconPause size={17} /> : <IconPlay size={17} />}
          </button>

          <button
            id="btn-next-shot"
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onNextShot}
            title="Next shot (])"
            aria-label="Next shot"
          >
            <IconNext />
          </button>

          <button
            id="btn-restart"
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onRestart}
            title="Restart episode"
            aria-label="Restart episode"
          >
            <IconRestart />
          </button>

          <div className="timecode" aria-live="off">
            {formatTimecode(currentTime)} <span>/ {formatTimecode(duration)}</span>
          </div>
        </div>

        <div className="transport-right">
          <div className="lipsync-meter" title="Live AnalyserNode dialogue lip-sync amplitude">
            <span className={`meter-label ${isMouthOpen ? 'speaking' : ''}`}>
              {isMouthOpen ? 'OPEN' : 'SHUT'}
            </span>
            <div className="meter-track">
              <div
                className={`meter-fill ${isMouthOpen ? 'speaking' : ''}`}
                style={{ width: `${Math.min(100, amplitude * 240)}%` }}
              />
              <div
                className="meter-threshold"
                style={{ left: `${Math.min(96, mouthThreshold * 240)}%` }}
              />
            </div>
          </div>

          <button
            id="btn-loop"
            type="button"
            className={`btn btn-icon btn-sm btn-toggle ${loopEnabled ? 'active' : ''}`}
            onClick={onToggleLoop}
            title="Loop episode"
            aria-label="Loop episode"
          >
            <IconLoop />
          </button>

          <button
            id="btn-subtitles"
            type="button"
            className={`btn btn-icon btn-sm btn-toggle ${showSubtitles ? 'active' : ''}`}
            onClick={onToggleSubtitles}
            title="Toggle subtitle overlay (S)"
            aria-label="Toggle subtitle overlay"
          >
            <IconSubtitles />
          </button>

          <button
            id="btn-mute"
            type="button"
            className={`btn btn-icon btn-sm btn-toggle ${muted ? 'active' : ''}`}
            onClick={onToggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <IconVolumeOff /> : <IconVolumeOn />}
          </button>
        </div>
      </div>

      {/* Scrub bar with shot segments, dialogue bars & FX ticks */}
      <div
        className="scrub-wrap"
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="slider"
        aria-label="Episode timeline scrubber"
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Number(currentTime.toFixed(2))}
        tabIndex={0}
      >
        <div className="scrub-track">
          {(script?.shots || []).map((shot, idx) => {
            const left = (shot.start / duration) * 100;
            const width = ((shot.end - shot.start) / duration) * 100;
            return (
              <div
                key={shot.id}
                className={`scrub-shot-seg ${shot.world} ${idx === activeShotIndex ? 'active' : ''}`}
                style={{ left: `${left}%`, width: `${width}%` }}
              >
                <span className="scrub-shot-seg-label">
                  {shot.label} · {shot.title}
                </span>

                {/* Dialogue spans */}
                {shot.dialogue.map((d) => {
                  const segDur = Math.max(0.01, shot.end - shot.start);
                  const dl = (d.start / segDur) * 100;
                  const dw = ((d.end - d.start) / segDur) * 100;
                  return (
                    <span
                      key={d.id}
                      className="scrub-dialogue-bar"
                      style={{ left: `${dl}%`, width: `${dw}%` }}
                    />
                  );
                })}

                {/* FX cue ticks */}
                {shot.fx.chalkBursts.map((cb, bi) => {
                  const segDur = Math.max(0.01, shot.end - shot.start);
                  return (
                    <span
                      key={`chalk_${bi}`}
                      className="scrub-fx-tick chalk"
                      style={{ left: `${(cb.at / segDur) * 100}%` }}
                      title="Chalk dust burst"
                    />
                  );
                })}
                {shot.fx.inkCapsule?.active && (
                  <span
                    className="scrub-fx-tick ink"
                    style={{ left: '50%' }}
                    title="Ink Capsule blackout"
                  />
                )}
                {shot.fx.glitchAt.map((gt, gi) => {
                  const segDur = Math.max(0.01, shot.end - shot.start);
                  return (
                    <span
                      key={`gl_${gi}`}
                      className="scrub-fx-tick glitch"
                      style={{ left: `${(gt / segDur) * 100}%` }}
                      title="Glitch tear"
                    />
                  );
                })}
              </div>
            );
          })}

          <div className="scrub-progress" style={{ width: `${progressPct}%` }} />
          <div className="scrub-playhead" style={{ left: `${progressPct}%` }} />
        </div>
      </div>

      {/* Shot Jumper Strip */}
      <div className="shot-strip" role="navigation" aria-label="Shot jumper">
        {(script?.shots || []).map((shot, idx) => (
          <button
            key={shot.id}
            id={`btn-jump-${shot.id}`}
            type="button"
            className={`shot-pill ${idx === activeShotIndex ? 'active' : ''}`}
            onClick={() => onJumpShot(idx)}
            title={`${shot.title} (${shot.start}s – ${shot.end}s) · ${shot.world} world`}
          >
            <span className={`shot-world-tag ${shot.world}`} />
            <span className="shot-pill-num">{shot.label}</span>
            <span>{shot.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
