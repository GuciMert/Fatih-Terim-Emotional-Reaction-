import { DETECTABLE, REACTIONS } from '../config/reactions';
import { DEFAULT_THRESHOLDS, THRESHOLD_SLIDERS, type Thresholds } from '../config/thresholds';
import type { ExpressionName } from '../types';
import type { VisionState } from '../hooks/useExpressionDetector';

interface Props {
  vision: VisionState;
  thresholds: Thresholds;
  onChange: (key: keyof Thresholds, value: number) => void;
  onReset: () => void;
  activeName: ExpressionName;
}

const fmt = (n: number): string => (Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(3));

/**
 * Live scores on the left, the knobs that produce them on the right.
 *
 * Sliders write into the threshold object the loop reads every frame, so
 * changes land immediately. Once you like the numbers, copy them into
 * config/thresholds.ts.
 */
export function DebugPanel({ vision, thresholds, onChange, onReset, activeName }: Props) {
  const metrics = vision.metrics;

  return (
    <section className="debug">
      <div className="debug-col">
        <h3>Skorlar</h3>
        <ul className="score-list">
          {DETECTABLE.map((name) => {
            const score = vision.scores[name] ?? 0;
            const threshold = thresholds[name as keyof Thresholds] as number;
            const over = score >= threshold;
            return (
              <li key={name} className={name === activeName ? 'score active' : 'score'}>
                <span className="score-name">{REACTIONS[name].label}</span>
                <span className="score-track">
                  <span
                    className={over ? 'score-fill over' : 'score-fill'}
                    style={{ width: `${Math.min(100, score * 100)}%` }}
                  />
                  <span className="score-threshold" style={{ left: `${threshold * 100}%` }} />
                </span>
                <span className="score-number">{score.toFixed(2)}</span>
              </li>
            );
          })}
        </ul>
        <p className="debug-note">
          İnce çizgi eşik değeridir. Dolgu çizgiyi geçince o ifade aday olur; {thresholds.detectionFrames} kare
          üst üste kazanırsa ekrana gelir. Kararlılık sayacı: {vision.stability}
        </p>
      </div>

      <div className="debug-col">
        <h3>Eşikler</h3>
        <div className="sliders">
          {THRESHOLD_SLIDERS.map((s) => (
            <label key={s.key} className="slider">
              <span className="slider-head">
                <span>{s.label}</span>
                <output>{s.step < 1 ? thresholds[s.key].toFixed(2) : thresholds[s.key]}</output>
              </span>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={thresholds[s.key]}
                onChange={(e) => onChange(s.key, Number(e.target.value))}
              />
              <span className="slider-hint">{s.hint}</span>
            </label>
          ))}
        </div>
        <button type="button" className="btn" onClick={onReset}>
          Varsayılanlara dön
        </button>
      </div>

      <div className="debug-col">
        <h3>Ölçümler</h3>
        {metrics ? (
          <dl className="measure">
            <div><dt>Ağız genişliği</dt><dd>{fmt(metrics.mouthWidth)}</dd></div>
            <div><dt>Ağız açıklığı</dt><dd>{fmt(metrics.mouthOpen)}</dd></div>
            <div><dt>Dudak kalınlığı</dt><dd>{fmt(metrics.lipThickness)}</dd></div>
            <div><dt>Köşe yükselmesi</dt><dd>{fmt(metrics.cornerLift)}</dd></div>
            <div><dt>Kaş yüksekliği</dt><dd>{fmt(metrics.browHeight)}</dd></div>
            <div><dt>Kaş asimetrisi</dt><dd>{fmt(metrics.browAsymmetry)}</dd></div>
            <div><dt>Göz açıklığı</dt><dd>{fmt(metrics.eyeOpenness)}</dd></div>
            <div><dt>Kafa eğimi</dt><dd>{metrics.headTilt.toFixed(1)}°</dd></div>
            <div><dt>Kafa dönüşü</dt><dd>{fmt(metrics.yawRatio)}</dd></div>
            <div>
              <dt>Kameraya bakış</dt>
              <dd className={metrics.frontalness > 0.7 ? 'good' : 'weak'}>
                {Math.round(metrics.frontalness * 100)}%
              </dd>
            </div>
            <div><dt>Burun–çene</dt><dd>{fmt(metrics.noseToChin)}</dd></div>
          </dl>
        ) : (
          <p className="debug-note">Yüz görünmüyor.</p>
        )}

        <h3>El</h3>
        {vision.hand ? (
          <dl className="measure">
            <div><dt>İşaret parmağı açıklığı</dt><dd>{fmt(vision.hand.indexExtended)}</dd></div>
            <div><dt>Orta / yüzük / serçe</dt>
              <dd>
                {fmt(vision.hand.middleFolded)} · {fmt(vision.hand.ringFolded)} · {fmt(vision.hand.pinkyFolded)}
              </dd>
            </div>
            <div><dt>Parmak açısı</dt><dd>{vision.hand.indexAngle.toFixed(0)}°</dd></div>
            <div><dt>Yatay hız</dt><dd>{fmt(vision.hand.velocity)}</dd></div>
          </dl>
        ) : (
          <p className="debug-note">El görünmüyor.</p>
        )}
      </div>
    </section>
  );
}

export const isDefault = (t: Thresholds): boolean =>
  (Object.keys(DEFAULT_THRESHOLDS) as Array<keyof Thresholds>).every((k) => t[k] === DEFAULT_THRESHOLDS[k]);
