// src/types/scoring.ts

// --- Match Configuration ---
export interface MatchConfig {
  matchId: string;
  team1Id: string;
  team2Id: string;
  inningsCount: number;
  oversPerInnings: number; // Can be a float (e.g., 20.0, 5.0)
  playersPerTeam: number;
  maxOversPerBowler: number;
  ballsPerOver: number; // Typically 6
  isWideBallRuleActive: boolean;
  isNoBallRuleActive: boolean;
  isFreeHitRuleActive: boolean;
  canTie: boolean;
  superOverConfig: boolean;
  // Other format-specific configs (e.g., Test match innings count)
}

// --- Delivery Event Model ---
export interface DeliveryEvent {
  eventId: string; // Unique delivery/event ID
  matchId: string;
  inningsId: string;
  overNumber: number;
  ballSequence: number; // 1 to 6
  strikerId: string; // Player ID
  nonStrikerId: string; // Player ID
  bowlerId: string; // Player ID
  runsScored: number; // Runs scored by batters (0-6)
  extraType: 'Wide' | 'NoBall' | 'Bye' | 'LegBye' | 'Penalty' | 'None';
  extraRuns: number;
  wicketInfo: {
    isWicket: boolean;
    dismissalType: string; // e.g., 'Bowled', 'Caught', 'RunOut', 'LBW'
    dismissedPlayerId: string | null;
    fielderId: string | null;
    isBowlerWicket: boolean; // Does it count against the bowler?
  };
  timestamp: string; // ISO Date String
  commentary?: string;
  eventVersion: number; // For undo/correction system
}

// --- State Models ---
export interface InningsState {
  inningsId: string;
  totalRuns: number;
  totalWickets: number;
  totalOvers: number; // e.g., 10.2
  ballsFaced: number;
  currentStrikerId: string;
  currentNonStrikerId: string;
  currentBowlerId: string;
  isCompleted: boolean;
  // History for auditability
  eventHistory: DeliveryEvent[];
}

export interface MatchState {
  matchConfig: MatchConfig;
  inningsStates: Map<string, InningsState>; // Map of inningsId to InningsState
  // Global match state
  currentInningsId: string | null;
  matchStatus: 'Planning' | 'Ongoing' | 'Completed' | 'Abandoned' | 'NoResult';
  // Other match flow states (Toss, BattingFirst, etc.)
}

// --- Player/Team Data (Reusing types from data.ts for consistency) ---
// Assuming Team and Player interfaces from src/types/data.ts are available or imported.
// For independence, we define minimal required types here or rely on imports.
// Since the engine must be independent, we define the necessary structure.
export interface Team {
  id: string;
  name: string;
  // ... other required fields
}

export interface Player {
  id: string;
  fullName: string;
  // ... other required fields
}