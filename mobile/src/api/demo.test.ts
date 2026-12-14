import { criarApiDemo, DEMO_EU, DEMO_PAR } from './demo';
import { ErroApp, traduzirErro } from './erros';
import { t } from '../textos';

const HOJE = '2026-12-13';
const nova = () => criarApiDemo(() => HOJE);
const codigo = (p: Promise<unknown>) =>
  p.then(
    () => 'sem erro',
    (e: unknown) => (e instanceof ErroApp ? e.codigo : 'outro erro'),
  );

describe('api de demonstração', () => {
  it('abre com sessão, perfil e espaço a dois (Rita e Tiago)', async () => {
    const api = nova();
    expect(await api.sessao()).toEqual({ userId: DEMO_EU });
    const r = await api.meuEspaco();
    expect(r?.eu.nome).toBe('Rita');
    expect(r?.par).toMatchObject({ userId: DEMO_PAR, nome: 'Tiago' });
    expect(r?.espaco.fechado).toBe(false);
    expect(r?.espaco.codigo).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it('tem 20 dias de diário, do mais recente para o mais antigo, a começar hoje', async () => {
    const dias = await nova().diasDiario({});
    expect(dias).toHaveLength(20);
    expect(dias[0].dia).toBe(HOJE);
    const ordenados = [...dias].sort((a, b) => (a.dia < b.dia ? 1 : -1));
    expect(dias.map((d) => d.dia)).toEqual(ordenados.map((d) => d.dia));
  });

  it('cumpre a regra às cegas: 2 dias com o par por revelar, sem o texto dele', async () => {
    const dias = await nova().diasDiario({});
    const cegas = dias.filter((d) => d.parEscreveu && d.meuTexto === null);
    expect(cegas).toHaveLength(2);
    for (const d of cegas) {
      expect(d.parTexto).toBeNull();
      expect(d.parEscreveu).toBe(true);
    }
    // Hoje e há 5 dias: no topo do diário vê-se hoje às cegas e, a seguir, dias já revelados.
    expect(cegas.map((d) => d.dia)).toEqual([HOJE, '2026-12-08']);
    for (const d of dias.slice(1, 5)) expect(d.parTexto).toEqual(expect.any(String));
    // Fora desses dias, o texto do par só vem com o meu escrito.
    for (const d of dias) if (d.parTexto !== null) expect(d.meuTexto).not.toBeNull();
  });

  it('a procura não encontra o que ainda está às cegas', async () => {
    const api = nova();
    const [hoje] = await api.diasDiario({});
    await api.escreverDiario(hoje.dia, 'Já escrevi.');
    const revelado = (await api.diasDiario({}))[0].parTexto ?? '';
    const palavra = revelado.split(/\s+/).sort((a, b) => b.length - a.length)[0];
    expect(palavra.length).toBeGreaterThan(3);

    const outra = nova();
    expect((await outra.diasDiario({ procura: palavra })).some((d) => d.dia === HOJE)).toBe(false);
    expect((await api.diasDiario({ procura: palavra.toUpperCase() })).some((d) => d.dia === HOJE)).toBe(true);
  });

  it('escrever revela o texto do par e conta mais um dia a dois', async () => {
    const api = nova();
    const antes = await api.diasJuntos();
    await api.escreverDiario(HOJE, '  O cheiro a café pela manhã.  ');
    const [hoje] = await api.diasDiario({});
    expect(hoje.meuTexto).toBe('O cheiro a café pela manhã.');
    expect(hoje.parTexto).toEqual(expect.any(String));
    expect(await api.diasJuntos()).toBe(antes + 1);
  });

  it('recusa texto vazio, texto longo e dias fora do limite', async () => {
    const api = nova();
    expect(await codigo(api.escreverDiario(HOJE, '   '))).toBe('texto_vazio');
    expect(await codigo(api.escreverDiario(HOJE, 'a'.repeat(2001)))).toBe('texto_longo');
    expect(await codigo(api.escreverDiario('2026-12-14', 'amanhã'))).toBe('dia_fora_do_limite');
    expect(await codigo(api.escreverDiario('2026-12-05', 'há 8 dias'))).toBe('dia_fora_do_limite');
    expect(await codigo(api.escreverDiario('2026-12-06', 'há 7 dias'))).toBe('sem erro');
  });

  it('pagina com `antes`', async () => {
    const api = nova();
    const dias = await api.diasDiario({});
    const resto = await api.diasDiario({ antes: dias[4].dia });
    expect(resto.map((d) => d.dia)).toEqual(dias.slice(5).map((d) => d.dia));
  });

  it('tem 5 momentos com fotos, dos dois, e um URL para cada foto', async () => {
    const api = nova();
    const ms = await api.momentos();
    expect(ms).toHaveLength(5);
    expect(new Set(ms.map((m) => m.autorId))).toEqual(new Set([DEMO_EU, DEMO_PAR]));
    const caminhos = ms.flatMap((m) => m.fotos);
    for (const m of ms) {
      expect(m.fotos.length).toBeGreaterThan(0);
      expect(m.fotos.length).toBeLessThanOrEqual(10);
      expect(m.dia <= HOJE).toBe(true);
    }
    const urls = await api.urlsFotos(caminhos);
    for (const c of caminhos) expect(urls[c]).toEqual(expect.any(String));
  });

  it('guarda e apaga momentos em memória', async () => {
    const api = nova();
    const m = await api.guardarMomento({ titulo: 'Novo', dia: HOJE, categoria: null, local: null, texto: null, fotos: [], extra: {} });
    expect(m.autorId).toBe(DEMO_EU);
    expect((await api.momentos())[0].id).toBe(m.id);
    await api.apagarMomento(m.id);
    expect(await api.momentos()).toHaveLength(5);
    const doPar = (await api.momentos()).find((x) => x.autorId === DEMO_PAR);
    expect(await codigo(api.apagarMomento(doPar?.id ?? ''))).toBe('nao_autorizado');
  });

  it('editar um momento do par dá o erro geral, como a api a sério', async () => {
    const api = nova();
    const doPar = (await api.momentos()).find((x) => x.autorId === DEMO_PAR);
    if (!doPar) throw new Error('falta um momento do par');
    const erro = await api.guardarMomento({ ...doPar, titulo: 'Outro' }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(erro).not.toBeNull();
    expect(traduzirErro(erro)).toBe(t('erro_generico'));
    expect((await api.momentos()).find((x) => x.id === doPar.id)?.titulo).toBe(doPar.titulo);
  });

  it('a relação começou 3 anos de calendário antes do momento do aniversário', async () => {
    const api = nova();
    const aniversario = (await api.momentos()).find((m) => m.texto?.startsWith('Três anos de nós'));
    const inicio = (await api.meuEspaco())?.espaco.inicioRelacao;
    expect(aniversario?.dia).toBe('2026-10-16');
    expect(inicio).toBe('2023-10-16');
  });

  it('o primeiro momento da lista é do par (o detalhe dos screenshots não mostra "Apagar")', async () => {
    expect((await nova().momentos())[0]).toMatchObject({ id: 'demo-1', autorId: DEMO_PAR });
  });

  it('exporta os dados com a forma de export_my_data (chaves em inglês), só o que é meu', async () => {
    const api = nova();
    const dados = (await api.exportarMeusDados()) as {
      profile: Record<string, unknown>;
      diary: Record<string, unknown>[];
      moments: (Record<string, unknown> & { photos: string[] })[];
    };
    expect(Object.keys(dados)).toEqual(['profile', 'diary', 'moments']);
    expect(dados.profile).toEqual({ name: expect.any(String), pronoun: expect.stringMatching(/^(he|she|neutral)$/) });
    expect(Object.keys(dados.diary[0])).toEqual(['space_id', 'day', 'text']);
    const meus = (await api.momentos()).filter((m) => m.autorId === DEMO_EU);
    expect(dados.moments.map((m) => m.id)).toEqual(meus.map((m) => m.id));
    expect(Object.keys(dados.moments[0])).toEqual(['id', 'space_id', 'title', 'day', 'category', 'location', 'text', 'photos', 'extra']);
    expect(dados.moments.flatMap((m) => m.photos)).toEqual(meus.flatMap((m) => m.fotos));
  });

  it('não deixa sair nem apagar a conta', async () => {
    const api = nova();
    expect(await codigo(api.sairDoEspaco())).toBe('demo_indisponivel');
    expect(await codigo(api.apagarConta())).toBe('demo_indisponivel');
    expect(await codigo(api.terminarSessao())).toBe('demo_indisponivel');
  });
});
