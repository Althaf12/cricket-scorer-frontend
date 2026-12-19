import { Team, Player, Tournament } from '../types/data';
import {
  getLocalTeams,
  saveLocalTeam,
  deleteLocalTeam,
  getTeamById,
  getLocalPlayers,
  saveLocalPlayer,
  deleteLocalPlayer,
  getPlayerById,
  getLocalTournaments,
  saveLocalTournament,
  deleteLocalTournament,
  getTournamentById,
} from './IndexedDBService';
import { remoteApiAdapter } from './RemoteApiAdapter';
import { enqueue } from './syncService';

export { getLocalTeams, getLocalPlayers, getLocalTournaments };

const validateTeam = (team: Team) => Boolean(team.name && team.shortName);
const validatePlayer = (player: Player) => Boolean(player.fullName && player.displayName);
const validateTournament = (tournament: Tournament) => Boolean(tournament.name && tournament.startDate && tournament.endDate);

export const dataService = {
  async getTeams(isLocal = true): Promise<Team[]> {
    if (isLocal) return getLocalTeams();
    return remoteApiAdapter.teams.list() as Promise<Team[]>;
  },
  async getTeamById(id: string): Promise<Team | null> {
    return getTeamById(id);
  },
  async createTeam(team: Team): Promise<Team> {
    if (!validateTeam(team)) throw new Error('Invalid Team data');
    if (!team.isLocal) {
      try {
        return await remoteApiAdapter.teams.create(team) as Team;
      } catch (error) {
        await enqueue({ entityType: 'team', localEntityId: team.id, operation: 'CREATE',
          status: 'FAILED', lastModifiedAt: new Date().toISOString(), payload: team,
          error: error instanceof Error ? error.message : 'Cloud create failed' });
        throw error;
      }
    }
    return saveLocalTeam(team);
  },
  async updateTeam(team: Team): Promise<Team> {
    if (!validateTeam(team)) throw new Error('Invalid Team data');
    if (!team.isLocal) return remoteApiAdapter.teams.update(team.id, team) as Promise<Team>;
    return saveLocalTeam(team);
  },
  async deleteTeam(id: string): Promise<void> {
    return deleteLocalTeam(id);
  },
  async getPlayers(isLocal = true): Promise<Player[]> {
    if (isLocal) return getLocalPlayers();
    return remoteApiAdapter.players.list() as Promise<Player[]>;
  },
  async getPlayerById(id: string): Promise<Player | null> {
    return getPlayerById(id);
  },
  async addPlayer(player: Player): Promise<Player> {
    if (!validatePlayer(player)) throw new Error('Invalid Player data');
    if (!player.isLocal) return remoteApiAdapter.players.create(player) as Promise<Player>;
    return saveLocalPlayer(player);
  },
  async createPlayer(player: Player): Promise<Player> {
    if (!validatePlayer(player)) throw new Error('Invalid Player data');
    if (!player.isLocal) return remoteApiAdapter.players.create(player) as Promise<Player>;
    return saveLocalPlayer(player);
  },
  async updatePlayer(player: Player): Promise<Player> {
    return saveLocalPlayer(player);
  },
  async deletePlayer(id: string): Promise<void> {
    return deleteLocalPlayer(id);
  },
  async getTournaments(isLocal = true): Promise<Tournament[]> {
    if (isLocal) return getLocalTournaments();
    return remoteApiAdapter.tournaments.list() as Promise<Tournament[]>;
  },
  async getTournamentById(id: string): Promise<Tournament | null> {
    return getTournamentById(id);
  },
  async createTournament(tournamentOrName: Tournament | string, isLocal = true): Promise<Tournament> {
    if (typeof tournamentOrName === 'string') {
      const now = new Date().toISOString();
      const tournament: Tournament = {
        id: crypto.randomUUID(),
        name: tournamentOrName,
        description: '',
        startDate: now,
        endDate: now,
        venue: '',
        format: 'Custom',
        participatingTeamIds: [],
        matchSchedule: [],
        status: 'Planning',
        createdAt: now,
        updatedAt: now,
        isDeleted: false,
        isLocal,
        ownerUserId: null,
      };
      return saveLocalTournament(tournament);
    }
    if (!validateTournament(tournamentOrName)) throw new Error('Invalid Tournament data');
    if (!tournamentOrName.isLocal) return remoteApiAdapter.tournaments.create(tournamentOrName) as Promise<Tournament>;
    return saveLocalTournament(tournamentOrName);
  },
  async updateTournament(tournament: Tournament): Promise<Tournament> {
    return saveLocalTournament(tournament);
  },
  async deleteTournament(id: string): Promise<void> {
    return deleteLocalTournament(id);
  },
};
