import type { RefObject } from 'react';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  overlayRef: RefObject<HTMLCanvasElement | null>;
  error: string | null;
  loading: boolean;
  loadingLabel: string;
  compact: boolean;
}

/**
 * Webcam preview plus the debug overlay canvas.
 *
 * Both are mirrored in CSS so your hand moves the way you expect. The
 * detectors still get unmirrored coordinates.
 */
export function CameraView({ videoRef, overlayRef, error, loading, loadingLabel, compact }: Props) {
  return (
    <div className={compact ? 'camera camera-compact' : 'camera'}>
      <div className="camera-frame">
        <video ref={videoRef} className="camera-video" playsInline muted autoPlay />
        <canvas ref={overlayRef} className="camera-overlay" />

        {loading && !error && (
          <div className="camera-veil">
            <span className="spinner" aria-hidden="true" />
            <p>{loadingLabel}</p>
          </div>
        )}

        {error && (
          <div className="camera-veil camera-veil-error" role="alert">
            <p>{error}</p>
          </div>
        )}
      </div>

      {!compact && (
        <p className="privacy">
          Görüntü işleme tarayıcınızın içinde yapılır. Hiçbir kare kaydedilmez, hiçbir yere gönderilmez.
        </p>
      )}
    </div>
  );
}
