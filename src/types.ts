/**
 * Shared types for the whole app.
 *
 * Design rule: detection code never touches React and never touches the DOM.
 * It takes numbers in and gives numbers out. Everything below is the contract
 * between the vision layer and the UI layer.
 */

export type ExpressionName =
  | 'neutral'
  | 'lipPucker'
  | 'mouthOpen'
  | 'smile'
  | 'eyebrowRaise'
  | 'faceScrunch'
  | 'fingerPoint'
  | 'okSign'
  | 'phoneHold'
  | 'thumbsUp'
  | 'openPalm'
  | 'baybay'
  | 'alikoc';

/** A single normalized landmark as MediaPipe returns it (0..1 across the frame). */
export interface Point {
  x: number;
  y: number;
  z?: number;
}

/**
 * Geometric measurements taken from the face mesh.
 *
 * Everything that describes a *distance* is divided by the interocular
 * distance (the gap between the eye corners), which barely changes when you
 * make faces. That makes the numbers stable whether you sit close to the
 * webcam or lean back.
 */
export interface FaceMetrics {
  /** Cheek-to-cheek width in raw normalized frame units. Used for scale checks. */
  faceWidth: number;
  /** Distance between the outer eye corners. This is the normalization unit. */
  interocular: number;
  /** Mouth corner to mouth corner, / interocular. */
  mouthWidth: number;
  /** Inner lip gap, / mouth width. 0 when lips touch. */
  mouthOpen: number;
  /** Vertical thickness of the closed lips, / interocular. Drops when you press your lips. */
  lipThickness: number;
  /** How much higher the mouth corners sit than the mouth centre, / interocular. */
  cornerLift: number;
  /** Average eyebrow-to-eye distance, / interocular. */
  browHeight: number;
  /** |left brow height - right brow height|, / interocular. */
  browAsymmetry: number;
  /** Average eyelid gap, / interocular. */
  eyeOpenness: number;
  /** |left eye openness - right eye openness|, / interocular. */
  eyeAsymmetry: number;
  /** Roll of the head in degrees. Negative = tilted left. */
  headTilt: number;
  /**
   * How far the head is turned left or right. 0 looking straight at the
   * camera, around 0.35 at a 30 degree turn. Sign follows the direction.
   */
  yawRatio: number;
  /**
   * 1 when facing the camera, falling towards 0 as the head turns away.
   * Detectors use this to discount their own scores when the face is at an
   * angle the landmarks cannot be trusted at.
   */
  frontalness: number;
  /** Nose tip to chin, / interocular. Grows when the jaw drops. */
  noseToChin: number;
}

/** Blendshape name -> score (0..1), straight from MediaPipe. */
export type Blendshapes = Record<string, number>;

/** Measurements taken from one hand. */
export interface HandMetrics {
  /** Wrist to middle-finger MCP. The normalization unit for the hand. */
  handSize: number;
  /** 0 = curled, 1 = fully straight. */
  indexExtended: number;
  middleFolded: number;
  ringFolded: number;
  pinkyFolded: number;
  /** How curled all four fingers are together. 1 = closed fist. */
  grip: number;
  /** Thumb tip to index tip, / hand size. Small means pinching. */
  pinchIndex: number;
  /** Thumb tip to middle tip, / hand size. */
  pinchMiddle: number;
  /** Thumb tip position. */
  thumbTip: Point;
  /** How far the thumb sits above the palm, / hand size. Negative = below. */
  thumbRise: number;
  /** Index fingertip in normalized frame coordinates. */
  indexTip: Point;
  /** Centre of the palm, used for "is the hand near the head" checks. */
  palm: Point;
  /** Direction the index finger points, in degrees. 0 = right, 90 = down. */
  indexAngle: number;
  /** Horizontal fingertip speed, in hand-widths per second. */
  velocity: number;
}

/** Face anchor points the hand detectors need, in the same coordinate space. */
export interface FaceReference {
  /** Midpoint between the outer eye corners. */
  eyes: Point;
  /** Centre of the mouth. */
  mouth: Point;
  /** Outer eye corner distance, the shared unit of scale. */
  interocular: number;
}

/** What every detector returns. Adding a new expression means adding one of these. */
export interface DetectorResult {
  name: ExpressionName;
  /** True when the score cleared this detector's threshold. */
  active: boolean;
  /** 0..1. Comparable across detectors so the engine can rank them. */
  score: number;
  /** Optional intermediate values, shown in the debug panel. */
  debug?: Record<string, number>;
}

/** Neutral-face measurements captured during calibration. */
export interface Baseline {
  metrics: FaceMetrics;
  blend: Blendshapes;
  capturedAt: number;
  samples: number;
}

/** What the engine hands to the UI. */
export interface ReactionState {
  name: ExpressionName;
  score: number;
  /** performance.now() of the moment this reaction was selected. */
  startedAt: number;
  /** True when it came from a test key rather than the camera. */
  simulated: boolean;
}
