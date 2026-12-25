import React, { useMemo, useRef, useState } from 'react';
import {
  IconUpload,
  IconAudio,
  IconReset,
  IconSpark,
  IconClose,
  IconDownload,
  IconPlay
} from './Icons.jsx';

export default function AssetDrawer({
  open,
  onClose,
  manifest,
  assetSnapshot,
  script,
  rippleStrength,
  onRippleStrengthChange,
  mouthThreshold,
  onMouthThresholdChange,
  inkCapsuleOverride,
  onToggleInkCapsule,
  onTriggerChalkBurst,
  onTriggerSynthPreview,
  onReplaceAsset,
  onBatchDrop,
  onResetAsset,
  onPreviewAudio,
  onHotReloadScript
}) {
  const [tab, setTab] = useState('assets');
  const [bulkDragging, setBulkDragging] = useState(false);
  const [dragRowKey, setDragRowKey] = useState(null);
  const [dropFeedback, setDropFeedback] = useState(null);
  const bulkInputRef = useRef(null);
  const scriptInputRef = useRef(null);
  const rowInputsRef = useRef({});

  const grouped = useMemo(() => {
    const map = new Map();
    for (const item of manifest) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category).push(item);
    }
    return Array.from(map.entries());
  }, [manifest]);

  if (!open) return null;

  const handleBulkFiles = async (files) => {
    if (!files?.length) return;
    const res = await onBatchDrop(files);
    if (res) {
      const m = res.matched.length;
      const u = res.unmatched.length;
      setDropFeedback(
        `Matched ${m} file${m === 1 ? '' : 's'}${u > 0 ? ` · ${u} unmatched (${res.unmatched.slice(0, 2).join(', ')})` : ''}`
      );
    }
  };

  const handleDownloadScript = () => {
    const blob = new Blob([JSON.stringify(script, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${script?.meta?.id || 'ep01'}_script.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleScriptFile = async (file) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      onHotReloadScript(parsed);
      setDropFeedback(`Hot-reloaded ${file.name}`);
    } catch {
      setDropFeedback(`Invalid JSON in ${file.name}`);
    }
  };

  return (
    <>
      <div className="mobile-drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="asset-drawer" aria-label="Studio inspector and asset replacement panel">
        <div className="drawer-header">
          <div className="drawer-tabs" role="tablist">
            <button
              id="tab-assets"
              type="button"
              role="tab"
              aria-selected={tab === 'assets'}
              className={`drawer-tab ${tab === 'assets' ? 'active' : ''}`}
              onClick={() => setTab('assets')}
            >
              Assets
            </button>
            <button
              id="tab-fx"
              type="button"
              role="tab"
              aria-selected={tab === 'fx'}
              className={`drawer-tab ${tab === 'fx' ? 'active' : ''}`}
              onClick={() => setTab('fx')}
            >
              FX & Sync
            </button>
            <button
              id="tab-script"
              type="button"
              role="tab"
              aria-selected={tab === 'script'}
              className={`drawer-tab ${tab === 'script' ? 'active' : ''}`}
              onClick={() => setTab('script')}
            >
              Script
            </button>
          </div>
          <button
            id="btn-drawer-close"
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <IconClose size={15} />
          </button>
        </div>

        <div className="drawer-scroll">
          {tab === 'assets' && (
            <>
              <div
                className={`dropzone-bulk ${bulkDragging ? 'dragging' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setBulkDragging(true);
                }}
                onDragLeave={() => setBulkDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setBulkDragging(false);
                  handleBulkFiles(e.dataTransfer?.files);
                }}
              >
                <IconUpload size={18} />
                <div className="dropzone-title">Drop PNGs, MP3s, or WAVs here</div>
                <div className="dropzone-sub">
                  Batch auto-matches filenames (e.g. <code>ren_mouth_open.png</code>) and previews
                  live via Object URLs — no upload required.
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => bulkInputRef.current?.click()}
                >
                  Choose files
                </button>
                <input
                  ref={bulkInputRef}
                  type="file"
                  multiple
                  accept="image/*,audio/*,.json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    handleBulkFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                {dropFeedback && <div className="dropzone-feedback">{dropFeedback}</div>}
              </div>

              {grouped.map(([category, items]) => (
                <div key={category} className="asset-group">
                  <div className="asset-group-title">
                    <span>{category}</span>
                    <span>{items.length}</span>
                  </div>

                  {items.map((item) => {
                    const entry = assetSnapshot?.entries?.[item.relPath] || {
                      status: 'fallback',
                      previewUrl: null,
                      customName: null
                    };
                    const isDraggingRow = dragRowKey === item.relPath;

                    return (
                      <div
                        key={item.relPath}
                        className={`asset-row ${isDraggingRow ? 'dragging' : ''}`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragRowKey(item.relPath);
                        }}
                        onDragLeave={() => setDragRowKey(null)}
                        onDrop={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragRowKey(null);
                          const f = e.dataTransfer?.files?.[0];
                          if (f) {
                            await onReplaceAsset(item.relPath, f);
                            setDropFeedback(`Replaced ${item.filename} ← ${f.name}`);
                          }
                        }}
                      >
                        <div className="asset-thumb">
                          {item.kind === 'image' ? (
                            entry.previewUrl ? (
                              <img src={entry.previewUrl} alt={item.label} />
                            ) : (
                              <span>PNG</span>
                            )
                          ) : (
                            <IconAudio size={15} />
                          )}
                        </div>

                        <div className="asset-info">
                          <div className="asset-name">{item.label}</div>
                          <div className="asset-path" title={item.relPath}>
                            {entry.customName ? `↳ ${entry.customName}` : item.filename}
                          </div>
                          <div className="asset-meta-row">
                            <span className={`status-tag ${entry.status}`}>{entry.status}</span>
                          </div>
                        </div>

                        <div className="asset-actions">
                          {item.kind === 'audio' && (
                            <button
                              type="button"
                              className="btn btn-icon btn-sm"
                              onClick={() => onPreviewAudio(item)}
                              title="Audition audio (or synth fallback)"
                              aria-label={`Play ${item.label}`}
                            >
                              <IconPlay size={11} />
                            </button>
                          )}

                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            onClick={() => rowInputsRef.current[item.relPath]?.click()}
                            title={`Replace ${item.filename}`}
                            aria-label={`Replace ${item.label}`}
                          >
                            <IconUpload size={12} />
                          </button>

                          {entry.status === 'custom' && (
                            <button
                              type="button"
                              className="btn btn-icon btn-sm"
                              onClick={() => onResetAsset(item.relPath)}
                              title="Reset to default / fallback"
                              aria-label={`Reset ${item.label}`}
                            >
                              <IconReset size={12} />
                            </button>
                          )}

                          <input
                            ref={(el) => {
                              rowInputsRef.current[item.relPath] = el;
                            }}
                            type="file"
                            accept={item.kind === 'image' ? 'image/*' : 'audio/*'}
                            style={{ display: 'none' }}
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                await onReplaceAsset(item.relPath, f);
                                setDropFeedback(`Replaced ${item.filename} ← ${f.name}`);
                              }
                              e.target.value = '';
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </>
          )}

          {tab === 'fx' && (
            <>
              <div className="control-section">
                <h3 className="control-heading">Live Horror & FX Triggers</h3>
                <div className="control-grid">
                  <button
                    id="btn-fx-chalk"
                    type="button"
                    className="btn btn-sm"
                    onClick={onTriggerChalkBurst}
                  >
                    <IconSpark size={13} />
                    Chalk Burst
                  </button>
                  <button
                    id="btn-fx-ink"
                    type="button"
                    className={`btn btn-sm btn-toggle ${inkCapsuleOverride ? 'active' : ''}`}
                    onClick={onToggleInkCapsule}
                  >
                    Ink Capsule
                  </button>
                </div>
              </div>

              <div className="control-section">
                <h3 className="control-heading">Compositor Tuning</h3>
                <div className="slider-row">
                  <div className="slider-label-row">
                    <span>Mercury Ripple Distortion</span>
                    <code>{Math.round(rippleStrength * 100)}%</code>
                  </div>
                  <input
                    id="range-ripple"
                    className="studio-range"
                    type="range"
                    min="0"
                    max="1.6"
                    step="0.05"
                    value={rippleStrength}
                    onChange={(e) => onRippleStrengthChange(Number(e.target.value))}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-label-row">
                    <span>Lip-Sync Mouth Threshold</span>
                    <code>{mouthThreshold.toFixed(3)}</code>
                  </div>
                  <input
                    id="range-lipsync"
                    className="studio-range"
                    type="range"
                    min="0.02"
                    max="0.32"
                    step="0.005"
                    value={mouthThreshold}
                    onChange={(e) => onMouthThresholdChange(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="control-section">
                <h3 className="control-heading">Horror Synth Fallbacks</h3>
                <div className="control-grid">
                  {[
                    { id: 'mirror_ripple', label: 'Mercury' },
                    { id: 'chalk_burst', label: 'Chalk Poof' },
                    { id: 'heartbeat', label: 'Heartbeat' },
                    { id: 'stinger', label: 'Stinger' },
                    { id: 'ink_blackout', label: 'Ink Drop' },
                    { id: 'pass_glow', label: 'Pass Glow' }
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onTriggerSynthPreview(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-section">
                <h3 className="control-heading">Keyboard Shortcuts</h3>
                <div className="shortcut-hint">
                  <div><kbd>Space</kbd> Play / Pause</div>
                  <div><kbd>[</kbd> <kbd>]</kbd> Prev / Next shot</div>
                  <div><kbd>←</kbd> <kbd>→</kbd> Scrub 1s</div>
                  <div><kbd>M</kbd> Toggle Mirror / Real</div>
                  <div><kbd>S</kbd> Subtitles overlay</div>
                  <div><kbd>B</kbd> Trigger Chalk Burst</div>
                  <div><kbd>I</kbd> Toggle Ink Capsule</div>
                </div>
              </div>
            </>
          )}

          {tab === 'script' && (
            <>
              <div className="control-section">
                <h3 className="control-heading">Episode Manifest</h3>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => scriptInputRef.current?.click()}
                  >
                    <IconUpload size={13} />
                    Load script.json
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    onClick={handleDownloadScript}
                  >
                    <IconDownload size={13} />
                    Save JSON
                  </button>
                  <input
                    ref={scriptInputRef}
                    type="file"
                    accept="application/json,.json"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      handleScriptFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
                {dropFeedback && <div className="dropzone-feedback">{dropFeedback}</div>}
              </div>

              <pre className="script-json-preview">
                {JSON.stringify(script, null, 2)}
              </pre>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
