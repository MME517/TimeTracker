export const palette = {
  light: {
    bg: '#F8FAFC', card: '#FFFFFF', border: '#E2E8F0', text: '#0F172A', muted: '#64748B', skeleton: '#E2E8F0',
    primary: '#4F46E5', primarySoft: '#EEF2FF',
    success: '#047857', successSoft: '#D1FAE5',
    warning: '#B45309', warningSoft: '#FEF3C7',
    danger: '#E11D48', dangerSoft: '#FFE4E6',
    info: '#0369A1', infoSoft: '#E0F2FE',
  },
  dark: {
    bg: '#020617', card: '#0F172A', border: '#1E293B', text: '#F1F5F9', muted: '#94A3B8', skeleton: '#1E293B',
    primary: '#6366F1', primarySoft: '#1E1B4B',
    success: '#34D399', successSoft: '#064E3B',
    warning: '#FBBF24', warningSoft: '#451A03',
    danger: '#FB7185', dangerSoft: '#4C0519',
    info: '#38BDF8', infoSoft: '#082F49',
  },
};
export type Colors = typeof palette.light;