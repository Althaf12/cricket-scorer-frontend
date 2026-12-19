import { Box, Stack, Typography, useTheme } from '@mui/material'
import { useEffect, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { oversOf, type Over } from '../engine/analytics'
import type { InningsView, MatchView } from '../types/match'
import { plural, shortTeam } from '../utils/text'

/** Two charts of a match: the total over by over, and the runs in each over. Overs are read with a pointer or the arrow keys. */

const H = 260
const PAD = { top: 16, right: 14, bottom: 30, left: 38 }
const PLOT_H = H - PAD.top - PAD.bottom

const plotOf = (width: number) => width - PAD.left - PAD.right

/** Drawn at its real width, so text keeps its size on a phone. */
function useWidth() {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [width, setWidth] = useState(320)
  useEffect(() => {
    if (!element) return
    const watch = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)))
    watch.observe(element)
    return () => watch.disconnect()
  }, [element])
  return [setElement, width] as const
}

interface Series {
  innings: InningsView
  name: string
  colour: string
  overs: Over[]
}

function useSeries(view: MatchView): Series[] {
  const { vars } = useTheme()
  return view.innings
    .filter((i) => !i.superOver && i.deliveries.length > 0)
    .map((innings) => {
      const n = view.teams.findIndex((t) => t.id === innings.battingTeamId)
      return { innings, name: shortTeam(view.teams[n]), colour: (n === 0 ? vars!.palette.sideA : vars!.palette.sideB).main, overs: oversOf(innings) }
    })
}

/** Round steps that give about four gridlines. */
function ticks(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200].find((s) => max / s <= 5) ?? 500
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

export function TotalsChart({ view }: { view: MatchView }) {
  const series = useSeries(view)
  const [attach, width] = useWidth()
  const plot = plotOf(width)
  const { vars } = useTheme()
  const overs = view.match.oversPerInnings
  const scale = ticks(Math.max(...series.map((s) => s.innings.totalRuns), 1))
  const top = scale.at(-1)!
  const x = (over: number) => PAD.left + (over / overs) * plot
  const y = (runs: number) => PAD.top + PLOT_H - (runs / top) * PLOT_H
  /** An unfinished over ends part of the way along. */
  const endOf = (o: Over) => o.number + o.balls.filter((b) => b.countsAsBall).length / view.match.ballsPerOver
  return (
    <Frame attach={attach} width={width} title="Total runs" series={series} overs={overs} scale={scale} y={y} x={(i) => x(i + 1)}>
      {(active) => (
        <>
          {series.map((s) => (
            <g key={s.innings.id}>
              <polyline
                fill="none" stroke={s.colour} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
                points={[`${x(0)},${y(0)}`, ...s.overs.map((o) => `${x(endOf(o))},${y(o.total)}`)].join(' ')}
              />
              {s.overs.filter((o) => o.wickets > 0).map((o) => (
                <circle key={o.number} cx={x(endOf(o))} cy={y(o.total)} r={4.5} fill={s.colour} stroke={vars!.palette.background.paper} strokeWidth={2} />
              ))}
            </g>
          ))}
          {active !== null && <line x1={x(active + 1)} x2={x(active + 1)} y1={PAD.top} y2={PAD.top + PLOT_H} stroke={vars!.palette.text.secondary} />}
        </>
      )}
    </Frame>
  )
}

export function OversChart({ view }: { view: MatchView }) {
  const series = useSeries(view)
  const [attach, width] = useWidth()
  const plot = plotOf(width)
  const { vars } = useTheme()
  const overs = view.match.oversPerInnings
  const scale = ticks(Math.max(...series.flatMap((s) => s.overs.map((o) => o.runs)), 4))
  const top = scale.at(-1)!
  const band = plot / overs
  const y = (runs: number) => PAD.top + PLOT_H - (runs / top) * PLOT_H
  const gap = band > 8 ? 2 : 1
  const bar = Math.min(24, (band * 0.78 - gap * (series.length - 1)) / Math.max(series.length, 1))
  const middle = (over: number) => PAD.left + band * (over + 0.5)
  const left = (over: number, n: number) => middle(over) - (bar * series.length + gap * (series.length - 1)) / 2 + n * (bar + gap)
  return (
    <Frame attach={attach} width={width} title="Runs per over" series={series} overs={overs} scale={scale} y={y} x={middle}>
      {(active) => (
        <>
          {active !== null && <rect x={middle(active) - band / 2} y={PAD.top} width={band} height={PLOT_H} fill={vars!.palette.action.hover} />}
          {series.map((s, n) => s.overs.map((o) => (
            <g key={`${s.innings.id}-${o.number}`}>
              {o.runs > 0 && <path d={column(left(o.number, n), y(o.runs), bar, y(0) - y(o.runs))} fill={s.colour} />}
              {bar >= 5 && Array.from({ length: o.wickets }, (_, w) => (
                <circle key={w} cx={left(o.number, n) + bar / 2} cy={y(o.runs) - 7 - w * 9} r={3.5} fill={vars!.palette.text.primary} />
              ))}
            </g>
          )))}
        </>
      )}
    </Frame>
  )
}

/** A bar with rounded top corners, square on the baseline. */
function column(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`
}

function Frame({ attach, width, title, series, overs, scale, x, y, children }: {
  attach: (element: HTMLElement | null) => void
  width: number
  title: string
  series: Series[]
  overs: number
  scale: number[]
  /** Centre of what belongs to an over. */
  x: (over: number) => number
  y: (value: number) => number
  children: (active: number | null) => ReactNode
}) {
  const [active, setActive] = useState<number | null>(null)
  const { vars } = useTheme()
  const ink = vars!.palette.text.secondary
  const every = [1, 2, 5, 10].find((s) => overs / s <= plotOf(width) / 32) ?? 10

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const at = ((e.clientX - box.left) / box.width) * width
    setActive(Math.max(0, Math.min(overs - 1, Math.floor(((at - PAD.left) / plotOf(width)) * overs))))
  }
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    setActive((a) => Math.max(0, Math.min(overs - 1, (a ?? (step > 0 ? -1 : overs)) + step)))
  }
  return (
    <Box ref={attach}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography variant="h3">{title}</Typography>
        <Stack direction="row" sx={{ gap: 2 }}>
          {series.map((s) => (
            <Stack key={s.innings.id} direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: s.colour }} />
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.name}</Typography>
            </Stack>
          ))}
          <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 9, height: 9, borderRadius: 9, bgcolor: 'text.secondary' }} />
            <Typography variant="body2" color="text.secondary">Wicket</Typography>
          </Stack>
        </Stack>
      </Stack>
      <Box
        component="svg" viewBox={`0 0 ${width} ${H}`} tabIndex={0} role="img"
        aria-label={`${title}. The same figures are in the over by over table below.`}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onKeyDown={keys}
        sx={{ width: '100%', display: 'block', touchAction: 'pan-y', borderRadius: 2 }}
      >
        {scale.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke={vars!.palette.divider} />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill={ink}>{v}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor(overs / every) }, (_, i) => (i + 1) * every).map((o) => (
          <text key={o} x={x(o - 1)} y={H - 10} textAnchor="middle" fontSize={12} fill={ink}>{o}</text>
        ))}
        {children(active)}
      </Box>
      <Typography variant="body2" role="status" sx={{ minHeight: 24, mt: 0.5 }}>
        {active === null ? (
          <Box component="span" sx={{ color: 'text.secondary' }}>Overs along the bottom. Point at an over for its figures.</Box>
        ) : (
          <>
            <b>Over {active + 1}</b>
            {series.map((s) => {
              const o = s.overs.find((over) => over.number === active)
              return (
                <Box component="span" key={s.innings.id} sx={{ ml: 2 }}>
                  {s.name}: {o ? `${plural(o.runs, 'run')}${o.wickets ? `, ${plural(o.wickets, 'wicket')}` : ''}, total ${o.total}/${o.totalWickets}` : 'not bowled'}
                </Box>
              )
            })}
          </>
        )}
      </Typography>
    </Box>
  )
}
