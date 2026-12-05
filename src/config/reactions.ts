import type { ExpressionName } from '../types';

/**
 * The one file you edit to change what appears on screen.
 *
 * `images` is a pool; one photo is picked per trigger, which is how 19 photos
 * fit into 13 reactions. Paths live in /public and stay relative, with no
 * leading slash, so the built folder also opens straight off the disk by
 * double-clicking index.html. A missing file falls through to the next in the
 * list, then to a placeholder.
 *
 * `priority` breaks ties when several expressions fire at once, lower wins.
 * `manualOnly` reactions have no detector and only fire from their key.
 */
export interface ReactionConfig {
  name: ExpressionName;
  /** Shown in the big readout bar. */
  label: string;
  images: string[];
  /** Caption shown under the photo when meme mode is on. */
  meme: string;
  priority: number;
  testKey: string;
  manualOnly?: boolean;
}

export const REACTIONS: Record<ExpressionName, ReactionConfig> = {
  okSign: {
    name: 'okSign',
    label: 'OK işareti',
    images: ['reactions/ok-sign.jpg'],
    meme: 'Altını çiziyorum.',
    priority: 1,
    testKey: 'q',
  },
  phoneHold: {
    name: 'phoneHold',
    label: 'Telefon tutma',
    images: ['reactions/phone-hold.jpg'],
    meme: 'Alo, kaleci dışarı çıksın.',
    priority: 2,
    testKey: 'e',
  },
  thumbsUp: {
    name: 'thumbsUp',
    label: 'Başparmak yukarı',
    images: ['reactions/thumbs-up.jpg'],
    meme: 'Bravo. Helal olsun.',
    priority: 3,
    testKey: 'a',
  },
  openPalm: {
    name: 'openPalm',
    label: 'Açık avuç',
    images: [
      'reactions/open-palm-1.jpg',
      'reactions/open-palm-2.jpg',
      'reactions/open-palm-3.jpg',
    ],
    meme: 'Daha ne yapayım.',
    priority: 4,
    testKey: 's',
  },
  fingerPoint: {
    name: 'fingerPoint',
    label: 'İşaret parmağı',
    images: ['reactions/finger-point.jpg'],
    meme: 'Bak şimdi anlatıyorum.',
    priority: 5,
    testKey: '6',
  },
  faceScrunch: {
    name: 'faceScrunch',
    label: 'Surat buruşturma',
    images: ['reactions/face-scrunch.jpg'],
    meme: 'Hocam memnun değil.',
    priority: 6,
    testKey: '5',
  },
  mouthOpen: {
    name: 'mouthOpen',
    label: 'Ağız açma',
    images: ['reactions/mouth-open-1.jpg', 'reactions/mouth-open-2.jpg'],
    meme: 'TERİM MODE ACTIVATED',
    priority: 7,
    testKey: '3',
  },
  lipPucker: {
    name: 'lipPucker',
    label: 'Dudak büzme',
    images: [
      'reactions/lip-pucker-1.jpg',
      'reactions/lip-pucker-2.jpg',
      'reactions/lip-pucker-3.jpg',
    ],
    meme: 'Hocam düşünüyor...',
    priority: 8,
    testKey: '2',
  },
  eyebrowRaise: {
    name: 'eyebrowRaise',
    label: 'Kaş kaldırma',
    images: ['reactions/surprised.jpg'],
    meme: 'Bu ne şimdi?',
    priority: 9,
    testKey: '9',
  },
  smile: {
    name: 'smile',
    label: 'Gülümseme',
    images: ['reactions/smile-1.jpg', 'reactions/smile-2.jpg'],
    meme: '3 puan geldi.',
    priority: 10,
    testKey: '4',
  },
  neutral: {
    name: 'neutral',
    label: 'Sakin',
    images: ['reactions/neutral.jpg'],
    meme: 'Maç henüz başlamadı.',
    priority: 99,
    testKey: '1',
  },

  // No detector watches for these two. One is a goodbye, the other is a man
  // looking at the sky; neither is a face you can pull on command, so they
  // wait on a key instead of a gesture.
  baybay: {
    name: 'baybay',
    label: 'Bay bay',
    images: ['reactions/baybay.jpg'],
    meme: 'Bay bay. Görüşürüz.',
    priority: 100,
    testKey: 'x',
    manualOnly: true,
  },
  // Not Terim, Ali Koç.
  alikoc: {
    name: 'alikoc',
    label: 'Yukarı bakış',
    images: ['reactions/alikoc.jpg'],
    meme: 'Yukarıdan bir açıklama bekleniyor.',
    priority: 101,
    testKey: 'k',
    manualOnly: true,
  },
};

/** Detector evaluation order. Also the tie-break order used by the engine. */
export const PRIORITY_ORDER: ExpressionName[] = Object.values(REACTIONS)
  .sort((a, b) => a.priority - b.priority)
  .map((r) => r.name);

/** The expressions detectors actually compete on. */
export const DETECTABLE: ExpressionName[] = PRIORITY_ORDER.filter(
  (n) => n !== 'neutral' && !REACTIONS[n].manualOnly,
);

/** Reactions that only ever fire from the keyboard. */
export const MANUAL_ONLY: ExpressionName[] = PRIORITY_ORDER.filter((n) => REACTIONS[n].manualOnly);

export const TEST_KEY_MAP: Record<string, ExpressionName> = Object.fromEntries(
  Object.values(REACTIONS).map((r) => [r.testKey, r.name]),
);

/**
 * Picks one photo from a reaction's pool.
 *
 * Seeded by the start time rather than Math.random, otherwise React would
 * reroll the photo on every re-render while you are still looking at it.
 *
 * `avoid` is the index shown last time this reaction fired. Skipping it is
 * what makes a pool feel varied: with two photos a plain random pick repeats
 * half the time, and a repeat reads as the app being stuck rather than as
 * chance. The shift keeps the choice deterministic and can never land back on
 * the avoided index.
 *
 * Returns the pool rotated so the chosen photo is first and the rest stay
 * behind it as fallbacks for a missing file.
 */
export function pickImage(
  name: ExpressionName,
  seed: number,
  avoid?: number,
): { index: number; order: string[] } {
  const pool = REACTIONS[name].images;
  if (pool.length === 1) return { index: 0, order: pool };

  let index = Math.abs(Math.floor(seed)) % pool.length;
  if (avoid !== undefined && index === avoid) {
    const step = Math.abs(Math.floor(seed / 97)) % (pool.length - 1);
    index = (index + 1 + step) % pool.length;
  }
  return { index, order: [...pool.slice(index), ...pool.slice(0, index)] };
}
