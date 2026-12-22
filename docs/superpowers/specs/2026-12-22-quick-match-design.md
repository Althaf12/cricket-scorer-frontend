# Quick match

## Intent

Some people want to record a casual game in seconds: type two team names and score it, without
adding players or picking squads. A quick match keeps team-level scoring ball by ball (runs,
extras, wickets, overs, target, result, live link) and drops everything about individual players.
The full match flow must not change.

## Decisions (owner)

- Option 1: ball by ball, without names. Not totals-only entry.
- Start from team names (typed, or a saved team), overs and toss, then score at once.
- No batter or bowler questions while scoring. A wicket asks only how it fell.
- All out or overs done ends an innings; ties and super overs work as today.
- Quick matches carry a "Quick" tag in lists and stay out of player stats and tournament tables.
- Table changes are allowed if nothing existing changes.

## Approaches considered

1. **Stand-in players, made up per match and never stored** (chosen). The server builds a squad of
   "Player 1" to "Player N" for each side from the match id, so the IDs are the same every time.
   Both copies of the scoring rules, the live page, results and undo work unchanged, and no scoring
   fixture changes. Costs: a little code to make the squad up in the three places that read squads.
2. Stand-ins saved as real players. Fills the Players list and needs unique names per owner. Rejected.
3. A new scoring mode with no players at all. Means changing both rule engines (strike, bowler
   limits, dismissals, last batter alone) and every place that reads player IDs. High risk to the
   existing flow. Rejected.

## Design

### Data

- Flyway `V5__quick_match.sql`: `cricket_match.is_quick BOOLEAN NOT NULL DEFAULT FALSE`. Existing
  rows become full matches. No other table changes.
- `MatchInfo` / `MatchView.MatchInfo` and `MatchRequest` gain `quick` (boolean, default false), in
  both frontend types and backend DTOs.
- Quick matches store no `cricket_match_player` rows.

### Stand-in squad (backend)

- One place, a `Squads` component: `List<MatchPlayer> of(Match match)` returns the stored squad
  for a full match, or for a quick match `playersPerTeam` stand-ins per side, team A then team B,
  ids `UUID.nameUUIDFromBytes(matchId + ":" + teamId + ":" + n)`, names "Player n", batting order
  n, no captain, keeper or substitutes.
- `MatchViewService`, `ScoringService` and `PlayerStatsService` read squads through it. Player stats
  look up by real player id, so quick matches drop out on their own.
- Creating a quick match: `MatchRequest.quick = true`, squads must be empty, `tournamentId` must be
  null (tournament tables stay full matches only), `maxOversPerBowler` is stored as null.
- Editing a planned quick match follows the same rules; a match cannot switch between quick and full.

### Teams

- The quick match form takes two team names, each typed or picked from saved teams.
- A typed name that matches a saved team (case and spaces ignored) uses that team. Otherwise a
  saved team is created with that name, so it can be picked next time. (My call: the match needs a
  team row, and reusing one avoids duplicates.)
- This happens in the frontend before creating the match, through the existing team API and the
  device store. No new endpoint.

### Guests and import

- The device store (`localRepository`) builds the same stand-in squad when it saves a quick match,
  with random ids, kept in the stored view.
- Import sends `quick: true` and empty squads. After the server creates the match, the import maps
  each device stand-in id to the server stand-in with the same side and batting order, so the balls
  replay against the server's ids.

### Scoring screen

- For a quick match the console never shows the batter or bowler choosers or the openers step.
  A pure function picks who is on the field (`quickOnField(view, innings)` in `src/engine/quick.ts`):
  - openers: the first two not-out stand-ins, bowler: the first stand-in of the bowling side;
  - after a wicket: the next stand-in who has not batted;
  - at the end of an over: the bowler who did not bowl the last over (alternating two stand-ins,
    a third only if needed), which always satisfies "not two overs in a row";
  - last batter alone follows the existing rule and option.
  The console applies it with the existing `onField` / innings start operations, so scoring stays
  in the same operation queue and works offline.
- The wicket sheet in quick mode asks only how the batter was out (bowled, caught, lbw, run out,
  stumped, other types the rules allow on that ball). It never asks which batter or which fielder;
  a run out takes the striker.
- Retiring a batter (hurt or out) and changing a batter or bowler by hand are hidden in quick
  mode, since they need a named player.
- The live board and last-ball line hide batter and bowler names in quick mode.

### Match page and lists

- Quick matches show a "Quick" chip in match lists and on the match page.
- The scorecard tab shows team totals, extras and fall of wickets by score and over, without
  batting and bowling cards. Ball by ball shows each ball without names. Charts are unchanged.
- Entry points: "Quick match" next to every "New match" button that is not inside a tournament,
  route `/matches/quick`.

## Non-goals

- Converting a quick match to a full one, or naming stand-ins later.
- Quick matches inside tournaments.
- Totals-only entry.

## Testing

- Backend integration test: create a quick match by team ids, score it to a result through the
  normal scoring calls, read it as owner and on the live page, check player stats ignore it,
  refuse squads or a tournament on a quick match, and confirm full matches still behave as before.
- Backend import test: a guest quick match imports and replays.
- Frontend unit tests: `quickOnField` choices (openers, after a wicket, end of over, last batter);
  the device store saves a quick match with stand-ins; the import maps stand-in ids.
- Existing suites (fixtures, API tests, Vitest, lint, build) stay green.
- Browser check of the flow at phone width in both themes.
