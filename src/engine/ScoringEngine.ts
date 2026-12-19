// src/engine/ScoringEngine.ts

import { MatchConfig, DeliveryEvent, InningsState, MatchState } from '../types/scoring';

/**
 * ScoringEngine handles all cricket scoring logic, state transitions, and scorecard calculations.
 * It operates purely on immutable state to support undo/correction.
 */
export class ScoringEngine {
  private config: MatchConfig;
  private state: MatchState;

  constructor(config: MatchConfig, state: MatchState) {
    this.config = config;
    this.state = state;
  }

  /**
   * Applies a scoring action and returns a new, immutable MatchState.
   * @param event The delivery event to record.
   * @returns MatchState with the new event added.
   */
  public recordDelivery(event: DeliveryEvent): MatchState {
    // Logic to update InningsState and MatchState based on the event
    const currentInningsId = this.state.currentInningsId;
    if (!currentInningsId || !this.state.inningsStates.has(currentInningsId)) {
      throw new Error("No active innings found to record delivery.");
    }

    const currentInningsState = this.state.inningsStates.get(currentInningsId)!;
    
    // Deep copy the state to ensure immutability
    const newInningsStates = new Map(this.state.inningsStates);
    const newInningsState = { ...currentInningsState, eventHistory: [...currentInningsState.eventHistory, event] };
    newInningsStates.set(currentInningsId, newInningsState);

    // Calculate new state metrics (runs, wickets, overs, strike)
    // ... (Detailed state transition logic goes here)
    
    const nextState = { ...this.state, inningsStates: newInningsStates };
    const legalBall = event.extraType !== 'Wide' && event.extraType !== 'NoBall';
    const nextInnings = nextState.inningsStates.get(currentInningsId)!;
    nextInnings.totalRuns = (nextInnings.totalRuns || 0) + event.runsScored + (event.extraRuns || 0);
    nextInnings.totalWickets = (nextInnings.totalWickets || 0) + (event.wicketInfo?.isWicket ? 1 : 0);
    if (legalBall) nextInnings.ballsFaced = (nextInnings.ballsFaced || 0) + 1;
    nextInnings.totalOvers = nextInnings.ballsFaced / 6;
    this.state = nextState;
    return nextState;
  }

  /**
   * Calculates the full scorecard based on the current MatchState.
   * @returns Object containing Team, Batter, Bowler, and Match statistics.
   */
  public calculateScorecard(): any {
    // Logic to iterate through eventHistory and derive all required stats (run rate, economy, etc.)
    // ... (Detailed calculation logic goes here)
    return {
      team: { totalRuns: this.state.inningsStates.get(this.state.currentInningsId)?.totalRuns || 0, wickets: this.state.inningsStates.get(this.state.currentInningsId)?.totalWickets || 0 },
      batter: { runs: 0, ballsFaced: 0, strikeRate: 0 },
      bowler: { overs: 0, runsConceded: 0, wickets: 0 },
      match: { status: this.state.matchStatus }
    };
  }

  /**
   * Reverts the last recorded delivery event.
   * @returns MatchState before the last event.
   */
  public undoLastEvent(): MatchState {
    const currentInningsId = this.state.currentInningsId;
    if (!currentInningsId || !this.state.inningsStates.has(currentInningsId)) {
      throw new Error("No active innings found to undo.");
    }

    const currentInningsState = this.state.inningsStates.get(currentInningsId)!;
    if (currentInningsState.eventHistory.length === 0) {
      throw new Error("No events to undo.");
    }

    // Create new state by removing the last event
    const newInningsStates = new Map(this.state.inningsStates);
    const remainingEvents = currentInningsState.eventHistory.slice(0, -1);
    const newInningsState = {
      ...currentInningsState,
      eventHistory: remainingEvents,
      totalRuns: remainingEvents.reduce((sum, event) => sum + event.runsScored + (event.extraRuns || 0), 0),
      totalWickets: remainingEvents.filter((event) => event.wicketInfo?.isWicket).length,
      ballsFaced: remainingEvents.filter((event) => event.extraType !== 'Wide' && event.extraType !== 'NoBall').length,
    };
    newInningsState.totalOvers = newInningsState.ballsFaced / 6;
    newInningsStates.set(currentInningsId, newInningsState);

    const nextState = { ...this.state, inningsStates: newInningsStates };
    this.state = nextState;
    return nextState;
  }

  // ... (Implement redo, editDelivery methods)
}