import React from 'react';
import { IconLogo, IconSun, IconMoon, IconVideo, IconLayers } from './Icons.jsx';

export default function StudioHeader({
  script,
  worldOverride,
  activeWorld,
  onWorldOverrideChange,
  drawerOpen,
  onToggleDrawer,
  onOpenExport
}) {
  return (
    <header className="studio-header">
      <div className="brand-group">
        <div className="brand-mark" aria-hidden="true">
          <IconLogo size={16} />
        </div>
        <h1 className="brand-title">KageFrame Studio</h1>
        {script && (
          <div className="episode-meta">
            <span className="episode-code">{script.meta.episode}</span>
            <span className="episode-name">{script.meta.title}</span>
          </div>
        )}
      </div>

      <div className="header-actions">
        <div className="world-switch" role="group" aria-label="Dimension world grade">
          <button
            id="btn-world-real"
            type="button"
            className={`world-btn ${worldOverride === 'real' ? 'active' : ''}`}
            onClick={() => onWorldOverrideChange('real')}
            title="Force Real world grade (warm tungsten)"
          >
            <IconSun size={12} />
            Real
          </button>
          <button
            id="btn-world-mirror"
            type="button"
            className={`world-btn ${worldOverride === 'mirror' ? 'active' : ''}`}
            onClick={() => onWorldOverrideChange('mirror')}
            title="Force Mirror world grade (cold moonlight blue + flipped text)"
          >
            <IconMoon size={12} />
            Mirror
          </button>
          <button
            id="btn-world-auto"
            type="button"
            className={`world-btn auto-btn ${worldOverride === 'auto' ? 'active' : ''}`}
            onClick={() => onWorldOverrideChange('auto')}
            title={`Follow script.json (currently ${activeWorld})`}
          >
            Script
          </button>
        </div>

        <button
          id="btn-export-open"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onOpenExport}
        >
          <IconVideo size={14} />
          <span className="hide-mobile">Export</span>
        </button>

        <button
          id="btn-drawer-toggle"
          type="button"
          className={`btn btn-sm btn-toggle ${drawerOpen ? 'active' : ''}`}
          onClick={onToggleDrawer}
          aria-expanded={drawerOpen}
          title="Toggle Assets, FX & Script drawer"
        >
          <IconLayers size={14} />
          <span className="hide-mobile">Assets</span>
        </button>
      </div>
    </header>
  );
}
