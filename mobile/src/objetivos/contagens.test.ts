import type { Contagem } from '../api';
import { aniversario, categoriaDoMomento, diasAte, ordenarContagens, proximaContagemDe, proximaData, textoAniversario, textoContagem, tituloAniversario } from './contagens';

const c = (campos: Partial<Contagem>): Contagem => ({ id: 'c1', autorId: 'u1', titulo: 'Roma', dia: '2027-01-05', emoji: null, anual: false, ...campos });

describe('contagens_datas_dificeis', () => {
  it('29 de fevereiro anual num ano comum passa a 1 de março', () => {
    const bissexto = c({ dia: '2024-02-29', anual: true });
    expect(proximaData(bissexto, '2027-01-10')).toBe('2027-03-01');
    // No próprio dia 1 de março ainda é hoje; no dia seguinte já é o 29 de fevereiro de 2028.
    expect(proximaData(bissexto, '2027-03-01')).toBe('2027-03-01');
    expect(proximaData(bissexto, '2027-03-02')).toBe('2028-02-29');
    expect(proximaData(bissexto, '2028-02-01')).toBe('2028-02-29');
  });

  it('anual que é hoje: hoje, com "É hoje ❤"', () => {
    const anos = c({ dia: '1994-12-21', anual: true });
    expect(proximaData(anos, '2026-12-21')).toBe('2026-12-21');
    expect(textoContagem(diasAte('2026-12-21', '2026-12-21'))).toBe('É hoje ❤');
    expect(proximaData(anos, '2026-12-22')).toBe('2027-12-21');
    expect(proximaData(anos, '2026-12-20')).toBe('2026-12-21');
  });

  it('anual com a primeira data ainda por chegar: é essa data, não a ocorrência deste ano', () => {
    const casamento = c({ dia: '2030-06-15', anual: true });
    expect(proximaData(casamento, '2027-01-10')).toBe('2030-06-15');
    expect(proximaData(casamento, '2030-06-15')).toBe('2030-06-15');
    expect(proximaData(casamento, '2030-06-16')).toBe('2031-06-15');
  });

  it('não anual: a própria data enquanto não passar; passada → null e vai para "passadas"', () => {
    expect(proximaData(c({ dia: '2027-01-05' }), '2026-12-13')).toBe('2027-01-05');
    expect(proximaData(c({ dia: '2026-12-13' }), '2026-12-13')).toBe('2026-12-13');
    const passada = c({ id: 'c-passada', dia: '2026-12-12' });
    expect(proximaData(passada, '2026-12-13')).toBeNull();
    const { proximas, passadas } = ordenarContagens([passada], '2026-12-13');
    expect(proximas).toEqual([]);
    expect(passadas).toEqual([passada]);
  });

  it('diasAte e textoContagem', () => {
    expect(diasAte('2027-01-05', '2026-12-13')).toBe(23);
    expect(diasAte('2026-12-12', '2026-12-13')).toBe(-1);
    // Mudança de hora (último domingo de março) não tira nem põe um dia.
    expect(diasAte('2027-03-29', '2027-03-27')).toBe(2);
    expect(textoContagem(0)).toBe('É hoje ❤');
    expect(textoContagem(1)).toBe('É amanhã');
    expect(textoContagem(2)).toBe('Faltam 2 dias');
    expect(textoContagem(23)).toBe('Faltam 23 dias');
  });

  it('aniversário automático: no próprio dia, na véspera e no dia em que tudo começou', () => {
    expect(aniversario('2023-12-21', '2026-12-21')).toEqual({ dia: '2026-12-21', anos: 3, dias: 0 });
    expect(aniversario('2023-12-21', '2026-12-20')).toEqual({ dia: '2026-12-21', anos: 3, dias: 1 });
    expect(aniversario('2023-12-21', '2026-12-22')).toEqual({ dia: '2027-12-21', anos: 4, dias: 364 });
    // Começou hoje: o primeiro aniversário é daqui a um ano.
    expect(aniversario('2026-12-21', '2026-12-21')).toEqual({ dia: '2027-12-21', anos: 1, dias: 365 });
    // Começo marcado no futuro: o primeiro aniversário é um ano depois dele.
    expect(aniversario('2027-02-01', '2026-12-21')).toMatchObject({ dia: '2028-02-01', anos: 1 });
    // 29 de fevereiro num ano comum: 1 de março.
    expect(aniversario('2024-02-29', '2027-01-10')).toEqual({ dia: '2027-03-01', anos: 3, dias: 50 });
    expect(aniversario(null, '2026-12-21')).toBeNull();
  });

  it('textoAniversario', () => {
    expect(textoAniversario({ anos: 3, dias: 0 })).toBe('Fazem hoje 3 anos ❤');
    expect(textoAniversario({ anos: 3, dias: 1 })).toBe('É amanhã: fazem 3 anos');
    expect(textoAniversario({ anos: 4, dias: 364 })).toBe('Faltam 364 dias para fazerem 4 anos');
    expect(textoAniversario({ anos: 1, dias: 0 })).toBe('Fazem hoje 1 ano ❤');
    expect(textoAniversario({ anos: 1, dias: 1 })).toBe('É amanhã: fazem 1 ano');
    expect(textoAniversario({ anos: 1, dias: 365 })).toBe('Faltam 365 dias para fazerem 1 ano');
  });

  it('categoriaDoMomento usa as sugestões dos momentos', () => {
    expect(categoriaDoMomento('viagem')).toBe('Viagem');
    expect(categoriaDoMomento('encontros')).toBe('Data especial');
    expect(categoriaDoMomento('casa')).toBe('Casa');
    expect(categoriaDoMomento('marcos')).toBe('');
    expect(categoriaDoMomento('outros')).toBe('');
  });
});

describe('ordenarContagens', () => {
  it('próximas pela data mais perto (as anuais pela próxima ocorrência); passadas só as não anuais', () => {
    const roma = c({ id: 'roma', dia: '2027-01-05' });
    const anos = c({ id: 'anos', titulo: 'Anos do Tiago', dia: '1993-12-20', anual: true });
    const anosPassados = c({ id: 'anos-rita', titulo: 'Anos da Rita', dia: '1994-03-02', anual: true });
    const concerto = c({ id: 'concerto', dia: '2026-11-28' });
    const jantar = c({ id: 'jantar', dia: '2026-10-01' });
    const { proximas, passadas } = ordenarContagens([roma, jantar, anosPassados, concerto, anos], '2026-12-13');
    expect(proximas).toEqual([
      { c: anos, dia: '2026-12-20', dias: 7 },
      { c: roma, dia: '2027-01-05', dias: 23 },
      { c: anosPassados, dia: '2027-03-02', dias: 79 },
    ]);
    // A que passou há menos tempo primeiro.
    expect(passadas).toEqual([concerto, jantar]);
  });
});

describe('proximaContagemDe (cartão de Nós)', () => {
  const hoje = '2026-12-13';
  const roma = c({ id: 'roma', emoji: '✈️' });
  const concerto = c({ id: 'concerto', titulo: 'Concerto', dia: '2026-12-01' });

  it('a mais próxima das guardadas; as que já passaram não contam', () => {
    expect(proximaContagemDe([concerto, roma], null, hoje)).toEqual({ titulo: 'Roma', emoji: '✈️', dias: 23 });
    expect(proximaContagemDe([concerto], null, hoje)).toBeNull();
    expect(proximaContagemDe([], null, hoje)).toBeNull();
  });

  it('o aniversário automático entra na escolha e ganha no mesmo dia', () => {
    expect(proximaContagemDe([roma], '2023-12-21', hoje)).toEqual({ titulo: '3 anos juntos', emoji: null, dias: 8 });
    expect(proximaContagemDe([roma], '2024-01-05', hoje)).toEqual({ titulo: '3 anos juntos', emoji: null, dias: 23 });
    expect(proximaContagemDe([roma], '2024-06-01', hoje)).toEqual({ titulo: 'Roma', emoji: '✈️', dias: 23 });
    expect(proximaContagemDe([], '2026-06-01', hoje)).toEqual({ titulo: '1 ano juntos', emoji: null, dias: 170 });
    expect(tituloAniversario(12)).toBe('12 anos juntos');
  });
});
