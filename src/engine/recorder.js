/**
 * Canvas + Web Audio MediaRecorder export helper.
 * Picks the best browser-supported MIME type cleanly (VP9/VP8 WebM or MP4 when supported).
 */

export function getSupportedMimeTypes() {
  if (typeof MediaRecorder === 'undefined') return [];
  const candidates = [
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9 + Opus)' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM (VP8 + Opus)' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM (Default)' },
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264 + AAC)' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4 (Default)' }
  ];
  return candidates.filter((c) => MediaRecorder.isTypeSupported?.(c.mime));
}

export function createCanvasRecorder({
  canvas,
  audioTrack = null,
  fps = 30,
  videoBitsPerSecond = 8_000_000,
  mimeType = null,
  onStop = () => {},
  onError = () => {}
}) {
  if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    throw new Error('MediaRecorder canvas export is not supported in this browser.');
  }

  const stream = canvas.captureStream(fps);
  if (audioTrack) {
    stream.addTrack(audioTrack);
  }

  const supported = getSupportedMimeTypes();
  const chosen =
    (mimeType && supported.find((s) => s.mime === mimeType)) ||
    supported[0] || { mime: '', ext: 'webm', label: 'WebM' };

  const options = { videoBitsPerSecond };
  if (chosen.mime) {
    options.mimeType = chosen.mime;
  }

  const chunks = [];
  const recorder = new MediaRecorder(stream, options);

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: chosen.mime || 'video/webm' });
    const url = URL.createObjectURL(blob);
    onStop({ blob, url, ext: chosen.ext, mime: chosen.mime || 'video/webm' });
  };

  recorder.onerror = (err) => {
    onError(err?.error || new Error('Recording failed.'));
  };

  recorder.start(250);

  return {
    mime: chosen,
    stop: () => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    }
  };
}
