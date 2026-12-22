import type { Team, TeamInput } from '../types/roster'

/** Team names as people type them: surrounding and repeated spaces dropped. */
export const tidyName = (name: string) => name.trim().replace(/\s+/g, ' ')

/** The rule team names are unique by: case and spacing do not count. */
export const sameName = (a: string, b: string) => tidyName(a).toLowerCase() === tidyName(b).toLowerCase()

/** A saved team with this name, or a new one saved now so it can be picked next time. */
export async function teamFor(name: string, saved: Team[], create: (input: TeamInput) => Promise<Team>): Promise<Team> {
  return saved.find((t) => sameName(t.name, name))
    ?? create({ name: tidyName(name), shortName: null, description: null, logoUrl: null, homeGround: null })
}

export interface QuickForm {
  teamA: string
  teamB: string
  overs: number
  players: number
}

/** What stops a quick match from starting, or null. */
export function quickProblem({ teamA, teamB, overs, players }: QuickForm): string | null {
  if (!tidyName(teamA) || !tidyName(teamB)) return 'Name both teams'
  if (sameName(teamA, teamB)) return 'Use two different team names'
  if (!(overs >= 1 && overs <= 50)) return 'Overs must be between 1 and 50'
  if (!(players >= 2 && players <= 11)) return 'Players per side must be between 2 and 11'
  return null
}
