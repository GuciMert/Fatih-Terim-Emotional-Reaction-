/**
 * Every tunable number lives here. Nothing else hard-codes a threshold.
 *
 * The debug panel edits a copy of this at runtime, so find your values with
 * the sliders and paste them back here as the new defaults.
 */

export interface Thresholds {
  // --- Detector trigger points (score must exceed these) ---
  lipPucker: number;
  mouthOpen: number;
  smile: number;
  eyebrowRaise: number;
  faceScrunch: number;
  fingerPoint: number;
  okSign: number;
  phoneHold: number;
  thumbsUp: number;
  openPalm: number;

  // --- Stability ---
  /** How many consecutive frames an expression must win before it is shown. */
  detectionFrames: number;
  /** Minimum gap between two reaction switches. */
  cooldownMs: number;
  /** How long a reaction stays on screen before neutral can take over again. */
  holdMs: number;

  // --- Smoothing ---
  /** Exponential moving average weight for the newest sample. Lower = smoother. */
  smoothingAlpha: number;

  // --- Hybrid weighting ---
  /**
   * Blendshapes versus our own landmark geometry. 1 = blendshapes only,
   * 0 = geometry only. Blendshapes hold up better across different faces,
   * geometry reacts faster and respects your calibration.
   */
  blendshapeWeight: number;

  // --- Performance ---
  /** Face inference rate. The webcam still previews at its native rate. */
  faceFps: number;
  /** Hand inference rate. Cheaper to run this slower than the face. */
  handFps: number;
}

export const DEFAULT_THRESHOLDS: Thresholds = {
  lipPucker: 0.45,
  mouthOpen: 0.42,
  smile: 0.4,
  eyebrowRaise: 0.4,
  faceScrunch: 0.45,
  fingerPoint: 0.55,
  okSign: 0.5,
  phoneHold: 0.5,
  thumbsUp: 0.5,
  openPalm: 0.55,

  detectionFrames: 4,
  cooldownMs: 800,
  holdMs: 1400,

  smoothingAlpha: 0.3,

  blendshapeWeight: 0.6,

  faceFps: 30,
  handFps: 15,
};

/** Slider definitions for the debug panel. Add a row here to expose a new knob. */
export interface SliderSpec {
  key: keyof Thresholds;
  label: string;
  min: number;
  max: number;
  step: number;
  /** Shown under the label so you remember what raising it does. */
  hint: string;
}

export const THRESHOLD_SLIDERS: SliderSpec[] = [
  { key: 'lipPucker', label: 'Dudak büzme', min: 0, max: 1, step: 0.01, hint: 'Yükselt: daha zor tetiklenir' },
  { key: 'mouthOpen', label: 'Ağız açma', min: 0, max: 1, step: 0.01, hint: 'Çene ne kadar düşmeli' },
  { key: 'smile', label: 'Gülümseme', min: 0, max: 1, step: 0.01, hint: 'Ağız köşeleri ne kadar yükselmeli' },
  { key: 'eyebrowRaise', label: 'Kaş kaldırma', min: 0, max: 1, step: 0.01, hint: 'Kalibrasyona göre kaş yüksekliği' },
  { key: 'faceScrunch', label: 'Surat buruşturma', min: 0, max: 1, step: 0.01, hint: 'Birleşik skor eşiği' },
  { key: 'fingerPoint', label: 'İşaret parmağı', min: 0, max: 1, step: 0.01, hint: 'Parmak ne kadar düz olmalı' },
  { key: 'okSign', label: 'OK işareti', min: 0, max: 1, step: 0.01, hint: 'Başparmak-işaret teması + diğerleri açık' },
  { key: 'phoneHold', label: 'Telefon tutma', min: 0, max: 1, step: 0.01, hint: 'Elin yüze yakınlığı + kavrama' },
  { key: 'thumbsUp', label: 'Başparmak yukarı', min: 0, max: 1, step: 0.01, hint: 'Yumruk + başparmağın yüksekliği' },
  { key: 'openPalm', label: 'Açık avuç', min: 0, max: 1, step: 0.01, hint: 'Beş parmak da açık olmalı' },
  { key: 'blendshapeWeight', label: 'Blendshape ağırlığı', min: 0, max: 1, step: 0.05, hint: '0 = sadece geometri, 1 = sadece blendshape' },
  { key: 'smoothingAlpha', label: 'Yumuşatma (alpha)', min: 0.05, max: 1, step: 0.01, hint: 'Düşük = daha sakin, yüksek = daha hızlı' },
  { key: 'detectionFrames', label: 'Gereken kare sayısı', min: 1, max: 20, step: 1, hint: 'Kaç kare üst üste görülmeli' },
  { key: 'cooldownMs', label: 'Bekleme süresi (ms)', min: 0, max: 3000, step: 50, hint: 'İki tepki arasındaki minimum boşluk' },
  { key: 'holdMs', label: 'Ekranda kalma (ms)', min: 300, max: 4000, step: 50, hint: 'Fotoğraf ne kadar asılı kalsın' },
];
