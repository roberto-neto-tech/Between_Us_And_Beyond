import { useColorScheme } from 'react-native';

export const cores = {
  claro: {
    fundo: '#FAF7F2',
    cartao: '#FFFFFF',
    texto: '#1F2430',
    suave: '#6B7280',
    eu: '#3B6FD6',
    par: '#D9577F',
    destaque: '#E8A33D',
    perigo: '#C0392B',
  },
  escuro: {
    fundo: '#14161C',
    cartao: '#1E222B',
    texto: '#F1EEE8',
    suave: '#9AA1AE',
    eu: '#3B6FD6',
    par: '#D9577F',
    destaque: '#E8A33D',
    perigo: '#E5604F',
  },
};

export const fontes = {
  display: 'BricolageGrotesque_700Bold',
  corpo: 'Onest_400Regular',
  corpoForte: 'Onest_600SemiBold',
  mao: 'Caveat_500Medium',
};

export function useTema(): { c: typeof cores.claro; f: typeof fontes; escuro: boolean } {
  const escuro = useColorScheme() === 'dark';
  return { c: escuro ? cores.escuro : cores.claro, f: fontes, escuro };
}
