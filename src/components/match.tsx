import { Box, Chip, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { oversText } from '../engine/analytics'
import type { DeliveryView, InningsView, MatchView } from '../types/match'
import { ballLabel, matchLine, shortTeam, situation } from '../utils/text'
import { LinkCard } from './ui'

const CREST_COLOURS = ['#1d6b45', '#1f4f9a', '#8a3b12', '#6b2f86', '#0f6570', '#8f2440', '#59601a', '#40478f']

/** A shield with the team's logo, or its initials on a colour that always belongs to that name. */
export function Crest({ team, size = 40 }: { team: { name: string; shortName: string | null; logoUrl: string | null }; size?: number }) {
  const hash = [...team.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7)
  return (
    <Box
      aria-hidden
      sx={{
        width: size, height: size * 1.12, flexShrink: 0, display: 'grid', placeItems: 'center', overflow: 'hidden',
        color: '#fff', bgcolor: CREST_COLOURS[(Math.imul(hash, 2654435761) >>> 24) % CREST_COLOURS.length],
        backgroundImage: 'linear-gradient(105deg, rgba(255,255,255,.2) 0 50%, transparent 50%)',
        clipPath: 'polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%)',
      }}
    >
      {team.logoUrl ? (
        <Box component="img" src={team.logoUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <Typography variant="score" sx={{ fontSize: size * 0.4, mt: `-${size * 0.12}px` }}>{shortTeam(team).slice(0, 3)}</Typography>
      )}
    </Box>
  )
}

/** The night scoreboard: dark glass, lit from its top corners. Used for every live or headline score. */
export function Board({ children, flat }: { children: ReactNode; flat?: boolean }) {
  return (
    <Box
      sx={({ vars }) => ({
        color: vars!.palette.board.text, backgroundColor: 'color-mix(in srgb, ' + vars!.palette.board.base + ' var(--board-tint), transparent)', position: 'relative', overflow: 'hidden', isolation: 'isolate',
        WebkitBackdropFilter: 'var(--blur)', backdropFilter: 'var(--blur)',
        borderRadius: flat ? 0 : '26px', border: flat ? 0 : '1px solid rgba(226, 232, 255, 0.2)', boxShadow: flat ? 'none' : 'inset 0 1px 0 rgba(255, 255, 255, 0.24), var(--drop)',
        '&::before': {
          content: '""', position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none',
          background: `conic-gradient(from 118deg at 0% 0%, transparent 0deg, rgba(205,226,255,.13) 12deg, transparent 34deg),
            conic-gradient(from 208deg at 100% 0%, transparent 0deg, rgba(205,226,255,.13) 18deg, transparent 34deg),
            radial-gradient(120% 60% at 50% 118%, rgba(61,220,132,.28), transparent 70%)`,
        },
      })}
    >
      {children}
    </Box>
  )
}

export function BallChip({ ball, size = 34, onBoard }: { ball: DeliveryView; size?: number; onBoard?: boolean }) {
  const label = ballLabel(ball)
  const kind = ball.wicket ? 'wicket' : ball.boundary ? (ball.batterRuns === 6 ? 'six' : 'four') : ball.extraType !== 'NONE' ? 'extra' : 'plain'
  return (
    <Box
      component="span"
      sx={({ vars }) => {
        const { board, divider, text } = vars!.palette
        const look = {
          wicket: { bgcolor: board.red, color: '#2d0603' },
          six: { bgcolor: board.green, color: '#04210f' },
          four: { bgcolor: board.amber, color: '#2a1c00' },
          extra: { border: `1.5px solid ${onBoard ? board.amber : vars!.palette.secondary.main}`, color: onBoard ? board.amber : vars!.palette.secondary.main },
          plain: { border: `1.5px solid ${onBoard ? board.line : divider}`, color: onBoard ? board.text : text.primary },
        }[kind]
        return {
          height: size, minWidth: size, px: label.length > 2 ? 0.75 : 0, borderRadius: 99, flexShrink: 0,
          display: 'inline-grid', placeItems: 'center', fontSize: size * 0.4, fontWeight: 600, lineHeight: 1, ...look,
        }
      }}
    >
      {label}
    </Box>
  )
}

export function StatusChip({ view }: { view: MatchView }) {
  switch (view.match.status) {
    case 'ONGOING': return <LiveBadge />
    case 'PAUSED': return <Chip size="small" color="warning" variant="outlined" label="Paused" />
    case 'PLANNED': return <Chip size="small" variant="outlined" label="Upcoming" />
    case 'COMPLETED': return <Chip size="small" label="Result" />
    default: return <Chip size="small" label="Called off" />
  }
}

export const LiveBadge = ({ text = 'Live' }: { text?: string }) => (
  <Box
    component="span"
    sx={({ vars }) => ({
      display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1, height: 24, borderRadius: 99, fontSize: 12.5, fontWeight: 600,
      bgcolor: vars!.palette.board.red, color: '#2d0603',
      '&::before': { content: '""', width: 7, height: 7, borderRadius: 99, bgcolor: 'currentColor', animation: 'pulse 1.6s infinite' },
      '@keyframes pulse': { '50%': { opacity: 0.25 } },
    })}
  >
    {text}
  </Box>
)

export const scoreText = (i: InningsView) => `${i.totalRuns}/${i.wicketsLost}`

/** Every innings score of one side, for match cards and headers. */
export function SideScore({ view, teamId, size = 24 }: { view: MatchView; teamId: string; size?: number }) {
  const all = view.innings.filter((i) => i.battingTeamId === teamId)
  const main = all.find((i) => !i.superOver)
  const extra = all.filter((i) => i.superOver)
  if (!main) return null
  return (
    <Box sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
      <Typography component="span" variant="score" sx={{ fontSize: size }}>{scoreText(main)}</Typography>
      <Typography component="span" sx={{ opacity: 0.75, ml: 0.75, fontSize: size * 0.56 }}>
        ({oversText(main.legalBalls, view.match.ballsPerOver)})
      </Typography>
      {extra.map((i) => (
        <Typography key={i.id} component="div" sx={{ opacity: 0.8, fontSize: size * 0.54 }}>Super over {scoreText(i)}</Typography>
      ))}
    </Box>
  )
}

export function MatchCard({ view }: { view: MatchView }) {
  const { match, teams } = view
  return (
    <LinkCard to={`/matches/${match.id}`}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 1.5 }}>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{match.title || matchLine(match)}</Typography>
        <Stack direction="row" sx={{ gap: 0.75, flexShrink: 0 }}>
          {match.quick && <Chip size="small" variant="outlined" label="Quick" />}
          <StatusChip view={view} />
        </Stack>
      </Stack>
      <Stack sx={{ gap: 1 }}>
        {teams.map((t) => (
          <Stack key={t.id} direction="row" sx={{ alignItems: 'center', gap: 1.25, opacity: match.winnerTeamId && match.winnerTeamId !== t.id ? 0.72 : 1 }}>
            <Crest team={t} size={28} />
            <Typography sx={{ flex: 1, fontWeight: 500, overflowWrap: 'anywhere' }}>{t.name}</Typography>
            <SideScore view={view} teamId={t.id} />
          </Stack>
        ))}
      </Stack>
      <Typography variant="body2" sx={{ mt: 1.5, color: match.status === 'COMPLETED' ? 'text.primary' : 'text.secondary', fontWeight: 500 }}>
        {situation(view)}
      </Typography>
    </LinkCard>
  )
}

export const CardGrid = ({ children }: { children: ReactNode }) => (
  <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(auto-fill, minmax(320px, 1fr))' } }}>{children}</Box>
)

export const Initials = ({ name, image, size = 44 }: { name: string; image?: string | null; size?: number }) => (
  <Box
    aria-hidden
    sx={{
      width: size, height: size, borderRadius: 99, flexShrink: 0, display: 'grid', placeItems: 'center', overflow: 'hidden',
      bgcolor: 'action.selected', fontWeight: 600, fontSize: size * 0.36,
    }}
  >
    {image ? (
      <Box component="img" src={image} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    ) : (
      name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
    )}
  </Box>
)
