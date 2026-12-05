import type { Baseline } from '../types';

interface Props {
  baseline: Baseline | null;
  calibrating: boolean;
  progress: number;
  onCalibrate: () => void;
  onReset: () => void;
  faceDetected: boolean;
}

/**
 * Calibration is what makes the detectors work on YOUR face rather than an
 * average one, so this panel sits in the main flow rather than hiding in debug.
 */
export function CalibrationPanel({
  baseline,
  calibrating,
  progress,
  onCalibrate,
  onReset,
  faceDetected,
}: Props) {
  return (
    <section className="calibration">
      <div className="calibration-copy">
        <h2>Kalibrasyon</h2>
        <p>
          {calibrating
            ? 'Doğal ifadenizle kameraya bakın. Ölçüm sürüyor.'
            : baseline
              ? `Nötr yüzünüz kayıtlı (${baseline.samples} kare). İfadeler bu ölçüye göre değerlendiriliyor.`
              : 'Henüz kalibrasyon yok. Genel ortalamalar kullanılıyor, kendi yüzünüzü ölçerseniz çok daha isabetli çalışır.'}
        </p>
      </div>

      <div className="calibration-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={onCalibrate}
          disabled={calibrating || !faceDetected}
        >
          {calibrating ? 'Ölçülüyor…' : baseline ? 'Yeniden kalibre et' : 'Kalibre et'}
        </button>
        {baseline && !calibrating && (
          <button type="button" className="btn" onClick={onReset}>
            Sıfırla
          </button>
        )}
      </div>

      {calibrating && (
        <div className="calibration-progress" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}

      {!faceDetected && !calibrating && (
        <p className="calibration-hint">Kalibrasyon için önce yüzünüzün görünmesi gerekiyor.</p>
      )}
    </section>
  );
}
