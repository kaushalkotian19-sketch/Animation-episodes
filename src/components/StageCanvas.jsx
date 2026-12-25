import React, { useState } from 'react';
import { IconUpload } from './Icons.jsx';

export default function StageCanvas({
  canvasRef,
  activeShot,
  activeWorld,
  worldOverride,
  isRecording,
  recordElapsed,
  loadError,
  onFilesDropped
}) {
  const [dragging, setDragging] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) {
      onFilesDropped?.(e.dataTransfer.files);
    }
  };

  return (
    <main className="stage-viewport">
      {/* Inline SVG liquid-mercury turbulence filter definition available to studio overlays */}
      <svg className="stage-mercury-svg-defs" aria-hidden="true">
        <defs>
          <filter id="mercury-ripple" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.045"
              numOctaves="2"
              seed="7"
              result="noise"
            >
              <animate
                attributeName="baseFrequency"
                values="0.015 0.045;0.022 0.06;0.015 0.045"
                dur="6s"
                repeatCount="indefinite"
              />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="14" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <div
        className="stage-frame"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <canvas
          id="compositor-canvas"
          ref={canvasRef}
          className="stage-canvas"
          aria-label="2.5D Anime Compositor Stage"
        />

        <div className="stage-hud-top">
          <div className="stage-chip">
            <span className="dot" />
            <span>
              {activeShot ? `SH${activeShot.label} · ${activeShot.title.toUpperCase()}` : 'LOADING'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {isRecording && (
              <div className="stage-chip recording">
                <span className="dot" />
                <span>REC {recordElapsed.toFixed(1)}s</span>
              </div>
            )}
            <div className="stage-chip">
              <span>
                {activeWorld.toUpperCase()}
                {worldOverride !== 'auto' ? ' (LOCK)' : ''}
              </span>
            </div>
          </div>
        </div>

        {dragging && (
          <div className="stage-drop-overlay">
            <IconUpload size={26} />
            <div>Drop PNG, MP3, WAV, or script.json</div>
            <span>Files auto-match by filename for instant live preview</span>
          </div>
        )}

        {loadError && (
          <div className="stage-message">
            <strong>Could not load episode script</strong>
            <span style={{ fontSize: '0.8rem' }}>{loadError}</span>
          </div>
        )}
      </div>
    </main>
  );
}
