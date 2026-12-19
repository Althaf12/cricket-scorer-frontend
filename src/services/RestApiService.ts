// src/services/RestApiService.ts

/**
 * Mock implementation for Eternivity REST API calls.
 * In a real scenario, this would use fetch/axios to communicate with the backend.
 * It simulates API interaction for shared/cloud data (Eternivity SSO/MySQL).
 */

const mockCloudTeams: Team[] = [];
const mockCloudPlayers: Player[] = [];
const mockCloudTournaments: Tournament[] = [];
const mockCloudMatches: Match[] = [];
const mockCloudInnings: Innings[] = [];
const mockCloudMatchConfigs: MatchConfig[] = [];
const mockCloudMatchStates: MatchState[] = [];
const mockCloudDeliveryEvents: DeliveryEvent[] = [];

/**
 * Simulates fetching teams from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @returns Promise resolving to an array of Team objects.
 */
export const fetchCloudTeams = async (userId: string): Promise<Team[]> => {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));
  // Filter by user ownership in a real scenario
  return mockCloudTeams.filter(t => t.ownerUserId === userId && !t.isDeleted);
};

/**
 * Simulates creating a team in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param team The team object to create.
 * @returns Promise resolving to the created Team object.
 */
export const createCloudTeam = async (userId: string, team: Team): Promise<Team> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  // Ensure it's not marked as local for cloud storage
  const cloudTeam = { ...team, isLocal: false, ownerUserId: userId };
  mockCloudTeams.push(cloudTeam);
  return cloudTeam;
};

/**
 * Simulates updating a team in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param team The updated team object.
 * @returns Promise resolving to the updated Team object.
 */
export const updateCloudTeam = async (userId: string, team: Team): Promise<Team> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudTeams.findIndex(t => t.id === team.id && t.ownerUserId === userId);
  if (index !== -1) {
    mockCloudTeams[index] = { ...mockCloudTeams[index], ...team, updatedAt: new Date().toISOString() };
    return mockCloudTeams[index];
  }
  throw new Error("Cloud Team not found or ownership mismatch");
};

/**
 * Simulates deleting a team in the cloud/shared storage (soft delete).
 * @param userId The authenticated user ID.
 * @param teamId The ID of the team to delete.
 * @returns Promise resolving to void.
 */
export const deleteCloudTeam = async (userId: string, teamId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudTeams.findIndex(t => t.id === teamId && t.ownerUserId === userId);
  if (index !== -1) {
    mockCloudTeams[index] = { ...mockCloudTeams[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Team not found or ownership mismatch");
  }
};

// --- Player API Mock ---

/**
 * Simulates fetching players from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @returns Promise resolving to an array of Player objects.
 */
export const fetchCloudPlayers = async (userId: string): Promise<Player[]> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudPlayers.filter(p => p.ownerUserId === userId && !p.isDeleted);
};

/**
 * Simulates creating a player in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param player The player object to create.
 * @returns Promise resolving to the created Player object.
 */
export const createCloudPlayer = async (userId: string, player: Player): Promise<Player> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const cloudPlayer = { ...player, isLocal: false, ownerUserId: userId };
  mockCloudPlayers.push(cloudPlayer);
  return cloudPlayer;
};

/**
 * Simulates updating a player in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param player The updated player object.
 * @returns Promise resolving to the updated Player object.
 */
export const updateCloudPlayer = async (userId: string, player: Player): Promise<Player> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudPlayers.findIndex(p => p.id === player.id && p.ownerUserId === userId);
  if (index !== -1) {
    mockCloudPlayers[index] = { ...mockCloudPlayers[index], ...player, updatedAt: new Date().toISOString() };
    return mockCloudPlayers[index];
  }
  throw new Error("Cloud Player not found or ownership mismatch");
};

/**
 * Simulates deleting a player in the cloud/shared storage (soft delete).
 * @param userId The authenticated user ID.
 * @param playerId The ID of the player to delete.
 * @returns Promise resolving to void.
 */
export const deleteCloudPlayer = async (userId: string, playerId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudPlayers.findIndex(p => p.id === playerId && p.ownerUserId === userId);
  if (index !== -1) {
    mockCloudPlayers[index] = { ...mockCloudPlayers[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Player not found or ownership mismatch");
  }
};

// --- Tournament API Mock ---

/**
 * Simulates fetching tournaments from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @returns Promise resolving to an array of Tournament objects.
 */
export const fetchCloudTournaments = async (userId: string): Promise<Tournament[]> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudTournaments.filter(t => t.ownerUserId === userId && !t.isDeleted);
};

/**
 * Simulates creating a tournament in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param tournament The tournament object to create.
 * @returns Promise resolving to the created Tournament object.
 */
export const createCloudTournament = async (userId: string, tournament: Tournament): Promise<Tournament> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const cloudTournament = { ...tournament, isLocal: false, ownerUserId: userId };
  mockCloudTournaments.push(cloudTournament);
  return cloudTournament;
};

/**
 * Simulates updating a tournament in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param tournament The updated tournament object.
 * @returns Promise resolving to the updated Tournament object.
 */
export const updateCloudTournament = async (userId: string, tournament: Tournament): Promise<Tournament> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudTournaments.findIndex(t => t.id === tournament.id && t.ownerUserId === userId);
  if (index !== -1) {
    mockCloudTournaments[index] = { ...mockCloudTournaments[index], ...tournament, updatedAt: new Date().toISOString() };
    return mockCloudTournaments[index];
  }
  throw new Error("Cloud Tournament not found or ownership mismatch");
};

/**
 * Simulates deleting a tournament in the cloud/shared storage (soft delete).
 * @param userId The authenticated user ID.
 * @param tournamentId The ID of the tournament to delete.
 * @returns Promise resolving to void.
 */
export const deleteCloudTournament = async (userId: string, tournamentId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudTournaments.findIndex(t => t.id === tournamentId && t.ownerUserId === userId);
  if (index !== -1) {
    mockCloudTournaments[index] = { ...mockCloudTournaments[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Tournament not found or ownership mismatch");
  }
};

// --- Match API Mock ---

/**
 * Simulates fetching matches from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @returns Promise resolving to an array of Match objects.
 */
export const fetchCloudMatches = async (userId: string): Promise<Match[]> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudMatches.filter(m => m.ownerUserId === userId && !m.isDeleted);
};

/**
 * Simulates getting a match by ID from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param matchId The ID of the match.
 * @returns Promise resolving to the Match object or null.
 */
export const getCloudMatchById = async (userId: string, matchId: string): Promise<Match | null> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudMatches.find(m => m.id === matchId && m.ownerUserId === userId && !m.isDeleted) || null;
};

/**
 * Simulates creating a match in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param match The match object to create.
 * @returns Promise resolving to the created Match object.
 */
export const createCloudMatch = async (userId: string, match: Match): Promise<Match> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const cloudMatch = { ...match, isLocal: false, ownerUserId: userId };
  mockCloudMatches.push(cloudMatch);
  return cloudMatch;
};

/**
 * Simulates updating a match in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param match The updated match object.
 * @returns Promise resolving to the updated Match object.
 */
export const updateCloudMatch = async (userId: string, match: Match): Promise<Match> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudMatches.findIndex(m => m.id === match.id && m.ownerUserId === userId);
  if (index !== -1) {
    mockCloudMatches[index] = { ...mockCloudMatches[index], ...match, updatedAt: new Date().toISOString() };
    return mockCloudMatches[index];
  }
  throw new Error("Cloud Match not found or ownership mismatch");
};

/**
 * Simulates deleting a match in the cloud/shared storage (soft delete).
 * @param userId The authenticated user ID.
 * @param matchId The ID of the match to delete.
 * @returns Promise resolving to void.
 */
export const deleteCloudMatch = async (userId: string, matchId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudMatches.findIndex(m => m.id === matchId && m.ownerUserId === userId);
  if (index !== -1) {
    mockCloudMatches[index] = { ...mockCloudMatches[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Match not found or ownership mismatch");
  }
};

// --- Innings API Mock ---

/**
 * Simulates fetching innings from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @returns Promise resolving to an array of Innings objects.
 */
export const fetchCloudInnings = async (userId: string): Promise<Innings[]> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudInnings.filter(i => i.ownerUserId === userId && !i.isDeleted);
};

/**
 * Simulates getting an innings by ID from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param inningsId The ID of the innings.
 * @returns Promise resolving to the Innings object or null.
 */
export const getCloudInningsById = async (userId: string, inningsId: string): Promise<Innings | null> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudInnings.find(i => i.id === inningsId && i.ownerUserId === userId && !i.isDeleted) || null;
};

/**
 * Simulates saving/updating an innings in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param innings The innings object.
 * @returns Promise resolving to the saved Innings object.
 */
export const saveCloudInnings = async (userId: string, innings: Innings): Promise<Innings> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudInnings.findIndex(i => i.id === innings.id && i.ownerUserId === userId);
  if (index !== -1) {
    mockCloudInnings[index] = { ...mockCloudInnings[index], ...innings, updatedAt: new Date().toISOString() };
    return mockCloudInnings[index];
  }
  const cloudInnings = { ...innings, isLocal: false, ownerUserId: userId };
  mockCloudInnings.push(cloudInnings);
  return cloudInnings;
};

/**
 * Simulates deleting an innings in the cloud/shared storage (soft delete).
 * @param userId The authenticated user ID.
 * @param inningsId The ID of the innings to delete.
 * @returns Promise resolving to void.
 */
export const deleteCloudInnings = async (userId: string, inningsId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudInnings.findIndex(i => i.id === inningsId && i.ownerUserId === userId);
  if (index !== -1) {
    mockCloudInnings[index] = { ...mockCloudInnings[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Innings not found or ownership mismatch");
  }
};

// --- Match Config API Mock ---

/**
 * Simulates fetching match config from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param matchId The ID of the match.
 * @returns Promise resolving to the MatchConfig object or null.
 */
export const fetchCloudMatchConfig = async (userId: string, matchId: string): Promise<MatchConfig | null> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudMatchConfigs.find(c => c.matchId === matchId && c.ownerUserId === userId && !c.isDeleted) || null;
};

/**
 * Simulates saving/updating match config in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param config The match config object.
 * @returns Promise resolving to the saved MatchConfig object.
 */
export const saveCloudMatchConfig = async (userId: string, config: MatchConfig): Promise<MatchConfig> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudMatchConfigs.findIndex(c => c.matchId === config.matchId && c.ownerUserId === userId);
  if (index !== -1) {
    mockCloudMatchConfigs[index] = { ...mockCloudMatchConfigs[index], ...config, updatedAt: new Date().toISOString() };
    return mockCloudMatchConfigs[index];
  }
  const cloudConfig = { ...config, isLocal: false, ownerUserId: userId };
  mockCloudMatchConfigs.push(cloudConfig);
  return cloudConfig;
};

// --- Match State API Mock ---

/**
 * Simulates fetching match state from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param matchId The ID of the match.
 * @returns Promise resolving to the MatchState object or null.
 */
export const fetchCloudMatchState = async (userId: string, matchId: string): Promise<MatchState | null> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudMatchStates.find(s => s.matchId === matchId && s.ownerUserId === userId && !s.isDeleted) || null;
};

/**
 * Simulates saving/updating match state in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param state The match state object.
 * @returns Promise resolving to the saved MatchState object.
 */
export const saveCloudMatchState = async (userId: string, state: MatchState): Promise<MatchState> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudMatchStates.findIndex(s => s.matchId === state.matchId && s.ownerUserId === userId);
  if (index !== -1) {
    mockCloudMatchStates[index] = { ...mockCloudMatchStates[index], ...state, updatedAt: new Date().toISOString() };
    return mockCloudMatchStates[index];
  }
  const cloudState = { ...state, isLocal: false, ownerUserId: userId };
  mockCloudMatchStates.push(cloudState);
  return cloudState;
};

// --- Delivery Event API Mock ---

/**
 * Simulates fetching delivery events by match ID from the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param matchId The ID of the match.
 * @returns Promise resolving to an array of DeliveryEvent objects.
 */
export const fetchCloudDeliveryEventsByMatchId = async (userId: string, matchId: string): Promise<DeliveryEvent[]> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudDeliveryEvents.filter(e => e.matchId === matchId && e.ownerUserId === userId && !e.isDeleted);
};

/**
 * Simulates saving/updating a delivery event in the cloud/shared storage.
 * @param userId The authenticated user ID.
 * @param event The delivery event object.
 * @returns Promise resolving to the saved DeliveryEvent object.
 */
export const saveCloudDeliveryEvent = async (userId: string, event: DeliveryEvent): Promise<DeliveryEvent> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudDeliveryEvents.findIndex(e => e.eventId === event.eventId && e.ownerUserId === userId);
  if (index !== -1) {
    mockCloudDeliveryEvents[index] = { ...mockCloudDeliveryEvents[index], ...event, updatedAt: new Date().toISOString() };
    return mockCloudDeliveryEvents[index];
  }
  const cloudEvent = { ...event, isLocal: false, ownerUserId: userId };
  mockCloudDeliveryEvents.push(cloudEvent);
  return cloudEvent;
};

/**
 * Simulates deleting a delivery event in the cloud/shared storage (soft delete).
 * @param userId The authenticated user ID.
 * @param eventId The ID of the event to delete.
 * @returns Promise resolving to void.
 */
export const deleteCloudDeliveryEvent = async (userId: string, eventId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudDeliveryEvents.findIndex(e => e.eventId === eventId && e.ownerUserId === userId);
  if (index !== -1) {
    mockCloudDeliveryEvents[index] = { ...mockCloudDeliveryEvents[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Delivery Event not found or ownership mismatch");
  }
};

// --- Player API Mock ---

export const fetchCloudPlayers = async (userId: string): Promise<Player[]> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudPlayers.filter(p => p.ownerUserId === userId && !p.isDeleted);
};

export const createCloudPlayer = async (player: Player): Promise<Player> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const cloudPlayer = { ...player, isLocal: false };
  mockCloudPlayers.push(cloudPlayer);
  return cloudPlayer;
};

export const updateCloudPlayer = async (player: Player): Promise<Player> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudPlayers.findIndex(p => p.id === player.id && p.ownerUserId === player.ownerUserId);
  if (index !== -1) {
    mockCloudPlayers[index] = { ...mockCloudPlayers[index], ...player, updatedAt: new Date().toISOString() };
    return mockCloudPlayers[index];
  }
  throw new Error("Cloud Player not found or ownership mismatch");
};

export const deleteCloudPlayer = async (playerId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudPlayers.findIndex(p => p.id === playerId);
  if (index !== -1) {
    mockCloudPlayers[index] = { ...mockCloudPlayers[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Player not found");
  }
};

// --- Tournament API Mock ---

export const fetchCloudTournaments = async (userId: string): Promise<Tournament[]> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  return mockCloudTournaments.filter(t => t.ownerUserId === userId && !t.isDeleted);
};

export const createCloudTournament = async (tournament: Tournament): Promise<Tournament> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const cloudTournament = { ...tournament, isLocal: false };
  mockCloudTournaments.push(cloudTournament);
  return cloudTournament;
};

export const updateCloudTournament = async (tournament: Tournament): Promise<Tournament> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudTournaments.findIndex(t => t.id === tournament.id && t.ownerUserId === tournament.ownerUserId);
  if (index !== -1) {
    mockCloudTournaments[index] = { ...mockCloudTournaments[index], ...tournament, updatedAt: new Date().toISOString() };
    return mockCloudTournaments[index];
  }
  throw new Error("Cloud Tournament not found or ownership mismatch");
};

export const deleteCloudTournament = async (tournamentId: string): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 500));
  const index = mockCloudTournaments.findIndex(t => t.id === tournamentId);
  if (index !== -1) {
    mockCloudTournaments[index] = { ...mockCloudTournaments[index], isDeleted: true, updatedAt: new Date().toISOString() };
  } else {
    throw new Error("Cloud Tournament not found");
  }
};