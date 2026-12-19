// src/types/data.ts
export interface Team {
  id: string; // Stable unique ID (UUID)
  shortName: string;
  name: string;
  logoUrl?: string;
  description: string;
  homeGround: string;
  createdAt: string; // ISO Date String
  updatedAt: string; // ISO Date String
  players: string[]; // Array of Player IDs
  captainId: string | null; // Player ID
  viceCaptainId: string | null; // Player ID
  wicketkeeperId: string | null; // Player ID
  isDeleted: boolean; // Soft delete
  // Sync metadata
  isLocal: boolean; // True if guest-created
  ownerUserId: string | null; // Eternivity user ID for cloud entities
}

export interface Player {
  id: string; // Stable unique ID (UUID)
  fullName: string;
  displayName: string;
  profileImageUrl?: string;
  battingStyle: 'Right-hand' | 'Left-hand';
  bowlingStyle: 'Right-arm fast' | 'Right-arm medium' | 'Right-arm off-spin' | 'Right-arm leg-spin' | 'Left-arm fast' | 'Left-arm medium' | 'Left-arm orthodox' | 'Left-arm wrist-spin' | 'Other';
  primaryRole: 'Batter' | 'Bowler' | 'All-rounder' | 'Wicketkeeper';
  jerseyNumber: number;
  dateOfBirth?: string; // ISO Date String
  notes?: string;
  isDeleted: boolean; // Soft delete
  // Sync metadata
  isLocal: boolean;
  ownerUserId: string | null;
}

export interface Tournament {
  id: string; // Stable unique ID (UUID)
  name: string;
  description: string;
  logoUrl?: string;
  startDate: string; // ISO Date String
  endDate: string; // ISO Date String
  venue: string;
  format: 'League' | 'Knockout' | 'Group stage followed by knockout' | 'Custom';
  participatingTeamIds: string[]; // Array of Team IDs
  matchSchedule: string[]; // Array of match IDs (placeholder)
  status: 'Planning' | 'Ongoing' | 'Completed';
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
  // Sync metadata
  isLocal: boolean;
  ownerUserId: string | null;
}