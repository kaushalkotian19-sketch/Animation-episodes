/**
 * Smart Asset Manager:
 * - Loads painted PNGs and audio files from public/episodes/ep01/
 * - Silently flags missing files as 'fallback' (no broken images in UI)
 * - Supports live drag-and-drop Object URL overrides per slot or batch auto-match
 */

export class AssetManager {
  constructor(onChange = () => {}) {
    this.onChange = onChange;
    this.manifest = [];
    this.status = new Map(); // relPath -> 'pending' | 'loaded' | 'custom' | 'fallback'
    this.images = new Map(); // relPath -> HTMLImageElement (only if loaded/custom)
    this.objectUrls = new Map(); // relPath -> string (for custom overrides)
    this.audioBlobs = new Map(); // relPath -> { url, isCustom, file? }
    this.customNames = new Map(); // relPath -> original dropped filename
    this.version = 0;
  }

  emit() {
    this.version += 1;
    this.onChange(this.getSnapshot());
  }

  getSnapshot() {
    const entries = {};
    for (const item of this.manifest) {
      entries[item.relPath] = {
        status: this.status.get(item.relPath) || 'fallback',
        previewUrl:
          item.kind === 'image'
            ? this.objectUrls.get(item.relPath) ||
              (this.status.get(item.relPath) === 'loaded' ? item.url : null)
            : null,
        audioUrl:
          item.kind === 'audio'
            ? this.objectUrls.get(item.relPath) ||
              (this.status.get(item.relPath) === 'loaded' ? item.url : null)
            : null,
        customName: this.customNames.get(item.relPath) || null
      };
    }
    return { version: this.version, entries };
  }

  async loadManifest(manifest, audioEngine = null) {
    this.manifest = manifest;
    const tasks = manifest.map(async (item) => {
      // Keep user drag-and-drop override intact if already replaced
      if (this.status.get(item.relPath) === 'custom') return;
      this.status.set(item.relPath, 'fallback');

      if (item.kind === 'image') {
        await this.probeImage(item.relPath, item.url);
      } else if (item.kind === 'audio') {
        await this.probeAudio(item.relPath, item.url, audioEngine);
      }
    });

    await Promise.allSettled(tasks);
    this.emit();
  }

  probeImage(relPath, url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (this.status.get(relPath) !== 'custom') {
          this.images.set(relPath, img);
          this.status.set(relPath, 'loaded');
        }
        resolve(true);
      };
      img.onerror = () => {
        if (this.status.get(relPath) !== 'custom') {
          this.images.delete(relPath);
          this.status.set(relPath, 'fallback');
        }
        resolve(false);
      };
      img.src = url;
    });
  }

  async probeAudio(relPath, url, audioEngine) {
    try {
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) {
        this.status.set(relPath, 'fallback');
        return false;
      }
      // Guard against SPA fallback returning index.html with 200 OK
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        this.status.set(relPath, 'fallback');
        return false;
      }
      const arrayBuf = await res.arrayBuffer();
      if (audioEngine) {
        await audioEngine.registerBuffer(relPath, arrayBuf);
      }
      this.audioBlobs.set(relPath, { url, isCustom: false });
      if (this.status.get(relPath) !== 'custom') {
        this.status.set(relPath, 'loaded');
      }
      return true;
    } catch {
      this.status.set(relPath, 'fallback');
      return false;
    }
  }

  getImage(relPath) {
    if (!relPath) return null;
    const status = this.status.get(relPath);
    if (status === 'loaded' || status === 'custom') {
      return this.images.get(relPath) || null;
    }
    return null;
  }

  getStatus(relPath) {
    return this.status.get(relPath) || 'fallback';
  }

  /**
   * Assign a dropped/selected File directly into a specific asset slot via Object URL.
   */
  async replaceAsset(relPath, file, audioEngine = null) {
    if (!relPath || !file) return false;
    const item = this.manifest.find((m) => m.relPath === relPath);
    if (!item) return false;

    const prevUrl = this.objectUrls.get(relPath);
    if (prevUrl) URL.revokeObjectURL(prevUrl);

    const objectUrl = URL.createObjectURL(file);
    this.objectUrls.set(relPath, objectUrl);
    this.customNames.set(relPath, file.name);

    if (item.kind === 'image') {
      const ok = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(relPath, img);
          this.status.set(relPath, 'custom');
          resolve(true);
        };
        img.onerror = () => resolve(false);
        img.src = objectUrl;
      });
      this.emit();
      return ok;
    }

    if (item.kind === 'audio') {
      try {
        const buf = await file.arrayBuffer();
        if (audioEngine) {
          await audioEngine.registerBuffer(relPath, buf);
        }
        this.audioBlobs.set(relPath, { url: objectUrl, isCustom: true, file });
        this.status.set(relPath, 'custom');
        this.emit();
        return true;
      } catch {
        this.emit();
        return false;
      }
    }

    return false;
  }

  /**
   * Smart batch drag-and-drop matcher:
   * Matches dropped files by exact filename, stem match, or normalized slot tokens.
   */
  async matchAndReplaceBatch(files, audioEngine = null) {
    const matched = [];
    const unmatched = [];

    for (const file of Array.from(files)) {
      const lowerName = file.name.toLowerCase();
      const stem = lowerName.replace(/\.[^.]+$/, '');
      const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lowerName);
      const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(lowerName);

      const candidates = this.manifest.filter((m) =>
        isImage ? m.kind === 'image' : isAudio ? m.kind === 'audio' : false
      );

      let target =
        candidates.find((c) => c.filename.toLowerCase() === lowerName) ||
        candidates.find((c) => c.filename.toLowerCase().replace(/\.[^.]+$/, '') === stem) ||
        candidates.find((c) => {
          const cStem = c.filename.toLowerCase().replace(/\.[^.]+$/, '');
          return stem.includes(cStem) || cStem.includes(stem);
        });

      if (target) {
        const ok = await this.replaceAsset(target.relPath, file, audioEngine);
        if (ok) {
          matched.push({ file: file.name, slot: target.relPath });
        } else {
          unmatched.push(file.name);
        }
      } else {
        unmatched.push(file.name);
      }
    }

    return { matched, unmatched };
  }

  /**
   * Reset a single overridden slot back to disk asset (if present) or silhouette fallback.
   */
  async resetAsset(relPath, audioEngine = null) {
    const item = this.manifest.find((m) => m.relPath === relPath);
    if (!item) return;

    const prevUrl = this.objectUrls.get(relPath);
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
      this.objectUrls.delete(relPath);
    }
    this.customNames.delete(relPath);
    this.images.delete(relPath);
    this.status.set(relPath, 'fallback');

    if (item.kind === 'image') {
      await this.probeImage(relPath, item.url);
    } else if (item.kind === 'audio') {
      if (audioEngine) audioEngine.removeBuffer(relPath);
      await this.probeAudio(relPath, item.url, audioEngine);
    }
    this.emit();
  }

  dispose() {
    for (const url of this.objectUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.objectUrls.clear();
  }
}
