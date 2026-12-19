import { Team, Player, Tournament } from '../types/data';

export interface CricketStorage {
  getTeams(): Promise<Team[]>;
  saveTeam(team: Team): Promise<Team>;
  deleteTeam(id: string): Promise<void>;
  getPlayers(): Promise<Player[]>;
  savePlayer(player: Player): Promise<Player>;
  deletePlayer(id: string): Promise<void>;
  getTournaments(): Promise<Tournament[]>;
  saveTournament(tournament: Tournament): Promise<Tournament>;
  deleteTournament(id: string): Promise<void>;
}
