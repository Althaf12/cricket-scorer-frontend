import { describe, expect, it } from 'vitest';
import { battingAverage, leagueTable } from './cricketAnalytics';

describe('cricket analytics', () => {
  it('does not produce an average with no dismissals', () => {
    expect(battingAverage([{ runs: 40, notOut: true }, { runs: 25, notOut: true }])).toBeNull();
  });

  it('calculates batting average over dismissals', () => {
    expect(battingAverage([{ runs: 40, notOut: false }, { runs: 20, notOut: true }])).toBe(60);
  });

  it('calculates configurable league points', () => {
    const table = leagueTable(['A', 'B'], [
      { teamId: 'A', opponentId: 'B', result: 'WIN', teamRuns: 180, teamOvers: 20, opponentRuns: 170, opponentOvers: 20 },
      { teamId: 'B', opponentId: 'A', result: 'LOSS', teamRuns: 170, teamOvers: 20, opponentRuns: 180, opponentOvers: 20 },
    ], { win: 2, tie: 1, noResult: 1, loss: 0 });
    expect(table[0].teamId).toBe('A');
    expect(table[0].points).toBe(2);
  });
});
