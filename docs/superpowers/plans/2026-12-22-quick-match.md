# Quick match Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let people score a match ball by ball with only two team names: no players, no squads, no batter or bowler questions.

**Architecture:** A quick match is a normal match with `quick = true` and a stand-in squad ("Player 1".."Player N" per side) that the server makes up from the match id and never stores; the device store saves its own stand-ins in the stored view. Both rule engines, the scoring calls, live page and results run unchanged. The scoring console picks who is on the field with a pure function instead of asking.

**Tech Stack:** Spring Boot 4.2, Java 17, Flyway, MariaDB 10.11 (tests on MariaDB4j); React 19, MUI 7, TanStack Query, Vitest, fake-indexeddb.

**Spec:** `docs/superpowers/specs/2026-12-22-quick-match-design.md` (frontend repo)

Repos: backend `Backend/cricket-scorer-backend` (branch `quick-match`, default branch `master`), frontend `Frontend/cricket-scorer-frontend` (branch `quick-match`, remote named `cricket-scorer-frontend`).

## Global Constraints

- The full match flow must not change: existing tests, scoring fixtures and stored data keep working.
- Flyway: add `V5__quick_match.sql`; never edit V1 to V4.
- `cricket_match.is_quick BOOLEAN NOT NULL DEFAULT FALSE`; quick matches store no `cricket_match_player` rows.
- Stand-in ids on the server: `UUID.nameUUIDFromBytes((matchId + ":" + teamId + ":" + n).getBytes(UTF_8))`, n from 1; names `Player n`; batting order n; never captain, keeper or substitute.
- A quick match has empty squads, no tournament, and `maxOversPerBowler` null; a match never switches between quick and full.
- Frontend and backend agree on the `quick` field in `MatchRequest` and `MatchInfo`.
- Tests never touch the real database. Do not commit or push until asked.
- UI copy: sentence case, no exclamation marks, "Quick match" as the action name.

## Review Focus

1. Undo across a wicket and across an over end in a quick match: the auto choice must re-derive from the replayed state, not stale UI state.
2. Free hit or no-ball wicket in quick mode: only run out may be offered.
3. Last batter alone on (`lastManStands`) in a quick match: after the second-last wicket the striker plays on alone, no partner prompt.
4. Super over in a quick match: two wickets, bowler for the over still auto-picked.
5. Editing a planned quick match (overs or toss) keeps it quick and keeps no stored squad.

---

### Task 1: Backend quick match and stand-in squad

**Files:**
- Create: `src/main/resources/db/migration/V5__quick_match.sql`
- Create: `src/main/java/com/eternivity/cricketscorer/service/Squads.java`
- Modify: `model/Match.java`, `dto/MatchRequest.java`, `dto/MatchView.java` (MatchInfo), `service/MatchService.java`, `service/MatchViewService.java`, `service/ScoringService.java`
- Test: `src/test/java/com/eternivity/cricketscorer/api/QuickMatchApiTest.java`

**Interfaces:**
- Produces: `Match.isQuick()/setQuick(boolean)` (column `is_quick`); `MatchRequest.quick` (`Boolean`, last component, null = false); `MatchView.MatchInfo.quick` (`boolean`, after `lastManStands`); `@Component Squads { List<MatchPlayer> of(Match match); static UUID standIn(UUID matchId, UUID teamId, int n); }`.

- [ ] **Step 1: Write the failing tests** in `QuickMatchApiTest extends ApiTest`:
  - `scoresAQuickMatchWithoutPlayers`: create two teams; POST `/api/v1/matches` with `quick: true`, `playersPerTeam: 3`, `oversPerInnings: 1`, toss to team A batting, no squads; assert `match.quick` true, `teams[0].players` names `["Player 1","Player 2","Player 3"]`, ids equal `Squads.standIn(matchId, teamA, n)`; take the lease, start innings 1 with Player 1/2 of A and Player 1 of B, bowl until complete using the existing `Game`-style calls, start innings 2, chase; assert `status` COMPLETED and a `matchResult`. GET the match again: same squad ids. Create a live link: the public view shows the same names.
  - `quickMatchesStayOutOfPlayerStats`: a full match with a real player plus a quick match; that player's `/api/v1/players/{id}/stats` counts only the full match.
  - `refusesSquadsOrATournamentOnAQuickMatch`: `quick: true` with a squad → 400; with a `tournamentId` → 400; PUT a planned full match with `quick: true` → 400 (and the reverse).
  - `editingAPlannedQuickMatchKeepsItQuick`: PUT changing overs; still quick, still stand-ins, `maxOversPerBowler` null even if sent.

- [ ] **Step 2: Run** `mvn -q test -Dtest=QuickMatchApiTest` — Expected: FAIL (unknown property / no stand-ins).

- [ ] **Step 3: Implement.** Migration adds the column. `Squads.of` returns the repository squad for a full match, otherwise stand-ins for team A then team B. `MatchViewService.full` and `ScoringService.load`/`replay` callers read squads through `Squads` (`PlayerStatsService` keeps reading by real player id). `MatchService` save: reject a quick flag change on update, for quick require empty squads and null tournament, store `maxOversPerBowler` null, skip squad rows.

- [ ] **Step 4: Run** `mvn -q verify` — Expected: all tests pass, including the existing `MatchApiTest` and `ScoringFixturesTest`.

- [ ] **Step 5: Commit** `git add src && git commit -m "Quick match: stand-in squads, no players needed"`

### Task 2: Backend import of guest quick matches

**Files:**
- Modify: `service/ImportService.java` (and its request DTO if the match data record is separate from `MatchRequest`)
- Test: `src/test/java/com/eternivity/cricketscorer/api/MatchApiTest.java` (next to `importsGuestDataOnce`)

**Interfaces:**
- Consumes: `Squads.standIn`, `MatchRequest.quick` (Task 1).

- [ ] **Step 1: Write the failing test** `importsAGuestQuickMatch`: import two teams and a quick match whose squads are empty and whose balls use device stand-in ids sent in a new `standIns` list per side (`teamAStandIns`, `teamBStandIns`, device ids in batting order); assert outcome CREATED, the match is quick, its innings replay to the same totals, and a second import reports EXISTING.
- [ ] **Step 2: Run** it — Expected: FAIL.
- [ ] **Step 3: Implement:** after creating the quick match, put each device stand-in id → `Squads.standIn(serverMatchId, serverTeamId, n)` into the session's `serverIds` before replaying innings.
- [ ] **Step 4: Run** `mvn -q verify` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "Import guest quick matches"`

### Task 3: Frontend data: quick field, device store, import

**Files:**
- Modify: `src/types/match.ts`, `src/data/localRepository.ts`, `src/data/guestImport.ts`, `src/pages/MatchSetup.tsx` (blank request gets `quick: false`)
- Test: `src/data/localRepository.test.ts`, `src/data/guestImport.test.ts` (create if missing)

**Interfaces:**
- Produces: `Conditions.quick: boolean` (so both `MatchRequest` and `MatchInfo` have it); import item fields `teamAStandIns: string[]`, `teamBStandIns: string[]` for quick matches.

- [ ] **Step 1: Failing tests:** `saves a quick match with stand-in players` (quick request with empty squads, `playersPerTeam: 3` → each side has players named Player 1..3 with distinct ids, kept across `get`; a quick match with a tournament or a squad is refused); `sends a quick match with its stand-ins` (`matchItem` of a quick view → empty squads, `quick: true`, stand-in ids in batting order).
- [ ] **Step 2: Run** `npm test` — Expected: the new tests fail.
- [ ] **Step 3: Implement** stand-ins in `saveMatch` (random ids), `withCurrentNames` leaves stand-ins alone (no player record matches), and the import fields.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git add src && git commit -m "Quick matches on this device and in import"`

### Task 4: Who is on the field in a quick match

**Files:**
- Create: `src/engine/quick.ts`
- Test: `src/engine/quick.test.ts`

**Interfaces:**
- Consumes: `engineFor`, `InningsEngine.available()`, `InningsEngine.bowlerProblem(id)`, `InningsEngine.mayBatAlone(id)`.
- Produces: `quickOpening(view: MatchView, battingTeamId: string): Extract<Operation, { type: 'startInnings' }>` and `quickOnField(view: MatchView, innings: InningsView): Extract<Operation, { type: 'onField' }> | null` (null when nothing needs choosing or the innings is over).

- [ ] **Step 1: Failing tests** with `testMatch({ quick: true })`: opening is Player 1 and 2 of the batting side, Player 1 bowling; after a wicket the next unused batter comes in at the dismissed end; at the end of an over the bowler is the first eligible one, so overs alternate Player 1, Player 2, Player 1; with `lastManStands` the last batter carries on alone (non-striker null); after undoing a wicket, `quickOnField` returns null; in a super over (two wickets) the opening and bowler are still picked and a second wicket ends it.
- [ ] **Step 2: Run** `npm test -- src/engine/quick.test.ts` (run the whole suite if a single file fails to load) — Expected: FAIL.
- [ ] **Step 3: Implement** using the engine state only.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "Pick the players on the field in a quick match"` (add the new files)

### Task 5: Quick match form and entry points

**Files:**
- Create: `src/pages/QuickMatch.tsx`, `src/data/quickTeams.ts`
- Modify: `src/main.tsx` (route `/matches/quick`), `src/pages/Home.tsx`, `src/pages/Matches.tsx`, `src/components/Shell.tsx`
- Test: `src/data/quickTeams.test.ts`

**Interfaces:**
- Produces: `teamFor(name: string, saved: Team[], create: (input: TeamInput) => Promise<Team>): Promise<Team>` — reuses a saved team whose name matches ignoring case and surrounding or repeated spaces, otherwise creates one.

- [ ] **Step 1: Failing tests:** `teamFor(' lions ', [Lions])` returns the saved team without creating; a new name creates once; the same name for both sides is refused by the form (validation helper in the same file).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the form: two team name fields (free text with saved teams as suggestions), overs (default 6), players per side (default 6, 2..11), toss winner and choice, advanced fold for wides, no-balls, free hit, super over, last batter alone. "Start scoring" creates teams, creates the quick match and opens `/matches/{id}/score`. Add a "Quick match" button beside each "New match" outside tournaments.
- [ ] **Step 4: Run** `npm test && npm run lint && npm run build` — Expected: all pass.
- [ ] **Step 5: Commit** `git commit -am "Quick match form"` (add new files)

### Task 6: Scoring console in quick mode

**Files:**
- Modify: `src/pages/Score.tsx`, `src/components/scoring/BallSheet.tsx`, `src/components/LiveBoard.tsx`

**Interfaces:**
- Consumes: `quickOpening`, `quickOnField` (Task 4).

- [ ] **Step 1: Failing test** in `src/components/scoring/ballForm.test.ts`: in quick mode the wicket choices on a free hit are only run out, and a run out records the striker with no fielder.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement:** when `match.quick`, the console applies `quickOpening` instead of `InningsStart` and `quickOnField` whenever the choosers would appear (an effect keyed on the innings and ball count); the wicket sheet asks only how; the More sheet hides retire and change of batter or bowler; LiveBoard and the last-ball line hide player names.
- [ ] **Step 4: Run** `npm test && npm run lint && npm run build` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "Score quick matches without choosing players"`

### Task 7: Match page and lists

**Files:**
- Modify: `src/components/MatchCentre.tsx`, `src/components/match.tsx` (match list row), `src/pages/Match.tsx`

- [ ] **Step 1: Implement:** a "Quick" chip on quick matches in lists and the match page; the scorecard for a quick match shows each innings' total, overs, extras and fall of wickets by score and over, without batting and bowling cards; ball by ball omits names.
- [ ] **Step 2: Run** `npm test && npm run lint && npm run build` — Expected: PASS.
- [ ] **Step 3: Commit** `git commit -am "Show quick matches at team level"`

### Task 8: End-to-end check

- [ ] Run the backend (`mvn spring-boot:test-run`) and `npm run dev`; as a guest and signed in, play a 1-over quick match to a result at 390px and 1440px in both themes; undo across a wicket; check the live page; screenshot each step and fix what looks wrong.
- [ ] Full checks: backend `mvn -q verify`; frontend `npm test`, `npm run lint`, `npm run build`, `npm run fixtures`.
