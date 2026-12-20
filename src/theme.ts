import '@fontsource-variable/manrope'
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

export const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif'

const board = {
  base: '#081326', raised: '#12213c', line: 'rgba(160, 190, 235, 0.16)',
  text: '#f2f6fd', dim: '#9db0cd', amber: '#ffc247', green: '#3ddc84', red: '#ff6b63',
}

const heading = { fontFamily: DISPLAY, fontWeight: 600, letterSpacing: '0.005em', lineHeight: 1.1 }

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
        background: { default: '#060e1c', paper: '#0e1a2e' },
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
        background: { default: '#eef2f8', paper: '#ffffff' },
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
    fontFamily: '"Manrope Variable", system-ui, sans-serif',
    h1: { ...heading, fontSize: '2.5rem' },
    h2: { ...heading, fontSize: '1.75rem' },
    h3: { ...heading, fontSize: '1.375rem', fontWeight: 500 },
    subtitle2: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
    // Scoreboard figures keep their weight: they are the one loud thing on a screen
    score: { ...heading, fontWeight: 700, fontVariantNumeric: 'lining-nums' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { WebkitTapHighlightColor: 'transparent', overscrollBehaviorY: 'none' },
        ':focus-visible': { outline: '2px solid var(--mui-palette-primary-main)', outlineOffset: 2 },
        '@media print': { '.no-print': { display: 'none !important' } },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
        },
      },
    },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: { styleOverrides: { root: ({ theme: t }) => ({ border: `1px solid ${t.vars!.palette.divider}`, borderRadius: 16 }) } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 20 } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 10, minHeight: 42 }, sizeLarge: { minHeight: 52, fontSize: '1rem' }, sizeSmall: { minHeight: 34 } },
      // Green is for the main action and the selection: quieter buttons stay neutral
      variants: [
        {
          props: { variant: 'outlined', color: 'primary' },
          style: ({ theme: t }) => ({
            color: t.vars!.palette.text.primary,
            borderColor: t.vars!.palette.divider,
            '&:hover': { borderColor: t.vars!.palette.text.disabled, backgroundColor: t.vars!.palette.action.hover },
          }),
        },
        {
          props: { variant: 'text', color: 'primary' },
          style: ({ theme: t }) => ({ color: t.vars!.palette.text.primary, '&:hover': { backgroundColor: t.vars!.palette.action.hover } }),
        },
      ],
    },
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 44 } } },
    MuiTextField: { defaultProps: { fullWidth: true, size: 'medium' } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minWidth: 72 } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    MuiTableCell: { styleOverrides: { root: ({ theme: t }) => ({ borderColor: t.vars!.palette.divider, '&:last-child:not(:first-of-type)': { paddingRight: 16 } }) } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 10 } } },
  },
})
