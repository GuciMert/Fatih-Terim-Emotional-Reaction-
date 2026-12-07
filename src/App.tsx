import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CameraView } from './components/CameraView';
import { ReactionDisplay } from './components/ReactionDisplay';
import { StatusBar } from './components/StatusBar';
import { DebugPanel } from './components/DebugPanel';
import { CalibrationPanel } from './components/CalibrationPanel';
import { useWebcam } from './hooks/useWebcam';
import { useFaceTracking } from './hooks/useFaceTracking';
import { useHandTracking } from './hooks/useHandTracking';
import { useExpressionDetector } from './hooks/useExpressionDetector';
import { useKeyboardShortcuts, type ShortcutMap } from './hooks/useKeyboardShortcuts';
import { DEFAULT_THRESHOLDS, type Thresholds } from './config/thresholds';
import { MANUAL_ONLY, REACTIONS, TEST_KEY_MAP } from './config/reactions';
import type { OverlayMode } from './utils/drawing';

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);

  const [thresholds, setThresholds] = useState<Thresholds>(DEFAULT_THRESHOLDS);
  const [debug, setDebug] = useState(false);
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('features');
  const [memeMode, setMemeMode] = useState(true);
  const [testMode, setTestMode] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const webcam = useWebcam(videoRef);
  const face = useFaceTracking();
  const hand = useHandTracking(true);

  const detector = useExpressionDetector({
    videoRef,
    overlayRef,
    faceLandmarker: face.instance,
    handLandmarker: hand.instance,
    thresholds,
    active: webcam.ready && face.ready,
    debug,
    overlayMode: debug ? overlayMode : 'off',
  });

  const { vision, reaction, simulate, resetReaction, startCalibration, resetCalibration } = detector;

  const setThreshold = useCallback((key: keyof Thresholds, value: number) => {
    setThresholds((prev) => ({ ...prev, [key]: value }));
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const shortcuts = useMemo<ShortcutMap>(() => {
    const map: ShortcutMap = {
      d: () => setDebug((v) => !v),
      c: startCalibration,
      m: () => setMemeMode((v) => !v),
      r: resetReaction,
      f: toggleFullscreen,
      t: () => setTestMode((v) => !v),
      g: () => setOverlayMode((m) => (m === 'features' ? 'mesh' : 'features')),
    };
    // Manual-only reactions have no detector watching for them, so their key is
    // the only way they ever reach the screen. They stay bound whether or not
    // test mode is on. Otherwise two photos in the pool are unreachable during
    // normal use, which is exactly when you want to hit them.
    for (const name of MANUAL_ONLY) {
      map[REACTIONS[name].testKey] = () => simulate(name);
    }

    if (testMode) {
      for (const [key, name] of Object.entries(TEST_KEY_MAP)) {
        map[key] = () => simulate(name);
      }
    }
    return map;
  }, [startCalibration, resetReaction, toggleFullscreen, testMode, simulate]);

  useKeyboardShortcuts(shortcuts);

  const loading = !webcam.ready || !face.ready;
  const loadingLabel = !webcam.ready ? 'Kamera açılıyor…' : 'Yüz modeli yükleniyor…';
  const blockingError = webcam.error ?? face.error;

  return (
    <div ref={shellRef} className={fullscreen ? 'shell shell-fullscreen' : 'shell'}>
      <header className="masthead">
        <div className="masthead-title">
          <h1>Fatih Terim Reaction Cam</h1>
          <p>Suratını yap, hoca cevap versin</p>
        </div>

        <nav className="toggles" aria-label="Ayarlar">
          <button
            type="button"
            className={debug ? 'chip chip-on' : 'chip'}
            onClick={() => setDebug((v) => !v)}
            aria-pressed={debug}
          >
            Hata ayıklama <kbd>D</kbd>
          </button>
          <button
            type="button"
            className={memeMode ? 'chip chip-on' : 'chip'}
            onClick={() => setMemeMode((v) => !v)}
            aria-pressed={memeMode}
          >
            Meme modu <kbd>M</kbd>
          </button>
          <button
            type="button"
            className={testMode ? 'chip chip-on' : 'chip'}
            onClick={() => setTestMode((v) => !v)}
            aria-pressed={testMode}
          >
            Test modu <kbd>T</kbd>
          </button>
          <button
            type="button"
            className={debug && overlayMode === 'mesh' ? 'chip chip-on' : 'chip'}
            onClick={() => setOverlayMode((m) => (m === 'features' ? 'mesh' : 'features'))}
            aria-pressed={overlayMode === 'mesh'}
            disabled={!debug}
            title={debug ? undefined : 'Önce hata ayıklamayı açın'}
          >
            Yüz örgüsü <kbd>G</kbd>
          </button>
          <button type="button" className="chip" onClick={toggleFullscreen}>
            Tam ekran <kbd>F</kbd>
          </button>
        </nav>
      </header>

      <main className="stage">
        <CameraView
          videoRef={videoRef}
          overlayRef={overlayRef}
          error={blockingError}
          loading={loading}
          loadingLabel={loadingLabel}
          compact={fullscreen}
        />
        <ReactionDisplay reaction={reaction} memeMode={memeMode} />
      </main>

      <StatusBar reaction={reaction} vision={vision} />

      {!fullscreen && (
        <>
          <CalibrationPanel
            baseline={detector.baseline}
            calibrating={detector.calibrating}
            progress={detector.calibrationProgress}
            onCalibrate={startCalibration}
            onReset={resetCalibration}
            faceDetected={vision.faceDetected}
          />

          {testMode && (
            <section className="testbar">
              <h2>Test modu</h2>
              <p>Kamera olmadan görsellerin doğru geldiğini kontrol edin.</p>
              <ul>
                {Object.entries(TEST_KEY_MAP).map(([key, name]) => (
                  <li key={key}>
                    <button type="button" className="chip" onClick={() => simulate(name)}>
                      <kbd>{key.toUpperCase()}</kbd> {REACTIONS[name].label}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {debug && (
            <DebugPanel
              vision={vision}
              thresholds={thresholds}
              onChange={setThreshold}
              onReset={() => setThresholds(DEFAULT_THRESHOLDS)}
              activeName={reaction.name}
            />
          )}

          <footer className="footer">
            <p>
              Kısayollar: <kbd>D</kbd> hata ayıklama · <kbd>C</kbd> kalibrasyon · <kbd>M</kbd> meme ·{' '}
              <kbd>R</kbd> sıfırla · <kbd>F</kbd> tam ekran · <kbd>T</kbd> test · <kbd>G</kbd> yüz örgüsü
            </p>
            <p>
              Elle tetiklenenler:{' '}
              {MANUAL_ONLY.map((name, i) => (
                <span key={name}>
                  {i > 0 && ' · '}
                  <kbd>{REACTIONS[name].testKey.toUpperCase()}</kbd> {REACTIONS[name].label}
                </span>
              ))}
            </p>
            {hand.error && <p className="footer-warn">{hand.error}</p>}
          </footer>
        </>
      )}
    </div>
  );
}
