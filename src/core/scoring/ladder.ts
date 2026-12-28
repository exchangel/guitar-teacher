export interface LadderState {
  bpm: number;
  /** failed attempts in a row at the current tempo. */
  fails: number;
}

export interface LadderRules {
  step: number;
  failsBeforeStepDown: number;
  /** the ladder never steps down below this (a tempo already below it stays). */
  minBpm: number;
  maxBpm?: number;
}

/**
 * tempo ladder: a clean attempt moves up one step; repeated failures move
 * down one step, so practice doesn't stall at a tempo that can't be played cleanly.
 */
export function nextTempo(state: LadderState, clean: boolean, rules: LadderRules): LadderState {
  const max = rules.maxBpm ?? 400;
  if (clean) return { bpm: Math.min(max, state.bpm + rules.step), fails: 0 };
  const fails = state.fails + 1;
  if (fails >= rules.failsBeforeStepDown) {
    const floor = Math.min(rules.minBpm, state.bpm);
    return { bpm: Math.max(floor, state.bpm - rules.step), fails: 0 };
  }
  return { bpm: state.bpm, fails };
}

/**
 * the ladder state for an attempt at `playedBpm`: the saved state if that is the
 * tempo played, otherwise a fresh start from the tempo chosen by hand.
 */
export function ladderAt(saved: LadderState, playedBpm: number): LadderState {
  return saved.bpm === playedBpm ? saved : { bpm: playedBpm, fails: 0 };
}

export interface LoopState {
  /** playback speed in percent. */
  speed: number;
  cleanLoops: number;
  bestSpeed: number;
}

export interface LoopRules {
  step: number;
  cleanLoops: number;
  maxSpeed: number;
}

/**
 * song sections: N clean loops in a row move the speed up one step and record
 * the speed as passed; an unclean loop restarts the count.
 */
export function afterLoop(s: LoopState, clean: boolean, r: LoopRules): LoopState {
  if (!clean) return { ...s, cleanLoops: 0 };
  const n = s.cleanLoops + 1;
  if (n < r.cleanLoops) return { ...s, cleanLoops: n };
  return {
    speed: Math.min(r.maxSpeed, s.speed + r.step),
    cleanLoops: 0,
    bestSpeed: Math.max(s.bestSpeed, s.speed),
  };
}
