import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTema } from '../tema';

// Ícones desenhados (nunca letras). viewBox 24, traço 2, cantos redondos.
// Cada desenho está centrado na viewBox: o centro da sua caixa é (12, 12)
// (confirmado por `npm run visual`, que mede a tinta de cada ícone).
type Forma =
  | { p: string }
  | { c: [number, number, number] }
  | { r: [number, number, number, number, number] };

const ICONES = {
  mais: [{ p: 'M12 5v14M5 12h14' }],
  seta: [{ p: 'm9 6 6 6-6 6' }],
  voltar: [{ p: 'm15 6-6 6 6 6' }],
  fechar: [{ p: 'M6 6l12 12M18 6 6 18' }],
  coracao: [{ p: 'M12 19.37s-8-4.6-8-10.1A4.3 4.3 0 0 1 12 6.77a4.3 4.3 0 0 1 8 2.5c0 5.5-8 10.1-8 10.1z' }],
  diario: [{ p: 'M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2zM9 8h6M9 12h6' }],
  momentos: [{ r: [3, 4.5, 18, 15, 3] }, { c: [9, 10.5, 2] }, { p: 'm21 15.5-5-5-9 9' }],
  nos: [{ c: [9, 8, 3] }, { p: 'M3 19a6 6 0 0 1 12 0' }, { c: [16.5, 9, 2.5] }, { p: 'M17 14.5a5 5 0 0 1 4 4.5' }],
  foto: [{ r: [3, 7, 18, 13, 2.5] }, { p: 'M8.5 7 10 4h4l1.5 3' }, { c: [12, 13.5, 3.5] }],
  cadeado: [{ r: [5, 11, 14, 10, 2] }, { p: 'M8 11V7a4 4 0 0 1 8 0v4' }],
  definicoes: [{ p: 'M4 7h10M18 7h2M4 17h2M10 17h10' }, { c: [16, 7, 2] }, { c: [8, 17, 2] }],
  partilhar: [{ p: 'M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7' }],
  lixo: [{ p: 'M4 7h16M9 7V3h6v4M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13' }],
  editar: [{ p: 'M4.1 19.9h4l11-11a2.8 2.8 0 0 0-4-4l-11 11zM13.6 6.4l4 4' }],
  visto: [{ p: 'm5 12.25 4.5 4.5L19 7.25' }],
  sino: [{ p: 'M6 14.25v-5a6 6 0 0 1 12 0v5l1.5 2h-15z' }, { p: 'M10 18.75a2 2 0 0 0 4 0' }],
  procurar: [{ c: [10.5, 10.5, 6.5] }, { p: 'm15.2 15.2 4.8 4.8' }],
  local: [{ p: 'M12 21s-7-6-7-11.25a7 7 0 0 1 14 0C19 15 12 21 12 21z' }, { c: [12, 9.75, 2.5] }],
  calendario: [{ r: [4, 5.5, 16, 15, 2.5] }, { p: 'M8 3.5v4M16 3.5v4M4 11h16' }],
  pausa: [{ p: 'M9 6v12M15 6v12' }],
  play: [{ p: 'M7.5 5.5v13l11-6.5z' }],
  pergunta: [{ c: [12, 12, 9] }, { p: 'M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.2.9-1.2 1.7M12 16.5v.01' }],
  bandeira: [{ p: 'M6.5 20.5v-17h11l-2.5 4 2.5 4h-11' }],
  envelope: [{ r: [3, 5, 18, 14, 2.5] }, { p: 'm3.5 7.5 8.5 6 8.5-6' }],
  ampulheta: [{ p: 'M6 3h12M6 21h12M7.5 3v3.5c0 2.2 4.5 3.3 4.5 5.5s-4.5 3.3-4.5 5.5V21M16.5 3v3.5c0 2.2-4.5 3.3-4.5 5.5s4.5 3.3 4.5 5.5V21' }],
} satisfies Record<string, Forma[]>;

export type NomeIcone = keyof typeof ICONES;
export const NOMES_ICONES = Object.keys(ICONES) as NomeIcone[];

type Props = { nome: NomeIcone; tamanho?: number; cor?: string; testID?: string };

export function Icone({ nome, tamanho = 22, cor, testID }: Props) {
  const { c } = useTema();
  const traco = cor ?? c.texto;
  const comum = { stroke: traco, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
      // Por cima de fundos posicionados (gradiente do Lilás).
      style={{ position: 'relative' }}
    >
      {(ICONES[nome] as Forma[]).map((f, i) =>
        'p' in f ? (
          <Path key={i} d={f.p} {...comum} />
        ) : 'c' in f ? (
          <Circle key={i} cx={f.c[0]} cy={f.c[1]} r={f.c[2]} {...comum} />
        ) : (
          <Rect key={i} x={f.r[0]} y={f.r[1]} width={f.r[2]} height={f.r[3]} rx={f.r[4]} {...comum} />
        ),
      )}
    </Svg>
  );
}
