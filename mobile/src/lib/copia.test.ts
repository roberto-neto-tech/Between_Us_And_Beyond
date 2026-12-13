// A cópia que cada pessoa leva antes de sair: um ZIP com `dados.json` e as fotos.
import JSZip from 'jszip';
import { caminhosDasFotos, montarZip, nomeDaCopia, nomeNoZip, prepararCopia } from './copia';

jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: 'cache://' } }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const DADOS = {
  perfil: { nome: 'Rui', tratamento: 'ele' },
  diario: [{ espaco_id: 'e1', dia: '2026-12-01', texto: 'O teu riso ao pequeno-almoço.' }],
  momentos: [
    { id: 'm1', titulo: 'Praia', fotos: ['e1/u1/a.jpg', 'e1/u1/b.jpg'] },
    { id: 'm2', titulo: 'Jantar', fotos: ['e1/u1/a.jpg'] },
    { id: 'm3', titulo: 'Sem fotos', fotos: [] },
  ],
};
// "ola" em base64 (o conteúdo não tem de ser uma imagem a sério).
const B64 = 'b2xh';

describe('montarZip', () => {
  it('junta dados.json (igual ao objeto) e fotos/<nome>.jpg num ZIP em base64', async () => {
    const base64 = await montarZip(DADOS, [{ caminho: 'e1/u1/a.jpg', base64: B64 }]);
    const zip = await JSZip.loadAsync(base64, { base64: true });
    expect(JSON.parse(await zip.file('dados.json')!.async('string'))).toEqual(DADOS);
    expect(await zip.file('fotos/a.jpg')!.async('base64')).toBe(B64);
  });
});

describe('nomes dentro do ZIP', () => {
  it('só [A-Za-z0-9._-]; vazio, "." e ".." passam a foto.jpg; repetidos levam -2, -3…', () => {
    const usados = new Set<string>();
    expect(nomeNoZip('e1/u1/a b/../ç%a.jpg', usados)).toBe('a.jpg');
    expect(nomeNoZip('e2/u1/a.jpg', usados)).toBe('a-2.jpg');
    expect(nomeNoZip('e3/u1/A.jpg', usados)).toBe('A-3.jpg');
    expect(nomeNoZip('e1/u1/..', usados)).toBe('foto.jpg');
    expect(nomeNoZip('e1/u1/.', usados)).toBe('foto-2.jpg');
    expect(nomeNoZip('e1/u1/', usados)).toBe('foto-3.jpg');
    expect(nomeNoZip('e1/u1/çã', usados)).toBe('foto-4.jpg');
    expect(nomeNoZip('sem-extensao', usados)).toBe('sem-extensao');
    expect(nomeNoZip('x/sem-extensao', usados)).toBe('sem-extensao-2');
  });
  it('duas fotos com o mesmo nome em espaços diferentes ficam as duas no ZIP, sem sair da pasta fotos/', async () => {
    const base64 = await montarZip({}, [
      { caminho: 'e1/u1/a.jpg', base64: B64 },
      { caminho: 'e2/u1/a.jpg', base64: 'YWRldXM=' },
      { caminho: 'e2/u1/..', base64: B64 },
    ]);
    const zip = await JSZip.loadAsync(base64, { base64: true });
    expect(Object.keys(zip.files).filter((n) => !n.endsWith('/')).sort()).toEqual(['dados.json', 'fotos/a-2.jpg', 'fotos/a.jpg', 'fotos/foto.jpg']);
    expect(await zip.file('fotos/a-2.jpg')!.async('base64')).toBe('YWRldXM=');
  });
});

describe('nomeDaCopia', () => {
  it('entre-nos-copia-AAAA-MM-DD.zip', () => {
    expect(nomeDaCopia('2026-12-13')).toBe('entre-nos-copia-2026-12-13.zip');
  });
});

describe('caminhosDasFotos', () => {
  it('as fotos dos momentos, sem repetir', () => {
    expect(caminhosDasFotos(DADOS)).toEqual(['e1/u1/a.jpg', 'e1/u1/b.jpg']);
  });
  it('dados sem momentos (ou com outra forma) não têm fotos', () => {
    expect(caminhosDasFotos({ diario: [] })).toEqual([]);
    expect(caminhosDasFotos(null)).toEqual([]);
  });
});

describe('prepararCopia', () => {
  it('exporta, descarrega cada foto pelo URL assinado e monta o ZIP', async () => {
    const urls = jest.fn(async (c: string[]) => Object.fromEntries(c.map((x) => [x, `https://exemplo.test/${x}`])));
    const descarregar = jest.fn(async () => B64);
    const base64 = await prepararCopia({ exportar: async () => DADOS, urls, descarregar, outras: ['e1/u1/icone-c.jpg'] });
    expect(urls).toHaveBeenCalledWith(['e1/u1/a.jpg', 'e1/u1/b.jpg', 'e1/u1/icone-c.jpg']);
    expect(descarregar).toHaveBeenCalledTimes(3);
    const zip = await JSZip.loadAsync(base64, { base64: true });
    expect(Object.keys(zip.files).filter((n) => !n.endsWith('/')).sort()).toEqual(['dados.json', 'fotos/a.jpg', 'fotos/b.jpg', 'fotos/icone-c.jpg']);
  });
  it('sem fotos não pede URLs', async () => {
    const urls = jest.fn();
    await prepararCopia({ exportar: async () => ({ diario: [], momentos: [] }), urls, descarregar: jest.fn() });
    expect(urls).not.toHaveBeenCalled();
  });
  it('se faltar uma foto, falha (a cópia nunca fica a meio)', async () => {
    const urls = async () => ({ 'e1/u1/a.jpg': 'https://exemplo.test/a' });
    await expect(prepararCopia({ exportar: async () => DADOS, urls, descarregar: async () => B64 })).rejects.toThrow();
  });
});
