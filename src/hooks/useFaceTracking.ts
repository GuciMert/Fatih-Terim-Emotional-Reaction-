import { useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { DELEGATE, FACE_MODEL, WASM_PATH } from '../config/models';

export interface LandmarkerState<T> {
  instance: React.RefObject<T | null>;
  ready: boolean;
  error: string | null;
}

/**
 * A reason worth showing the user, or ''.
 *
 * MediaPipe rejects with a DOM Event when a fetch fails, and String(Event) is
 * the literal text "[object Event]". That told the user nothing except that
 * something had gone wrong inside the app.
 */
export function failureReason(err: unknown): string {
  if (err instanceof Error && err.message) return ` (${err.message})`;
  return '';
}

/**
 * Loads the MediaPipe face landmarker once and keeps it in a ref.
 *
 * `outputFaceBlendshapes` is the important flag: it makes the model return 52
 * muscle-movement scores alongside the 478 landmark points, at basically no
 * extra cost since they come from the same inference pass.
 *
 * numFaces is 1 on purpose. This is a reaction cam, not a crowd analyser, and
 * one face is meaningfully faster.
 */
export function useFaceTracking(): LandmarkerState<FaceLandmarker> {
  const instance = useRef<FaceLandmarker | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
        const landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: DELEGATE },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false,
        });
        if (cancelled) {
          landmarker.close();
          return;
        }
        instance.current = landmarker;
        setReady(true);
      } catch (err) {
        setError(
          `Yüz modeli yüklenemedi${failureReason(err)}. ` +
            'İnternet bağlantınızı kontrol edin veya src/config/models.ts içinden yerel dosyalara geçin.',
        );
      }
    }

    void load();

    return () => {
      cancelled = true;
      instance.current?.close();
      instance.current = null;
    };
  }, []);

  return { instance, ready, error };
}
