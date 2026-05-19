import { createTheme, alpha } from '@mui/material/styles';

// Deep navy + electric cyan enterprise palette
const NAVY = '#0A0F1E';
const NAVY_CARD = '#111827';
const NAVY_LIGHT = '#1A2540';
const CYAN = '#00D4FF';
const CYAN_DIM = '#0099CC';
const GREEN = '#00E5A0';
const AMBER = '#FFB020';
const RED = '#FF4D6A';
const TEXT_PRIMARY = '#E8EDF7';
const TEXT_SECONDARY = '#8B9DC3';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: CYAN, dark: CYAN_DIM, contrastText: NAVY },
    secondary: { main: GREEN },
    error: { main: RED },
    warning: { main: AMBER },
    success: { main: GREEN },
    background: {
      default: NAVY,
      paper: NAVY_CARD,
    },
    text: {
      primary: TEXT_PRIMARY,
      secondary: TEXT_SECONDARY,
    },
    divider: alpha(CYAN, 0.12),
  },
  typography: {
    fontFamily: '"Inter", "Roboto", sans-serif',
    h1: { fontWeight: 700, letterSpacing: '-0.02em' },
    h2: { fontWeight: 700, letterSpacing: '-0.01em' },
    h3: { fontWeight: 600 },
    h4: { fontWeight: 600 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    body1: { fontWeight: 400 },
    body2: { fontWeight: 400, color: TEXT_SECONDARY },
    caption: { color: TEXT_SECONDARY },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          background: `radial-gradient(ellipse at 0% 0%, ${alpha(CYAN, 0.06)} 0%, transparent 50%),
                       radial-gradient(ellipse at 100% 100%, ${alpha(GREEN, 0.04)} 0%, transparent 50%),
                       ${NAVY}`,
          minHeight: '100vh',
        },
        '::-webkit-scrollbar': { width: 6 },
        '::-webkit-scrollbar-track': { background: NAVY_LIGHT },
        '::-webkit-scrollbar-thumb': {
          background: alpha(CYAN, 0.3),
          borderRadius: 3,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          border: `1px solid ${alpha(CYAN, 0.08)}`,
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: 8,
          transition: 'all 0.2s ease',
        },
        contained: {
          background: `linear-gradient(135deg, ${CYAN} 0%, ${CYAN_DIM} 100%)`,
          boxShadow: `0 4px 20px ${alpha(CYAN, 0.35)}`,
          color: NAVY,
          '&:hover': {
            boxShadow: `0 6px 28px ${alpha(CYAN, 0.5)}`,
            transform: 'translateY(-1px)',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, borderRadius: 6 },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: `linear-gradient(145deg, ${alpha(NAVY_LIGHT, 0.8)}, ${alpha(NAVY_CARD, 0.95)})`,
          backdropFilter: 'blur(20px)',
          border: `1px solid ${alpha(CYAN, 0.1)}`,
          transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
          '&:hover': {
            borderColor: alpha(CYAN, 0.25),
            boxShadow: `0 8px 32px ${alpha(CYAN, 0.08)}`,
          },
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-head': {
            background: alpha(NAVY_LIGHT, 0.7),
            color: TEXT_SECONDARY,
            fontWeight: 600,
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 4, height: 6 },
        bar: {
          background: `linear-gradient(90deg, ${CYAN}, ${GREEN})`,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          margin: '2px 8px',
          transition: 'all 0.15s ease',
          '&.Mui-selected': {
            background: `linear-gradient(135deg, ${alpha(CYAN, 0.15)}, ${alpha(CYAN, 0.08)})`,
            borderLeft: `3px solid ${CYAN}`,
            '& .MuiListItemIcon-root': { color: CYAN },
            '& .MuiListItemText-primary': { color: TEXT_PRIMARY, fontWeight: 600 },
          },
          '&:hover': {
            background: alpha(CYAN, 0.06),
          },
        },
      },
    },
    MuiTextField: {
      defaultProps: { variant: 'outlined', size: 'small' },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: alpha(CYAN, 0.4),
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: CYAN,
            },
          },
        },
      },
    },
  },
});

// Export design tokens for use in components
export const tokens = {
  cyan: CYAN,
  cyanDim: CYAN_DIM,
  green: GREEN,
  amber: AMBER,
  red: RED,
  navy: NAVY,
  navyCard: NAVY_CARD,
  navyLight: NAVY_LIGHT,
  textPrimary: TEXT_PRIMARY,
  textSecondary: TEXT_SECONDARY,
};
