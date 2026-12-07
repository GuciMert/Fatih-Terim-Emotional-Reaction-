import type { DetectorResult, ExpressionName } from '../types';
import { frontalnessFrom, type FaceContext, type HandContext } from './context';
import { detectLipPucker } from './lipPucker';
import { detectMouthOpen } from './mouthOpen';
import { detectSmile } from './smile';
import { detectEyebrowRaise } from './eyebrowRaise';
import { detectFaceScrunch } from './faceScrunch';
import { detectFingerPoint } from './fingerPoint';
import { detectOkSign } from './okSign';
import { detectPhoneHold } from './phoneHold';
import { detectThumbsUp } from './thumbsUp';
import { detectOpenPalm } from './openPalm';

const FACE_DETECTORS = [
  detectFaceScrunch,
  detectMouthOpen,
  detectLipPucker,
  detectEyebrowRaise,
  detectSmile,
];

const HAND_DETECTORS = [
  detectFingerPoint,
  detectOkSign,
  detectPhoneHold,
  detectThumbsUp,
  detectOpenPalm,
];

/**
 * Runs every detector for one frame.
 *
 * Face and hand detectors both read landmarks and return a score each; the
 * engine does the ranking. Adding an expression is three steps: write the
 * detector, add it to a list here, add an entry to config/reactions.ts.
 * Nothing else needs to change.
 */
export class DetectorSuite {
  runFace(ctx: FaceContext): DetectorResult[] {
    // Measured against the calibrated neutral, not against an idealised face
    // pointing straight down the lens. See frontalnessFrom.
    const frontalness = frontalnessFrom(ctx);

    // A turned head is a cross-cutting problem, so it is handled once here
    // rather than repeated in five detectors.
    const gate = 0.55 + 0.45 * frontalness;

    return FACE_DETECTORS.map((fn) => {
      const r = fn(ctx);
      const raw = r.score * gate;
      // A NaN score silently answers false to every comparison, so the app
      // looks alive and detects nothing. Treat it as zero and move on.
      const score = Number.isFinite(raw) ? raw : 0;
      return {
        ...r,
        score,
        active: score >= (ctx.th[r.name as keyof typeof ctx.th] as number),
        debug: { ...r.debug, frontalness, gate },
      };
    });
  }

  runHand(ctx: HandContext): DetectorResult[] {
    return HAND_DETECTORS.map((fn) => fn(ctx));
  }

  /** Call when no hand is visible: zeroes every gesture. */
  handLost(): DetectorResult[] {
    const names: ExpressionName[] = [
      'fingerPoint', 'okSign', 'phoneHold', 'thumbsUp', 'openPalm',
    ];
    return names.map((name) => ({ name, active: false, score: 0 }));
  }

  reset(): void {
    // Nothing is carried between frames any more. Kept so the callers that
    // reset on a lost hand or a new session do not need to know that.
  }
}

export const emptyScores = (): Record<ExpressionName, number> => ({
  neutral: 0,
  lipPucker: 0,
  mouthOpen: 0,
  smile: 0,
  eyebrowRaise: 0,
  faceScrunch: 0,
  fingerPoint: 0,
  okSign: 0,
  phoneHold: 0,
  thumbsUp: 0,
  openPalm: 0,
  baybay: 0,
  alikoc: 0,
});

export type { FaceContext, HandContext };
