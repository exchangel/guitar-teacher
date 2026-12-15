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
