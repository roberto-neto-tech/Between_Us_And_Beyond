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
      question_answers: Record<string, unknown>[];
      custom_questions: Record<string, unknown>[];
    };
    expect(Object.keys(dados)).toEqual(['profile', 'diary', 'moments', 'question_answers', 'custom_questions']);
    expect(dados.profile).toEqual({ name: expect.any(String), pronoun: expect.stringMatching(/^(he|she|neutral)$/) });
    expect(Object.keys(dados.diary[0])).toEqual(['space_id', 'day', 'body']);
    const meus = (await api.momentos()).filter((m) => m.autorId === DEMO_EU);
    expect(dados.moments.map((m) => m.id)).toEqual(meus.map((m) => m.id));
    expect(Object.keys(dados.moments[0])).toEqual(['id', 'space_id', 'title', 'day', 'category', 'location', 'body', 'photos', 'extra']);
    expect(dados.moments.flatMap((m) => m.photos)).toEqual(meus.flatMap((m) => m.fotos));
    // Só as respostas da Rita (2), com o texto da pergunta; nenhuma do Tiago.
    const minhas = (await api.respostasPerguntas()).filter((r) => r.minha !== null);
    expect(dados.question_answers.map((a) => a.body).sort()).toEqual(minhas.map((r) => r.minha).sort());
    expect(Object.keys(dados.question_answers[0])).toEqual(['question_id', 'deck', 'question', 'body', 'created_at', 'updated_at']);
    expect(dados.custom_questions).toEqual([]);
  });

  it('não deixa sair nem apagar a conta', async () => {
    const api = nova();
    expect(await codigo(api.sairDoEspaco())).toBe('demo_indisponivel');
    expect(await codigo(api.apagarConta())).toBe('demo_indisponivel');
    expect(await codigo(api.terminarSessao())).toBe('demo_indisponivel');
  });

  it('tem 14 perguntas: 2 por baralho e 2 de hoje (a de hoje e a de ontem)', async () => {
    const ps = await nova().perguntas();
    expect(ps).toHaveLength(14);
    const por = (b: string) => ps.filter((p) => p.baralho === b);
    for (const b of ['divertidas', 'romanticas', 'profundas', 'futuro', 'viagens', 'proust']) {
      expect(por(b)).toHaveLength(2);
      for (const p of por(b)) expect(p.publicarEm).toBeNull();
    }
    expect(por('hoje').map((p) => p.publicarEm).sort()).toEqual(['2026-12-12', HOJE]);
    expect(por('nossas')).toHaveLength(0);
    expect(new Set(ps.map((p) => p.id)).size).toBe(14);
  });

  it('demo_perguntas_as_cegas', async () => {
    const api = nova();
    const antes = await api.respostasPerguntas();
    expect(antes).toHaveLength(3);
    const reveladas = antes.filter((r) => r.minha !== null && r.parRespondeu);
    const soDoPar = antes.filter((r) => r.minha === null && r.parRespondeu);
    const soMinhas = antes.filter((r) => r.minha !== null && !r.parRespondeu);
    expect([reveladas.length, soDoPar.length, soMinhas.length]).toEqual([1, 1, 1]);
    expect(reveladas[0].parResposta).toEqual(expect.any(String));
    expect(reveladas[0].parEm).toEqual(expect.any(String));
    // A do Tiago: sabe-se que respondeu, mas nem o texto nem a hora saem antes de eu responder.
    expect(soDoPar[0]).toMatchObject({ parRespondeu: true, parResposta: null, parEm: null, minhaEm: null });
    expect(soMinhas[0]).toMatchObject({ parRespondeu: false, parResposta: null, parEm: null });
    // Da mais recente para a mais antiga; todas de perguntas que existem.
    const ids = (await api.perguntas()).map((p) => p.id);
    for (const r of antes) expect(ids).toContain(r.perguntaId);

    await api.responderPergunta(soDoPar[0].perguntaId, '  O teu bilhete no casaco.  ');
    const depois = await api.respostasPerguntas();
    expect(depois).toHaveLength(3);
    // A que acabei de responder passa para o topo, já revelada.
    expect(depois[0]).toMatchObject({ perguntaId: soDoPar[0].perguntaId, minha: 'O teu bilhete no casaco.', parRespondeu: true });
    expect(depois[0].parResposta).toEqual(expect.any(String));
    expect(depois[0].parEm).toEqual(expect.any(String));
  });

  it('responder: nova resposta, editar, e os mesmos erros do servidor', async () => {
    const api = nova();
    const livre = (await api.perguntas()).find((p) => p.baralho === 'proust');
    if (!livre) throw new Error('falta uma pergunta');
    await api.responderPergunta(livre.id, 'Primeira.');
    await api.responderPergunta(livre.id, 'Segunda.');
    const rs = await api.respostasPerguntas();
    expect(rs).toHaveLength(4);
    expect(rs[0]).toMatchObject({ perguntaId: livre.id, baralho: 'proust', pergunta: livre.texto, ativa: true, minha: 'Segunda.', parRespondeu: false });
    expect(await codigo(api.responderPergunta(livre.id, '   '))).toBe('texto_vazio');
    expect(await codigo(api.responderPergunta(livre.id, 'a'.repeat(1001)))).toBe('texto_longo');
    expect(await codigo(api.responderPergunta(livre.id, 'a'.repeat(1000)))).toBe('sem erro');
    expect(await codigo(api.responderPergunta('nao-existe', 'olá'))).toBe('pergunta_inexistente');
  });

  it('perguntas nossas: criar, apagar enquanto ninguém respondeu, e limites', async () => {
    const api = nova();
    const p = await api.criarPergunta('  Qual é o nosso cheiro de domingo?  ');
    expect(p).toMatchObject({ baralho: 'nossas', texto: 'Qual é o nosso cheiro de domingo?', autorId: DEMO_EU, publicarEm: null });
    expect((await api.perguntas()).filter((x) => x.baralho === 'nossas').map((x) => x.id)).toEqual([p.id]);
    expect(await codigo(api.criarPergunta('  '))).toBe('texto_vazio');
    expect(await codigo(api.criarPergunta('a'.repeat(201)))).toBe('texto_longo');

    await api.responderPergunta(p.id, 'Café e torradas.');
    expect(await codigo(api.apagarPergunta(p.id))).toBe('pergunta_com_respostas');
    const outra = await api.criarPergunta('Outra?');
    expect(outra.id).not.toBe(p.id);
    await api.apagarPergunta(outra.id);
    expect((await api.perguntas()).some((x) => x.id === outra.id)).toBe(false);
    // As do catálogo não se apagam.
    const global = (await api.perguntas()).find((x) => x.baralho === 'divertidas');
    expect(await codigo(api.apagarPergunta(global?.id ?? ''))).toBe('pergunta_com_respostas');
    expect(await api.perguntas()).toHaveLength(15);
  });

  it('demo_resumo', async () => {
    const api = nova();
    expect(await api.resumoNos()).toEqual({ perguntasPorResponder: 1, objetivosCumpridos: 0, objetivosTotal: 0, capsulasParaAbrir: 0 });
    const cega = (await api.respostasPerguntas()).find((r) => r.minha === null);
    await api.responderPergunta(cega?.perguntaId ?? '', 'Já está.');
    expect((await api.resumoNos()).perguntasPorResponder).toBe(0);
  });
});
