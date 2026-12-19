// src/engine/ScoringEngine.test.ts

import { beforeEach, describe, expect, it, test } from 'vitest';
import { ScoringEngine } from './ScoringEngine';
import { MatchConfig, DeliveryEvent, InningsState, MatchState } from '../types/scoring';
import { Team, Player } from '../types/data'; // Assuming Player/Team types are available

// Mock data setup (simplified for testing)
const mockConfig: MatchConfig = {
  matchId: 'm1',
  team1Id: 't1',
  team2Id: 't2',
  inningsCount: 1,
  oversPerInnings: 20,
  playersPerTeam: 11,
  maxOversPerBowler: 10,
  ballsPerOver: 6,
  isWideBallRuleActive: true,
  isNoBallRuleActive: true,
  isFreeHitRuleActive: true,
  canTie: true,
  superOverConfig: false,
};

const mockPlayerId: string = 'p1';
const mockTeamId: string = 't1';

// Initial state setup
const initialInningsState: InningsState = {
  inningsId: 'i1',
  totalRuns: 0,
  totalWickets: 0,
  totalOvers: 0,
  ballsFaced: 0,
  currentStrikerId: mockPlayerId,
  currentNonStrikerId: 'p2',
  currentBowlerId: 'p3',
  isCompleted: false,
  eventHistory: [],
};

const initialMatchState: MatchState = {
  matchConfig: mockConfig,
  inningsStates: new Map([['i1', initialInningsState]]),
  currentInningsId: 'i1',
  matchStatus: 'Planning',
};

describe('ScoringEngine Core Logic', () => {
  let engine: ScoringEngine;

  beforeEach(() => {
    engine = new ScoringEngine(mockConfig, initialMatchState);
  });

  test('should successfully record a dot ball delivery', () => {
    const event: DeliveryEvent = {
      eventId: 'e1', matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: 1,
      strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 0,
      extraType: 'None', extraRuns: 0, wicketInfo: { isWicket: false, dismissalType: '', dismissedPlayerId: null, fielderId: null, isBowlerWicket: false },
      timestamp: new Date().toISOString(), commentary: 'Dot ball', eventVersion: 1
    };
    const newState = engine.recordDelivery(event);
    expect(newState.inningsStates.get('i1')?.eventHistory.length).toBe(1);
    // Further assertions on state change (runs, ballsFaced) would follow the full implementation
  });

  test('should successfully record a six', () => {
    const event: DeliveryEvent = {
      eventId: 'e2', matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: 2,
      strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 6,
      extraType: 'None', extraRuns: 0, wicketInfo: { isWicket: false, dismissalType: '', dismissedPlayerId: null, fielderId: null, isBowlerWicket: false },
      timestamp: new Date().toISOString(), commentary: 'Six', eventVersion: 2
    };
    const newState = engine.recordDelivery(event);
    expect(newState.inningsStates.get('i1')?.eventHistory.length).toBe(1);
  });

  test('should successfully record a wide ball', () => {
    const event: DeliveryEvent = {
      eventId: 'e3', matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: 3,
      strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 0,
      extraType: 'Wide', extraRuns: 1, wicketInfo: { isWicket: false, dismissalType: '', dismissedPlayerId: null, fielderId: null, isBowlerWicket: false },
      timestamp: new Date().toISOString(), commentary: 'Wide', eventVersion: 3
    };
    const newState = engine.recordDelivery(event);
    expect(newState.inningsStates.get('i1')?.eventHistory.length).toBe(1);
  });

  test('should successfully record a caught wicket on a legal ball', () => {
    const event: DeliveryEvent = {
      eventId: 'e4', matchId: 'm1', inningsId: 'i1', overNumber: 2, ballSequence: 1,
      strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 0,
      extraType: 'None', extraRuns: 0, wicketInfo: { isWicket: true, dismissalType: 'Caught', dismissedPlayerId: 'p1', fielderId: 'p4', isBowlerWicket: true },
      timestamp: new Date().toISOString(), commentary: 'Caught', eventVersion: 4
    };
    const newState = engine.recordDelivery(event);
    expect(newState.inningsStates.get('i1')?.totalWickets).toBe(1);
  });

  test('should successfully undo the last recorded delivery', () => {
    // Record two events first
    const event1: DeliveryEvent = { eventId: 'e1', matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: 1, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 0, extraType: 'None', extraRuns: 0, wicketInfo: { isWicket: false, dismissalType: '', dismissedPlayerId: null, fielderId: null, isBowlerWicket: false }, timestamp: new Date().toISOString(), commentary: 'Dot ball', eventVersion: 1 };
    const state1 = engine.recordDelivery(event1);

    const event2: DeliveryEvent = { eventId: 'e2', matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: 2, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 4, extraType: 'None', extraRuns: 0, wicketInfo: { isWicket: false, dismissalType: '', dismissedPlayerId: null, fielderId: null, isBowlerWicket: false }, timestamp: new Date().toISOString(), commentary: 'Four', eventVersion: 2 };
    const state2 = engine.recordDelivery(event2);

    // Undo the second event
    const state3 = engine.undoLastEvent();

    // Verify state 3 is correct (only event1 remains)
    expect(state3.inningsStates.get('i1')?.eventHistory.length).toBe(1);
    expect(state3.inningsStates.get('i1')?.eventHistory[0].eventId).toBe('e1');
  });

  test('should throw error when undoing without events', () => {
    // Initial state has no events
    expect(() => engine.undoLastEvent()).toThrow("No events to undo.");
  });

  test('no-ball is not a legal delivery', () => {
    const event: DeliveryEvent = {
      eventId: 'nb1', matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: 1,
      strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 1,
      extraType: 'NoBall', extraRuns: 1,
      wicketInfo: { isWicket: false, dismissalType: '', dismissedPlayerId: null, fielderId: null, isBowlerWicket: false },
      timestamp: new Date().toISOString(), commentary: 'No ball plus one', eventVersion: 1,
    };
    const state = engine.recordDelivery(event);
    const innings = state.inningsStates.get('i1')!;
    expect(innings.ballsFaced).toBe(0);
    expect(innings.totalRuns).toBe(2);
  });

  test('six legal deliveries complete one over in the projection', () => {
    let state = initialMatchState;
    for (let ball = 1; ball <= 6; ball++) {
      const event: DeliveryEvent = {
        eventId: `b${ball}`, matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: ball,
        strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 1,
        extraType: 'None', extraRuns: 0,
        wicketInfo: { isWicket: false, dismissalType: '', dismissedPlayerId: null, fielderId: null, isBowlerWicket: false },
        timestamp: new Date().toISOString(), eventVersion: ball,
      };
      state = engine.recordDelivery(event);
    }
    const innings = state.inningsStates.get('i1')!;
    expect(innings.ballsFaced).toBe(6);
    expect(innings.totalOvers).toBe(1);
  });

  test('undo recalculates wickets and runs', () => {
    const wicket: DeliveryEvent = {
      eventId: 'w1', matchId: 'm1', inningsId: 'i1', overNumber: 1, ballSequence: 1,
      strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p3', runsScored: 2,
      extraType: 'None', extraRuns: 0,
      wicketInfo: { isWicket: true, dismissalType: 'Caught', dismissedPlayerId: 'p1', fielderId: 'p4', isBowlerWicket: true },
      timestamp: new Date().toISOString(), eventVersion: 1,
    };
    engine.recordDelivery(wicket);
    const undone = engine.undoLastEvent();
    const innings = undone.inningsStates.get('i1')!;
    expect(innings.totalRuns).toBe(0);
    expect(innings.totalWickets).toBe(0);
    expect(innings.ballsFaced).toBe(0);
  });
});