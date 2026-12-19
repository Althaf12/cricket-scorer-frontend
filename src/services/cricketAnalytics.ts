export interface BattingInnings {
  runs: number;
  notOut: boolean;
}

export function battingAverage(innings: BattingInnings[]): number | null {
  const dismissals = innings.filter((item) => !item.notOut).length;
  if (dismissals === 0) return null;
  return innings.reduce((sum, item) => sum + item.runs, 0) / dismissals;
}

export interface MatchResultRow {
  teamId: string;
  opponentId: string;
  result: 'WIN' | 'LOSS' | 'TIE' | 'NO_RESULT';
  teamRuns: number;
  teamOvers: number;
  opponentRuns: number;
  opponentOvers: number;
  allOut?: boolean;
  opponentAllOut?: boolean;
}

export interface PointsConfig {
  win: number;
  tie: number;
  noResult: number;
  loss: number;
}

export function leagueTable(teamIds: string[], rows: MatchResultRow[], points: PointsConfig) {
  const table = teamIds.map((teamId) => ({
    teamId,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    noResult: 0,
    points: 0,
    netRunRate: 0,
  }));
  const index = new Map(table.map((row) => [row.teamId, row]));

  for (const row of rows) {
    const team = index.get(row.teamId);
    if (!team) continue;
    team.played++;
    if (row.result === 'WIN') { team.won++; team.points += points.win; }
    if (row.result === 'LOSS') { team.lost++; team.points += points.loss; }
    if (row.result === 'TIE') { team.tied++; team.points += points.tie; }
    if (row.result === 'NO_RESULT') { team.noResult++; team.points += points.noResult; }
  }

  for (const row of table) {
    const teamRows = rows.filter((item) => item.teamId === row.teamId);
    const runsFor = teamRows.reduce((sum, item) => sum + item.teamRuns, 0);
    const oversFor = teamRows.reduce((sum, item) => sum + effectiveOvers(item.teamOvers, item.allOut), 0);
    const opponentRuns = teamRows.reduce((sum, item) => sum + item.opponentRuns, 0);
    const oversAgainst = teamRows.reduce((sum, item) => sum + effectiveOvers(item.opponentOvers, item.opponentAllOut), 0);
    row.netRunRate = oversFor > 0 && oversAgainst > 0
      ? (runsFor / oversFor) - (opponentRuns / oversAgainst)
      : 0;
  }
  return table.sort((a, b) => b.points - a.points || b.netRunRate - a.netRunRate);
}

export function effectiveOvers(overs: number, allOut?: boolean): number {
  // Competition-specific allotted overs cannot be inferred solely from this
  // row. All-out overs remain the overs actually faced unless configured
  // otherwise by the caller.
  return overs > 0 ? overs : 0;
}
