import React, { useMemo, useState } from 'react';
import { getSupportedMimeTypes } from '../engine/recorder.js';
import { IconClose, IconDownload, IconVideo } from './Icons.jsx';

export default function ExportModal({
  open,
  onClose,
  script,
  isRecording,
  recordElapsed,
  exportResult,
  exportError,
  onStartExport,
  onStopExport,
  onClearResult
}) {
  const mimeOptions = useMemo(() => getSupportedMimeTypes(), []);
  const [selectedMime, setSelectedMime] = useState(mimeOptions[0]?.mime || '');
  const [bitrateMbps, setBitrateMbps] = useState(8);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [burnSubtitles, setBurnSubtitles] = useState(true);
  const [fromStart, setFromStart] = useState(true);

  if (!open) return null;

  const totalDur = script?.meta?.duration || 33;
  const pct = Math.min(100, (recordElapsed / Math.max(0.1, totalDur)) * 100);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="export-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="export-modal-title" className="modal-title">
            Export Composited Video
          </h2>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onClose}
            disabled={isRecording}
            aria-label="Close export modal"
          >
            <IconClose size={15} />
          </button>
        </div>

        <div className="modal-body">
          {!isRecording && !exportResult && (
            <>
              <div className="form-field">
                <label htmlFor="export-format">Container / Codec</label>
                <select
                  id="export-format"
                  className="form-select"
                  value={selectedMime}
                  onChange={(e) => setSelectedMime(e.target.value)}
                >
                  {mimeOptions.length > 0 ? (
                    mimeOptions.map((opt) => (
                      <option key={opt.mime} value={opt.mime}>
                        {opt.label}
                      </option>
                    ))
                  ) : (
                    <option value="">Browser default (WebM)</option>
                  )}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="export-bitrate">Video Bitrate ({bitrateMbps} Mbps · 1920×1080 @ {script?.meta?.fps || 30}fps)</label>
                <input
                  id="export-bitrate"
                  className="studio-range"
                  type="range"
                  min="4"
                  max="16"
                  step="1"
                  value={bitrateMbps}
                  onChange={(e) => setBitrateMbps(Number(e.target.value))}
                />
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={includeAudio}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                />
                Include Web Audio track (dialogue, SFX & synth fallbacks)
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={burnSubtitles}
                  onChange={(e) => setBurnSubtitles(e.target.checked)}
                />
                Burn subtitle overlay into exported video
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={fromStart}
                  onChange={(e) => setFromStart(e.target.checked)}
                />
                Render full episode from 00:00.00 to {totalDur.toFixed(1)}s
              </label>

              {exportError && (
                <div className="dropzone-feedback" style={{ color: 'var(--status-danger)', background: 'var(--status-danger-dim)' }}>
                  {exportError}
                </div>
              )}
            </>
          )}

          {isRecording && (
            <div className="progress-bar-wrap">
              <div className="slider-label-row">
                <span>Recording live canvas stream…</span>
                <code>
                  {recordElapsed.toFixed(1)}s / {totalDur.toFixed(1)}s
                </code>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Keep this tab visible for smooth frame capture. Export stops automatically at the end of the episode.
              </span>
            </div>
          )}

          {!isRecording && exportResult && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <video
                src={exportResult.url}
                controls
                playsInline
                style={{
                  width: '100%',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  background: '#000'
                }}
              />
              <div className="slider-label-row">
                <span>Ready to download</span>
                <code>
                  {(exportResult.blob.size / (1024 * 1024)).toFixed(2)} MB · .{exportResult.ext}
                </code>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          {isRecording ? (
            <button type="button" className="btn btn-danger" onClick={onStopExport}>
              Stop & Save Now
            </button>
          ) : exportResult ? (
            <>
              <button type="button" className="btn" onClick={onClearResult}>
                Record Again
              </button>
              <a
                className="btn btn-primary"
                href={exportResult.url}
                download={`${script?.meta?.id || 'ep01'}_composited.${exportResult.ext}`}
                style={{ textDecoration: 'none' }}
              >
                <IconDownload size={14} />
                Download .{exportResult.ext}
              </a>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button
                id="btn-start-export"
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  onStartExport({
                    mimeType: selectedMime || null,
                    videoBitsPerSecond: bitrateMbps * 1_000_000,
                    includeAudio,
                    burnSubtitles,
                    fromStart
                  })
                }
              >
                <IconVideo size={14} />
                Start Recording
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
