import { Box, Button, ButtonBase, Stack, Typography } from '@mui/material'
import { EllipsisVertical, Undo2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { BallInput } from '../../types/match'
import { Sheet } from '../ui'

export type Entry = Partial<Pick<BallInput, 'batterRuns' | 'boundary' | 'extraType' | 'extraRuns' | 'secondaryExtraType'>>

type Panel = 'wide' | 'no-ball' | 'bye' | 'leg-bye' | 'other'

interface Choice {
  label: string
  entry: Entry
}

/** Even rows: words two to a row, four numbers in one. */
const columns = (choices: Choice[]) => (choices.length === 1 ? 1 : choices.some((c) => c.label.length > 5) ? 2 : choices.length === 4 ? 4 : 3)

/** The scorer's keys. One tap for runs; one more for anything unusual. */
export function RunPad({ wideRuns, noBallRuns, canUndo, onBall, onWicket, onUndo, onMore }: {
  wideRuns: number
  noBallRuns: number
  canUndo: boolean
  onBall: (entry: Entry) => void
  onWicket: () => void
  onUndo: () => void
  onMore: () => void
}) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const pick = (entry: Entry) => {
    setPanel(null)
    onBall(entry)
  }
  const runs = (n: number) => () => pick({ batterRuns: n })
  const noBall = (batterRuns: number, boundary = false): Entry => ({ extraType: 'NO_BALL', extraRuns: noBallRuns, batterRuns, boundary })
  const noBallByes = (n: number, kind: 'BYE' | 'LEG_BYE'): Entry => ({ extraType: 'NO_BALL', extraRuns: noBallRuns + n, secondaryExtraType: kind })

  const panels: Record<Panel, { title: string; groups: { label?: string; choices: Choice[] }[] }> = {
    'wide': {
      title: 'Wide',
      groups: [{ label: 'Runs the batters also ran, or 4 if it reached the rope', choices: [0, 1, 2, 3, 4].map((n) => ({ label: n ? `Wide + ${n}` : 'Just the wide', entry: { extraType: 'WIDE', extraRuns: wideRuns + n } })) }],
    },
    'no-ball': {
      title: 'No-ball',
      groups: [
        { choices: [{ label: 'Just the no-ball', entry: noBall(0) }] },
        { label: 'And off the bat', choices: [1, 2, 3].map((n) => ({ label: `${n}`, entry: noBall(n) })).concat([{ label: 'FOUR', entry: noBall(4, true) }, { label: 'SIX', entry: noBall(6, true) }]) },
        { label: 'And byes', choices: [1, 2, 3, 4].map((n) => ({ label: `${n}`, entry: noBallByes(n, 'BYE') })) },
        { label: 'And leg byes', choices: [1, 2, 3, 4].map((n) => ({ label: `${n}`, entry: noBallByes(n, 'LEG_BYE') })) },
      ],
    },
    'bye': { title: 'Byes', groups: [{ choices: [1, 2, 3, 4].map((n) => ({ label: `${n}`, entry: { extraType: 'BYE', extraRuns: n } })) }] },
    'leg-bye': { title: 'Leg byes', groups: [{ choices: [1, 2, 3, 4].map((n) => ({ label: `${n}`, entry: { extraType: 'LEG_BYE', extraRuns: n } })) }] },
    'other': { title: 'Other runs', groups: [{ label: 'All run, without a boundary', choices: [4, 5, 6, 7].map((n) => ({ label: `${n}`, entry: { batterRuns: n } })) }] },
  }
  const open = panel && panels[panel]

  return (
    <Box sx={{ p: { xs: 1.25, sm: 2 }, display: 'grid', gap: 1, gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
      {[0, 1, 2, 3].map((n) => <Key key={n} onClick={runs(n)} label={n === 0 ? 'Dot ball' : undefined} big>{n}</Key>)}
      <Key onClick={() => pick({ batterRuns: 4, boundary: true })} look="four" label="Four" big>4</Key>
      <Key onClick={() => pick({ batterRuns: 6, boundary: true })} look="six" label="Six" big>6</Key>
      <Key onClick={() => setPanel('other')} label="Other runs">Other</Key>
      <Key onClick={onWicket} look="wicket">Wicket</Key>
      <Key onClick={() => setPanel('wide')} look="extra">Wide</Key>
      <Key onClick={() => setPanel('no-ball')} look="extra">No-ball</Key>
      <Key onClick={() => setPanel('bye')} look="extra">Byes</Key>
      <Key onClick={() => setPanel('leg-bye')} look="extra">Leg byes</Key>
      <Button color="inherit" variant="outlined" startIcon={<Undo2 size={19} />} onClick={onUndo} disabled={!canUndo} sx={{ gridColumn: 'span 2', minHeight: 48, borderColor: 'divider' }}>Undo</Button>
      <Button color="inherit" variant="outlined" startIcon={<EllipsisVertical size={19} />} onClick={onMore} sx={{ gridColumn: 'span 2', minHeight: 48, borderColor: 'divider' }}>More</Button>

      <Sheet open={!!open} title={open?.title ?? ''} onClose={() => setPanel(null)} width="xs">
        <Stack sx={{ gap: 2, pb: 1 }}>
          {open?.groups.map((g, i) => (
            <Box key={i} role="group" aria-label={g.label ?? open.title}>
              {g.label && <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>{g.label}</Typography>}
              <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: `repeat(${columns(g.choices)}, minmax(0, 1fr))` }}>
                {g.choices.map((c) => <Button key={c.label} variant="outlined" color="inherit" size="large" onClick={() => pick(c.entry)} sx={{ px: 1, minWidth: 0, ...(c.label.startsWith('Just') && { gridColumn: '1 / -1' }) }}>{c.label}</Button>)}
              </Box>
            </Box>
          ))}
        </Stack>
      </Sheet>
    </Box>
  )
}

function Key({ children, onClick, look = 'plain', big, label }: { children: ReactNode; onClick: () => void; look?: 'plain' | 'four' | 'six' | 'wicket' | 'extra'; big?: boolean; label?: string }) {
  return (
    <ButtonBase
      onClick={onClick} aria-label={label}
      sx={({ vars }) => {
        const { board, action, secondary } = vars!.palette
        const looks = {
          plain: { bgcolor: 'var(--key)', borderColor: 'var(--edge)' },
          extra: { bgcolor: 'var(--key)', borderColor: 'var(--edge)', color: secondary.main },
          four: { bgcolor: board.amber, borderColor: 'transparent', color: '#2a1c00' },
          six: { bgcolor: board.green, borderColor: 'transparent', color: '#04210f' },
          wicket: { bgcolor: board.red, borderColor: 'transparent', color: '#2d0603' },
        }
        return {
          minHeight: { xs: 62, md: 72 }, borderRadius: '20px', border: '1px solid', boxShadow: 'inset 0 1px 0 var(--glint)', fontWeight: 600, fontSize: big ? 34 : 16,
          fontFamily: big ? '"Barlow Condensed", sans-serif' : 'inherit', transition: 'transform .08s, background-color .15s',
          '&:active': { transform: 'scale(.95)' },
          ...looks[look],
          ...(look === 'plain' || look === 'extra' ? { '&:hover': { bgcolor: action.hover } } : {}),
        }
      }}
    >
      {children}
    </ButtonBase>
  )
}
