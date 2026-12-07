import type { DetectorResult, ExpressionName, ReactionState } from '../types';
import type { Thresholds } from '../config/thresholds';
import { REACTIONS } from '../config/reactions';

/**
 * The only thing allowed to decide what is on screen.
 *
 * Detectors report what they see and never touch the image.
 * That separation is what keeps six independent detectors from fighting over
 * one <img> tag, and it means the whole "which reaction wins" policy lives in
 * one readable place.
 *
 * Order of business each frame:
 *   1. a test-key override beats everything
 *   2. among detectors that fired, the most confident wins (see pickWinner)
 *   3. the winner has to keep winning for N frames before it counts
 *   4. a switch is blocked during the cooldown after the last one
 *   5. the current reaction holds the screen for holdMs, unless something with
 *      strictly higher priority turns up. A finger wag should interrupt a
 *      smile immediately, but not the other way round
 */
export class ReactionEngine {
  private current: ReactionState = { name: 'neutral', score: 0, startedAt: 0, simulated: false };
  private candidate: ExpressionName | null = null;
  private streak = 0;
  private lastSwitchAt = -Infinity;
  private overrideUntil = 0;

  get state(): ReactionState {
    return this.current;
  }

  /** Consecutive frames the current candidate has won. Shown in the debug panel. */
  get stability(): number {
    return this.streak;
  }

  update(results: DetectorResult[], now: number, th: Thresholds): ReactionState {
    if (this.current.simulated && now < this.overrideUntil) return this.current;

    const winner = this.pickWinner(results, th);

    // Nothing detected: let the current reaction finish its hold, then relax.
    if (!winner) {
      this.candidate = null;
      this.streak = 0;
      if (this.current.name !== 'neutral' && now - this.current.startedAt >= th.holdMs) {
        this.current = { name: 'neutral', score: 0, startedAt: now, simulated: false };
      }
      return this.current;
    }

    // Same expression continuing: update the score but keep startedAt so the
    // entrance animation does not restart on every frame.
    if (winner.name === this.current.name && !this.current.simulated) {
      this.current = { ...this.current, score: winner.score };
      this.streak += 1;
      return this.current;
    }

    if (this.candidate === winner.name) this.streak += 1;
    else {
      this.candidate = winner.name;
      this.streak = 1;
    }

    if (this.streak < th.detectionFrames) return this.current;

    if (now - this.lastSwitchAt < th.cooldownMs) return this.current;

    const held = now - this.current.startedAt;
    const outranksCurrent =
      REACTIONS[winner.name].priority < REACTIONS[this.current.name].priority;
    if (this.current.name !== 'neutral' && held < th.holdMs && !outranksCurrent) {
      return this.current;
    }

    this.current = { name: winner.name, score: winner.score, startedAt: now, simulated: false };
    this.lastSwitchAt = now;
    this.streak = 0;
    this.candidate = null;
    return this.current;
  }

  /**
   * How far past its own threshold a detector is, as 0..1.
   *
   * Raw scores are not comparable: every detector has its own threshold, so
   * 0.46 is a shrug for one and a shout for another. The margin puts them all
   * on the same scale, which is what makes "whichever is most confident" a
   * meaningful question.
   */
  private confidence(r: DetectorResult, th: Thresholds): number {
    const bar = (th[r.name as keyof Thresholds] as number) ?? 0.5;
    return bar >= 1 ? 0 : (r.score - bar) / (1 - bar);
  }

  /**
   * The most confident detector wins; priority only settles a near-tie.
   *
   * This used to be priority-first. Since every reaction has a distinct
   * priority number, the score was never consulted at all: a faceScrunch
   * scraping over its threshold beat a smile at 0.95, every single time. Six
   * expressions would compete and the same two or three always won, which read
   * as the app guessing at random.
   *
   * Priority still matters, but only within CLOSE_ENOUGH of the leader, where
   * the scores genuinely do not separate the candidates. That keeps the rule
   * it was written for: a finger wag outranks a smile when both are equally
   * confident.
   */
  private pickWinner(results: DetectorResult[], th: Thresholds): DetectorResult | null {
    const CLOSE_ENOUGH = 0.15;

    let best: DetectorResult | null = null;
    let bestConfidence = -Infinity;
    for (const r of results) {
      if (!r.active) continue;
      const c = this.confidence(r, th);
      if (c > bestConfidence) {
        best = r;
        bestConfidence = c;
      }
    }
    if (!best) return null;

    for (const r of results) {
      if (!r.active || r === best) continue;
      if (bestConfidence - this.confidence(r, th) > CLOSE_ENOUGH) continue;
      if (REACTIONS[r.name].priority < REACTIONS[best.name].priority) best = r;
    }
    return best;
  }

  /** Test mode: force a reaction from the keyboard, bypassing the camera. */
  simulate(name: ExpressionName, now: number, holdMs: number): ReactionState {
    this.current = { name, score: 1, startedAt: now, simulated: true };
    this.overrideUntil = now + holdMs;
    this.lastSwitchAt = now;
    this.streak = 0;
    this.candidate = null;
    return this.current;
  }

  reset(now: number): ReactionState {
    this.current = { name: 'neutral', score: 0, startedAt: now, simulated: false };
    this.candidate = null;
    this.streak = 0;
    this.overrideUntil = 0;
    this.lastSwitchAt = -Infinity;
    return this.current;
  }
}
