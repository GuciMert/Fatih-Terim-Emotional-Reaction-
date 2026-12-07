/**
 * Where the MediaPipe runtime and model files come from.
 *
 * Default is Google's CDN, so `npm install && npm run dev` just works.
 *
 * To run offline, download the two .task files and the wasm folder,
 * drop them in /public, and change the paths to:
 *   WASM_PATH  = '/mediapipe/wasm'
 *   FACE_MODEL = '/mediapipe/face_landmarker.task'
 *   HAND_MODEL = '/mediapipe/hand_landmarker.task'
 * The wasm folder is inside node_modules/@mediapipe/tasks-vision/wasm.
 */

export const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm';

export const FACE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export const HAND_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** GPU is much faster but falls back to CPU automatically if it fails. */
export const DELEGATE: 'GPU' | 'CPU' = 'GPU';
