import { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { DELEGATE, HAND_MODEL, WASM_PATH } from '../config/models';
import { failureReason, type LandmarkerState } from './useFaceTracking';

/**
 * Loads the MediaPipe hand landmarker.
 *
 * Detection confidence is deliberately a little low (0.4). Pointing at your own
 * webcam usually means a partly foreshortened hand with fingers overlapping,
 * which the model finds harder than a flat open palm; the gesture detectors do
 * their own sanity checking afterwards anyway.
 */
export function useHandTracking(enabled: boolean): LandmarkerState<HandLandmarker> {
  const instance = useRef<HandLandmarker | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    async function load() {
      try {
        const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
        const landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: HAND_MODEL, delegate: DELEGATE },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.4,
          minHandPresenceConfidence: 0.4,
          minTrackingConfidence: 0.4,
        });
        if (cancelled) {
          landmarker.close();
          return;
        }
        instance.current = landmarker;
        setReady(true);
      } catch (err) {
        setError(
          `El modeli yüklenemedi${failureReason(err)}. ` +
            'Yüz algılama çalışmaya devam eder.',
        );
      }
    }

    void load();

    return () => {
      cancelled = true;
      instance.current?.close();
      instance.current = null;
      setReady(false);
    };
  }, [enabled]);

  return { instance, ready, error };
}
