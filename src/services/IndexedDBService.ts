// src/services/IndexedDBService.ts
/**
 * IndexedDB Service for local, guest-created data.
 * This service handles all local storage operations for Teams, Players, and Tournaments.
 */

import { Team, Player, Tournament } from '../types/data';
import { MatchConfig, MatchState, DeliveryEvent, InningsState } from '../types/scoring';

const DB_NAME = 'EternivityCricketDB';
const DB_VERSION = 2;
const STORES = {
  TEAMS: 'teams',
  PLAYERS: 'players',
  TOURNAMENTS: 'tournaments',
  MATCHES: 'matches',
  INNINGS: 'innings',
  DELIVERY_EVENTS: 'delivery_events',
  MATCH_CONFIGS: 'match_configs',
  MATCH_METADATA: 'match_metadata',
  LOCAL_PREFS: 'local_prefs',
  SYNC_QUEUE: 'sync_queue',
};

let db: IDBDatabase | null = null;

/**
 * Opens or initializes the IndexedDB connection.
 * @returns {Promise<IDBDatabase>} The database instance.
 */
export const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (db) {
      return resolve(db);
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const dbInstance = (event.target as IDBOpenDBRequest).result;
      // Create object stores if they don't exist
      if (!dbInstance.objectStoreNames.contains(STORES.TEAMS)) dbInstance.createObjectStore(STORES.TEAMS, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.PLAYERS)) dbInstance.createObjectStore(STORES.PLAYERS, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.TOURNAMENTS)) dbInstance.createObjectStore(STORES.TOURNAMENTS, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.MATCHES)) dbInstance.createObjectStore(STORES.MATCHES, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.INNINGS)) dbInstance.createObjectStore(STORES.INNINGS, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.DELIVERY_EVENTS)) dbInstance.createObjectStore(STORES.DELIVERY_EVENTS, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.MATCH_CONFIGS)) dbInstance.createObjectStore(STORES.MATCH_CONFIGS, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.MATCH_METADATA)) dbInstance.createObjectStore(STORES.MATCH_METADATA, { keyPath: 'id' });
      if (!dbInstance.objectStoreNames.contains(STORES.LOCAL_PREFS)) dbInstance.createObjectStore(STORES.LOCAL_PREFS, { keyPath: 'key' });
      if (!dbInstance.objectStoreNames.contains(STORES.SYNC_QUEUE)) dbInstance.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id' });
    };

    request.onsuccess = (event) => {
      db = (event.target as IDBOpenDBRequest).result;
      resolve(db);
    };

    request.onerror = (event) => {
      console.error("IndexedDB error:", (event.target as IDBRequest).error);
      reject(new Error("Failed to open IndexedDB"));
    };
  });
};

export const getLocalMatches = async (): Promise<any[]> => {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORES.MATCHES], 'readonly');
    const request = transaction.objectStore(STORES.MATCHES).getAll();
    request.onsuccess = () => resolve(request.result as any[]);
    request.onerror = () => reject(request.error);
  });
};

/**
 * Generic helper to perform transactions.
 * @param storeName The name of the object store.
 * @param mode 'readonly' or 'readwrite'.
 * @param callback Function to execute within the transaction.
 * @returns {Promise<any>} The result of the transaction callback.
 */
const runTransaction = async (storeName: string, mode: IDBTransactionMode, callback: (store: IDBObjectStore) => Promise<any>): Promise<any> => {
  const database = await openDB();
  return new Promise(async (resolve, reject) => {
    const transaction = database.transaction([storeName], mode);
    const store = transaction.objectStore(storeName);

    transaction.oncomplete = () => resolve(null); // Resolve after transaction completes
    transaction.onerror = (event) => reject(event.target.error);

    try {
      const result = await callback(store);
      resolve(result);
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  });
};

// --- Innings Operations ---

export const getLocalInnings = async (): Promise<Innings[]> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.INNINGS], 'readonly');
    const store = transaction.objectStore(STORES.INNINGS);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result as Innings[]);
    request.onerror = () => reject(request.error);
  });
};

export const getInningsById = async (inningsId: string): Promise<Innings | null> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.INNINGS], 'readonly');
    const store = transaction.objectStore(STORES.INNINGS);
    const request = store.get(inningsId);

    request.onsuccess = () => resolve(request.result as Innings | undefined);
    request.onerror = () => reject(request.error);
  });
};

export const saveLocalInnings = async (innings: Innings): Promise<Innings> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.INNINGS], 'readwrite');
    const store = transaction.objectStore(STORES.INNINGS);
    const request = store.put(innings);

    request.onsuccess = () => resolve(innings);
    request.onerror = () => reject(request.error);
  });
};

export const deleteLocalInnings = async (inningsId: string): Promise<void> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.INNINGS], 'readwrite');
    const store = transaction.objectStore(STORES.INNINGS);
    const request = store.delete(inningsId);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// --- Match State Operations ---

export const exportMatchData = async (matchId: string): Promise<object> => {
  const config = await getMatchConfigById(matchId);
  const state = await getMatchStateById(matchId);
  const innings = await getLocalInnings();
  const events = await getDeliveryEventsByMatchId(matchId);

  // Filter innings and events belonging to this matchId
  const matchInnings = innings.filter(i => i.matchId === matchId);
  const matchEvents = events.filter(e => e.matchId === matchId);

  return {
    matchConfig: config,
    matchState: state,
    innings: matchInnings,
    deliveryEvents: matchEvents,
  };
};

export const saveMatchState = async (state: MatchState): Promise<MatchState> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.MATCH_METADATA], 'readwrite');
    const store = transaction.objectStore(STORES.MATCH_METADATA);
    const request = store.put(state);

    request.onsuccess = () => resolve(state);
    request.onerror = () => reject(request.error);
  });
};

export const deleteMatchState = async (matchId: string): Promise<void> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.MATCH_METADATA], 'readwrite');
    const store = transaction.objectStore(STORES.MATCH_METADATA);
    const request = store.delete(matchId);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getMatchConfigById = async (matchId: string): Promise<MatchConfig | null> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.MATCH_CONFIGS], 'readonly');
    const store = transaction.objectStore(STORES.MATCH_CONFIGS);
    const request = store.get(matchId);

    request.onsuccess = () => resolve(request.result as MatchConfig | undefined);
    request.onerror = () => reject(request.error);
  });
};

export const saveMatchConfig = async (config: MatchConfig): Promise<MatchConfig> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.MATCH_CONFIGS], 'readwrite');
    const store = transaction.objectStore(STORES.MATCH_CONFIGS);
    const request = store.put(config);

    request.onsuccess = () => resolve(config);
    request.onerror = () => reject(request.error);
  });
};

// --- Team Operations ---

export const getLocalTeams = async (): Promise<Team[]> => {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORES.TEAMS], 'readonly');
    const request = transaction.objectStore(STORES.TEAMS).getAll();
    request.onsuccess = () => resolve(request.result as Team[]);
    request.onerror = () => reject(request.error);
  });
};

export const getTeamById = async (teamId: string): Promise<Team | null> => {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORES.TEAMS], 'readonly');
    const request = transaction.objectStore(STORES.TEAMS).get(teamId);
    request.onsuccess = () => resolve((request.result as Team | undefined) || null);
    request.onerror = () => reject(request.error);
  });
};

export const saveLocalTeam = async (team: Team): Promise<Team> => {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORES.TEAMS], 'readwrite');
    transaction.objectStore(STORES.TEAMS).put(team);
    transaction.oncomplete = () => resolve(team);
    transaction.onerror = () => reject(transaction.error);
  });
};

export const deleteLocalTeam = async (teamId: string): Promise<void> => {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORES.TEAMS], 'readwrite');
    transaction.objectStore(STORES.TEAMS).delete(teamId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
};

// --- Player Operations ---

export const getLocalPlayers = async (): Promise<Player[]> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.PLAYERS], 'readonly');
    const store = transaction.objectStore(STORES.PLAYERS);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result as Player[]);
    request.onerror = () => reject(request.error);
  });
};

export const getPlayerById = async (playerId: string): Promise<Player | null> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.PLAYERS], 'readonly');
    const store = transaction.objectStore(STORES.PLAYERS);
    const request = store.get(playerId);

    request.onsuccess = () => resolve(request.result as Player | undefined);
    request.onerror = () => reject(request.error);
  });
};

export const saveLocalPlayer = async (player: Player): Promise<Player> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.PLAYERS], 'readwrite');
    const store = transaction.objectStore(STORES.PLAYERS);
    const request = store.put(player);

    request.onsuccess = () => resolve(player);
    request.onerror = () => reject(request.error);
  });
};

export const deleteLocalPlayer = async (playerId: string): Promise<void> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.PLAYERS], 'readwrite');
    const store = transaction.objectStore(STORES.PLAYERS);
    const request = store.delete(playerId);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// --- Tournament Operations ---

export const getLocalTournaments = async (): Promise<Tournament[]> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.TOURNAMENTS], 'readonly');
    const store = transaction.objectStore(STORES.TOURNAMENTS);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result as Tournament[]);
    request.onerror = () => reject(request.error);
  });
};

export const getTournamentById = async (tournamentId: string): Promise<Tournament | null> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.TOURNAMENTS], 'readonly');
    const store = transaction.objectStore(STORES.TOURNAMENTS);
    const request = store.get(tournamentId);

    request.onsuccess = () => resolve(request.result as Tournament | undefined);
    request.onerror = () => reject(request.error);
  });
};

export const saveLocalTournament = async (tournament: Tournament): Promise<Tournament> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.TOURNAMENTS], 'readwrite');
    const store = transaction.objectStore(STORES.TOURNAMENTS);
    const request = store.put(tournament);

    request.onsuccess = () => resolve(tournament);
    request.onerror = () => reject(request.error);
  });
};

export const deleteLocalTournament = async (tournamentId: string): Promise<void> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.TOURNAMENTS], 'readwrite');
    const store = transaction.objectStore(STORES.TOURNAMENTS);
    const request = store.delete(tournamentId);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getDeliveryEventsByMatchId = async (matchId: string): Promise<DeliveryEvent[]> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.DELIVERY_EVENTS], 'readonly');
    const store = transaction.objectStore(STORES.DELIVERY_EVENTS);
    // IndexedDB doesn't support direct filtering by property, so we fetch all and filter in memory.
    const request = store.getAll();

    request.onsuccess = () => {
      const allEvents = request.result as DeliveryEvent[];
      resolve(allEvents.filter(e => e.matchId === matchId));
    };
    request.onerror = () => reject(request.error);
  });
};

export const saveDeliveryEvent = async (event: DeliveryEvent): Promise<DeliveryEvent> => {
  const dbInstance = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = dbInstance.transaction([STORES.DELIVERY_EVENTS], 'readwrite');
    const store = transaction.objectStore(STORES.DELIVERY_EVENTS);
    const request = store.put(event);

    request.onsuccess = () => resolve(event);
    request.onerror = () => reject(request.error);
  });
};