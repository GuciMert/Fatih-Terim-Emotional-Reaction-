import { useEffect, useMemo, useRef, useState } from 'react';
import { REACTIONS, pickImage } from '../config/reactions';
import type { ExpressionName, ReactionState } from '../types';

interface Props {
  reaction: ReactionState;
  memeMode: boolean;
}

/**
 * Shows the reaction photo.
 *
 * A reaction can hold several photos. One is picked per trigger, seeded by
 * startedAt so a re-render cannot swap it mid-reaction; the rest of the pool
 * sits behind it as fallbacks for missing files.
 *
 * `key={reaction.startedAt}` replays the entrance animation. startedAt stays
 * put while an expression continues, so holding a face does not make the
 * image pulse.
 */
export function ReactionDisplay({ reaction, memeMode }: Props) {
  const config = REACTIONS[reaction.name];

  // Which photo this reaction showed last time, so the next roll can skip it.
  // Written in an effect rather than during render: under StrictMode the
  // render runs twice, and updating it there would let the two passes
  // disagree about which photo to show.
  const lastShown = useRef<Partial<Record<ExpressionName, number>>>({});

  const picked = useMemo(
    () => pickImage(reaction.name, reaction.startedAt, lastShown.current[reaction.name]),
    [reaction.name, reaction.startedAt],
  );
  const candidates = picked.order;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    lastShown.current[reaction.name] = picked.index;
    setAttempt(0);
  }, [reaction.name, picked]);

  const exhausted = attempt >= candidates.length;

  return (
    <figure className="reaction" key={reaction.startedAt}>
      <div className="reaction-stage">
        {exhausted ? (
          <div className="reaction-placeholder">
            <span className="reaction-placeholder-name">{config.label}</span>
            <span className="reaction-placeholder-path">
              public/{config.images[0]} dosyasını ekleyin
            </span>
          </div>
        ) : (
          <img
            className="reaction-image"
            src={candidates[attempt]}
            alt={config.label}
            onError={() => setAttempt((a) => a + 1)}
            draggable={false}
          />
        )}
      </div>

      {memeMode && <figcaption className="reaction-caption">{config.meme}</figcaption>}
    </figure>
  );
}
