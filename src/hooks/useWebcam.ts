import { useEffect, useRef, useState } from 'react';

export interface WebcamState {
  ready: boolean;
  error: string | null;
}

/**
 * Opens the webcam and attaches it to a <video>.
 *
 * The stream is stopped on unmount, which is what turns the camera light off.
 * Nothing here records, buffers or uploads anything. The MediaStream goes
 * straight into the video element and is read frame by frame from there.
 */
export function useWebcam(videoRef: React.RefObject<HTMLVideoElement | null>): WebcamState {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function open() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Bu tarayıcı kamera erişimini desteklemiyor. Chrome, Edge veya Safari deneyin.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setReady(true);
        setError(null);
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError') {
          setError('Kamera izni verilmedi. Adres çubuğundaki kamera simgesinden izin verip sayfayı yenileyin.');
        } else if (name === 'NotFoundError') {
          setError('Kamera bulunamadı. Cihazın bağlı olduğundan emin olun.');
        } else if (name === 'NotReadableError') {
          setError('Kamera başka bir uygulama tarafından kullanılıyor. Zoom, Meet veya OBS açıksa kapatın.');
        } else {
          setError(`Kamera açılamadı: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    void open();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [videoRef]);

  return { ready, error };
}
