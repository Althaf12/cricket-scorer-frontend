import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/red-hat-display'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import { createTheme, type PaletteColor } from '@mui/material/styles'

declare module '@mui/material/styles' {
  interface Palette {
    /** Colours that follow a side through a match: scores, charts and crests. */
    sideA: PaletteColor
    sideB: PaletteColor
    /** The scoreboard is always a night scene, in both themes. */
    board: { base: string; raised: string; line: string; text: string; dim: string; amber: string; green: string; red: string }
  }
  interface PaletteOptions {
    sideA: { main: string }
    sideB: { main: string }
    board: Palette['board']
  }
  interface TypographyVariants {
    score: React.CSSProperties
  }
  interface TypographyVariantsOptions {
    score: React.CSSProperties
  }
}
declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    score: true
  }
}

/** For scores and other scoreboard figures. */
export const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif'

/** Frosted glass: a soft sheen over a see-through tint, blurred, with a lit top edge. The variables are set per theme below. */
export const pane = {
  background: 'var(--pane)', WebkitBackdropFilter: 'var(--blur)', backdropFilter: 'var(--blur)',
  border: '1px solid var(--edge)', boxShadow: 'var(--pane-light)',
} as const

const glass = {
  dark: {
    '--bg': '#070c19', '--tint': 'rgba(10, 18, 34, 0.7)', '--edge': 'rgba(226, 232, 255, 0.2)', '--key': 'rgba(226, 232, 255, 0.09)', '--field': 'rgba(4, 7, 18, 0.45)',
    '--sheen': 'rgba(255, 255, 255, 0.13)', '--sheen-end': 'rgba(255, 255, 255, 0.02)', '--glint': 'rgba(255, 255, 255, 0.22)',
    '--drop': '0 24px 48px -24px rgba(2, 4, 12, 0.75)', '--menu-drop': '0 24px 60px rgba(2, 4, 12, 0.6)',
    '--wash': 'radial-gradient(90% 70% at 0% 0%, rgba(70, 120, 230, 0.13), transparent 70%), radial-gradient(80% 70% at 100% 100%, rgba(40, 180, 110, 0.1), transparent 70%)', '--board-tint': '74%',
  },
  light: {
    '--bg': '#f1f5f3', '--tint': 'rgba(255, 255, 255, 0.62)', '--edge': 'rgba(16, 36, 28, 0.15)', '--key': 'rgba(255, 255, 255, 0.75)', '--field': 'rgba(255, 255, 255, 0.7)',
    '--sheen': 'rgba(255, 255, 255, 0.75)', '--sheen-end': 'rgba(255, 255, 255, 0.2)', '--glint': 'rgba(255, 255, 255, 0.95)',
    '--drop': '0 20px 40px -24px rgba(16, 36, 28, 0.35)', '--menu-drop': '0 24px 60px rgba(16, 36, 28, 0.22)',
    '--wash': 'radial-gradient(90% 70% at 0% 0%, rgba(40, 100, 210, 0.09), transparent 70%), radial-gradient(80% 70% at 100% 100%, rgba(20, 140, 80, 0.1), transparent 70%)', '--board-tint': '93%',
  },
}

const board = {
  base: '#081326', raised: '#12213c', line: 'rgba(160, 190, 235, 0.16)',
  text: '#f2f6fd', dim: '#9db0cd', amber: '#ffc247', green: '#3ddc84', red: '#ff6b63',
}

const heading = { fontFamily: '"Red Hat Display Variable", system-ui, sans-serif', fontWeight: 700, letterSpacing: '-0.015em', lineHeight: 1.15 }

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-theme' },
  defaultColorScheme: 'dark',
  colorSchemes: {
    dark: {
      palette: {
        primary: { main: '#3ddc84', contrastText: '#04210f' },
        secondary: { main: '#ffc247', contrastText: '#2a1c00' },
        error: { main: '#ff7a72', contrastText: '#2d0603' },
        warning: { main: '#ffb454' },
        success: { main: '#3ddc84' },
        info: { main: '#7db4ff' },
        background: { default: '#070c19', paper: '#101b30' },
        text: { primary: '#eaf1fb', secondary: '#9db0cd' },
        divider: 'rgba(160, 190, 235, 0.14)',
        sideA: { main: '#c98500' },
        sideB: { main: '#3987e5' },
        board,
      },
    },
    light: {
      palette: {
        primary: { main: '#0b7440', contrastText: '#ffffff' },
        secondary: { main: '#8f5800', contrastText: '#ffffff' },
        error: { main: '#c22f26' },
        warning: { main: '#9a5b00' },
        success: { main: '#0b7440' },
        info: { main: '#1f5fbf' },
        background: { default: '#f1f5f3', paper: '#fcfdfc' },
        text: { primary: '#0c1b30', secondary: '#50617c' },
        divider: 'rgba(20, 45, 85, 0.13)',
        sideA: { main: '#b26a00' },
        sideB: { main: '#2563eb' },
        board,
      },
    },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Instrument Sans Variable", system-ui, sans-serif',
    h1: { ...heading, fontSize: '2.125rem' },
    h2: { ...heading, fontSize: '1.3125rem' },
    h3: { ...heading, fontSize: '1.125rem', fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
    // Scoreboard figures keep their weight: they are the one loud thing on a screen
    score: { fontFamily: DISPLAY, letterSpacing: '0.005em', lineHeight: 1.1, fontWeight: 700, fontVariantNumeric: 'lining-nums' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
          ...glass.dark, '--blur': 'blur(26px) saturate(1.5)', '--pane': 'linear-gradient(155deg, var(--sheen), var(--sheen-end) 42%), var(--tint)',
          '--pane-light': 'inset 0 1px 0 var(--glint), var(--drop)',
        },
        "[data-theme='light']": glass.light,
        // Without background blur the panes need to be solid to stay readable
        '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': {
          ':root, [data-theme]': { '--tint': 'var(--mui-palette-background-paper)' },
        },
        // The body is clear: the colour wash sits behind it, over the colour on <html>
        html: { backgroundColor: 'var(--bg)' },
        body: { backgroundColor: 'transparent', WebkitTapHighlightColor: 'transparent', overscrollBehaviorY: 'none' },
        // A plain, still wash of colour behind the glass: enough for the panes to show, nothing to look at
        'body::before': { content: '""', position: 'fixed', inset: 0, zIndex: -1, background: 'var(--wash)', pointerEvents: 'none' },
        ':focus-visible': { outline: '2px solid var(--mui-palette-primary-main)', outlineOffset: 2 },
        '@media print': { '.no-print': { display: 'none !important' } },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
        },
      },
    },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: { styleOverrides: { root: { ...pane, borderRadius: 22 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 26, border: '1px solid var(--edge)', boxShadow: 'inset 0 1px 0 var(--glint), var(--menu-drop)' } } },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 18, border: '1px solid var(--edge)', boxShadow: 'inset 0 1px 0 var(--glint), var(--menu-drop)' } } },
    MuiAutocomplete: { styleOverrides: { paper: { borderRadius: 18, border: '1px solid var(--edge)', boxShadow: 'inset 0 1px 0 var(--glint), var(--menu-drop)' } } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 14, backgroundColor: 'var(--field)' } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 16 } } },
    MuiTableContainer: { styleOverrides: { root: { borderRadius: 'inherit' } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 999, minHeight: 42, paddingInline: 18 }, sizeLarge: { minHeight: 52, fontSize: '1rem', paddingInline: 26 }, sizeSmall: { minHeight: 34 } },
      // Green is for the main action and the selection: quieter buttons stay neutral
      variants: [
        {
          props: { variant: 'outlined', color: 'primary' },
          style: ({ theme: t }) => ({
            color: t.vars!.palette.text.primary,
            borderColor: 'var(--edge)',
            backgroundColor: 'var(--key)',
            '&:hover': { borderColor: t.vars!.palette.text.disabled, backgroundColor: t.vars!.palette.action.hover },
          }),
        },
        {
          props: { variant: 'text', color: 'primary' },
          style: ({ theme: t }) => ({ color: t.vars!.palette.text.primary, '&:hover': { backgroundColor: t.vars!.palette.action.hover } }),
        },
      ],
    },
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 44, borderColor: 'var(--edge)' } } },
    MuiTextField: { defaultProps: { fullWidth: true, size: 'medium' } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minWidth: 72 } } },
    MuiMenuItem: { styleOverrides: { root: { whiteSpace: 'normal', overflowWrap: 'anywhere' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    MuiTableCell: { styleOverrides: { root: ({ theme: t }) => ({ borderColor: t.vars!.palette.divider, '&:last-child:not(:first-of-type)': { paddingRight: 16 } }) } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 999 } } },
  },
})
