export interface LadderState {
  bpm: number;
  /** Failed attempts in a row at the current tempo. */
  fails: number;
}

export interface LadderRules {
  step: number;
  failsBeforeStepDown: number;
  minBpm: number;
  maxBpm?: number;
}

/**
 * Tempo ladder: a clean attempt moves up one step; repeated failures move
 * down one step, so practice doesn't stall at a tempo that can't be played cleanly.
 */
export function nextTempo(state: LadderState, clean: boolean, rules: LadderRules): LadderState {
  const max = rules.maxBpm ?? 400;
  if (clean) return { bpm: Math.min(max, state.bpm + rules.step), fails: 0 };
  const fails = state.fails + 1;
  if (fails >= rules.failsBeforeStepDown) {
    return { bpm: Math.max(rules.minBpm, state.bpm - rules.step), fails: 0 };
  }
  return { bpm: state.bpm, fails };
}

export interface LoopState {
  /** Playback speed in percent. */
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
 * Song sections: N clean loops in a row move the speed up one step and record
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
