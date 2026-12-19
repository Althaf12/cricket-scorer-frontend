import { ballTotal } from '../engine/analytics'
import type { MatchView } from '../types/match'
import { describeBall, DISMISSALS, namesIn, shortTeam } from './text'

function download(data: Blob, name: string) {
  const url = URL.createObjectURL(data)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const fileName = (view: MatchView, ending: string) =>
  `${view.teams.map(shortTeam).join('-v-')}-${view.match.matchDate ?? view.match.createdAt.slice(0, 10)}.${ending}`.replace(/[^\w.-]/g, '')

/** Quotes a value, and defuses text that a spreadsheet would run as a formula. */
export function csvCell(value: string | number): string {
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** One row for every ball of the match. */
export function ballsCsv(view: MatchView): string {
  const name = namesIn(view)
  const rows: (string | number)[][] = [
    ['Innings', 'Batting team', 'Over', 'Ball', 'Striker', 'Non-striker', 'Bowler', 'Bat runs', 'Extras', 'Extra type', 'Penalty', 'Total', 'Dismissal', 'Player out', 'Fielder', 'Description', 'Comment'],
  ]
  for (const i of view.innings) {
    let over = -1
    let ball = 0
    for (const d of i.deliveries) {
      ball = d.overNumber === over ? ball + 1 : 1
      over = d.overNumber
      rows.push([
        i.inningsNumber, view.teams.find((t) => t.id === i.battingTeamId)!.name, over + 1, ball, name(d.strikerId), name(d.nonStrikerId), name(d.bowlerId),
        d.batterRuns, d.extraRuns, d.extraType === 'NONE' ? '' : d.extraType, d.penaltyRuns, ballTotal(d),
        d.dismissalType ? DISMISSALS[d.dismissalType] : '', name(d.dismissedPlayerId), name(d.fielderId), describeBall(d, name, view.match.noBallRuns), d.commentary ?? '',
      ])
    }
  }
  // The mark at the start makes Excel read accented names correctly.
  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n')
}

export const downloadCsv = (view: MatchView) => download(new Blob([ballsCsv(view)], { type: 'text/csv;charset=utf-8' }), fileName(view, 'csv'))

/** Saves what is on screen in this element as a picture. */
export async function downloadImage(element: HTMLElement, view: MatchView) {
  const { toBlob } = await import('html-to-image')
  const image = await toBlob(element, { pixelRatio: 2 })
  if (!image) throw new Error('The picture could not be made')
  download(image, fileName(view, 'png'))
}
