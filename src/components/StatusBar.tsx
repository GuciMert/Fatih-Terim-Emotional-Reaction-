import { REACTIONS } from '../config/reactions';
import type { ReactionState } from '../types';
import type { VisionState } from '../hooks/useExpressionDetector';

interface Props {
  reaction: ReactionState;
  vision: VisionState;
}

/**
 * The board. Reads like a stadium substitution display: what was detected, how
 * strongly, and whether the two trackers can see anything at all.
 */
export function StatusBar({ reaction, vision }: Props) {
  const config = REACTIONS[reaction.name];
  const percent = Math.round(reaction.score * 100);

  // board-live turns the readout amber only while something is actually
  // detected, so the colour is a signal and not decoration.
  const live = reaction.name !== 'neutral';

  return (
    <section className={live ? 'board board-live' : 'board'} aria-live="polite">
      <div className="board-main">
        <span className="board-eyebrow">Algılanan</span>
        <strong className="board-value">{config.label}</strong>
        {reaction.simulated && <span className="board-tag">test</span>}
      </div>

      <div className="board-meter">
        <div className="meter-track">
          <div className="meter-fill" style={{ width: `${percent}%` }} />
        </div>
        <span className="meter-number">{percent}%</span>
      </div>

      <dl className="board-stats">
        <div>
          <dt>Kare/sn</dt>
          <dd>{vision.fps.toFixed(0)}</dd>
        </div>
        <div>
          <dt>Yüz</dt>
          <dd className={vision.faceDetected ? 'on' : 'off'}>
            {vision.faceDetected ? 'var' : 'yok'}
          </dd>
        </div>
        <div>
          <dt>El</dt>
          <dd className={vision.handDetected ? 'on' : 'off'}>
            {vision.handDetected ? 'var' : 'yok'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
