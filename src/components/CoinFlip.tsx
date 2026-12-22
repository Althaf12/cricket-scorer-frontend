import { Box, Button, Stack, Typography } from '@mui/material'
import { useState } from 'react'

/** A coin to settle the toss when nobody has one. */
export function CoinFlip() {
  const [coin, setCoin] = useState<{ side: 'Heads' | 'Tails'; turns: number } | null>(null)
  const flip = () => {
    const heads = crypto.getRandomValues(new Uint8Array(1))[0] < 128
    setCoin({ side: heads ? 'Heads' : 'Tails', turns: (coin?.turns ?? 0) + 3 })
  }
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 2, px: 1 }}>
      <Box sx={{ perspective: 400 }}>
        <Box
          aria-hidden
          sx={{
            width: 52, height: 52, borderRadius: 99, display: 'grid', placeItems: 'center', fontWeight: 600, color: '#2a1c00', bgcolor: '#ffc247',
            boxShadow: 'inset 0 0 0 4px rgba(0,0,0,.16)', transition: 'transform 1s cubic-bezier(.2,.7,.3,1)', transform: `rotateX(${(coin?.turns ?? 0) * 360}deg)`,
          }}
        >
          {coin?.side[0] ?? '?'}
        </Box>
      </Box>
      <Button onClick={flip}>No coin? Flip one here</Button>
      <Typography role="status" sx={{ fontWeight: 600 }}>{coin?.side}</Typography>
    </Stack>
  )
}
