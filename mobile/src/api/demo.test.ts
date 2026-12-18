import { criarApiDemo, DEMO_EU, DEMO_PAR } from './demo';
import { ErroApp, traduzirErro } from './erros';
import { ordenarContagens } from '../objetivos/contagens';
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
      goals: Record<string, unknown>[];
      countdowns: Record<string, unknown>[];
      time_capsules: Record<string, unknown>[];
    };
    expect(Object.keys(dados)).toEqual(['profile', 'diary', 'moments', 'question_answers', 'custom_questions', 'goals', 'countdowns', 'time_capsules']);
    // Só as cápsulas que a Rita escreveu (2), com a carta; as que o Tiago lhe escreveu são dele.
    const escritas = (await api.capsulas()).filter((c) => c.autorId === DEMO_EU);
    expect(dados.time_capsules.map((c) => c.id).sort()).toEqual(escritas.map((c) => c.id).sort());
    expect(Object.keys(dados.time_capsules[0])).toEqual(['id', 'space_id', 'title', 'body', 'open_on', 'opened_at', 'created_at']);
    expect(dados.time_capsules.every((c) => typeof c.body === 'string')).toBe(true);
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
    // Só os objetivos e as contagens que a Rita criou, com as chaves e os valores da base de dados.
    const meusObjetivos = (await api.objetivos()).filter((o) => o.autorId === DEMO_EU);
    expect(dados.goals.map((g) => g.id).sort()).toEqual(meusObjetivos.map((o) => o.id).sort());
    expect(Object.keys(dados.goals[0])).toEqual(['id', 'space_id', 'title', 'category', 'note', 'target_date', 'done_at', 'created_at']);
    for (const g of dados.goals) expect(['travel', 'milestones', 'dates', 'home', 'other']).toContain(g.category);
    const minhasContagens = (await api.contagens()).filter((c) => c.autorId === DEMO_EU);
    expect(dados.countdowns.map((c) => c.id).sort()).toEqual(minhasContagens.map((c) => c.id).sort());
    expect(Object.keys(dados.countdowns[0])).toEqual(['id', 'space_id', 'title', 'day', 'emoji', 'yearly']);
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
    expect(await api.resumoNos()).toEqual({ perguntasPorResponder: 1, objetivosCumpridos: 3, objetivosTotal: 8, capsulasParaAbrir: 1 });
    const cega = (await api.respostasPerguntas()).find((r) => r.minha === null);
    await api.responderPergunta(cega?.perguntaId ?? '', 'Já está.');
    expect((await api.resumoNos()).perguntasPorResponder).toBe(0);
  });
  it('demo_objetivos', async () => {
    const api = nova();
    const os = await api.objetivos();
    expect(os).toHaveLength(8);
    const cumpridos = os.filter((o) => o.cumpridoEm !== null);
    expect(cumpridos).toHaveLength(3);
    for (const o of cumpridos) expect(o.cumpridoPor).toEqual(expect.any(String));
    for (const o of os.filter((x) => x.cumpridoEm === null)) expect(o.cumpridoPor).toBeNull();
    // Categorias variadas, dos dois, e um da Rita cumprido pelo Tiago.
    expect(new Set(os.map((o) => o.categoria))).toEqual(new Set(['viagem', 'marcos', 'encontros', 'casa', 'outros']));
    expect(new Set(os.map((o) => o.autorId))).toEqual(new Set([DEMO_EU, DEMO_PAR]));
    expect(cumpridos.some((o) => o.autorId === DEMO_EU && o.cumpridoPor === DEMO_PAR)).toBe(true);
    expect(new Set(os.map((o) => o.id)).size).toBe(8);
    // Do mais recente para o mais antigo, como no servidor.
    expect(os.map((o) => o.criadoEm)).toEqual([...os.map((o) => o.criadoEm)].sort().reverse());
    expect((await api.resumoNos()).objetivosCumpridos).toBe(3);
    expect((await api.resumoNos()).objetivosTotal).toBe(8);
  });

  it('objetivos: criar, editar, marcar e desmarcar, com o resumo a acompanhar', async () => {
    const api = nova();
    const novo = await api.guardarObjetivo({ titulo: '  Aprender a dançar  ', categoria: 'encontros', nota: '   ', dataAlvo: null });
    expect(novo).toMatchObject({ titulo: 'Aprender a dançar', categoria: 'encontros', nota: null, autorId: DEMO_EU, cumpridoEm: null, cumpridoPor: null });
    expect((await api.objetivos())[0].id).toBe(novo.id);
    expect((await api.resumoNos()).objetivosTotal).toBe(9);

    const editado = await api.guardarObjetivo({ id: novo.id, titulo: 'Aprender a dançar tango', categoria: 'encontros', nota: ' Às quintas. ', dataAlvo: '2027-03-01' });
    expect(editado).toMatchObject({ id: novo.id, titulo: 'Aprender a dançar tango', nota: 'Às quintas.', dataAlvo: '2027-03-01', criadoEm: novo.criadoEm });

    // Qualquer um dos dois cumpre: um objetivo do Tiago, cumprido pela Rita.
    const doPar = (await api.objetivos()).find((o) => o.autorId === DEMO_PAR && o.cumpridoEm === null);
    if (!doPar) throw new Error('falta um objetivo do par por cumprir');
    const cumprido = await api.marcarObjetivo(doPar.id, true);
    expect(cumprido.cumpridoEm).toEqual(expect.any(String));
    expect(cumprido.cumpridoPor).toBe(DEMO_EU);
    expect((await api.resumoNos()).objetivosCumpridos).toBe(4);
    expect(await api.marcarObjetivo(doPar.id, false)).toMatchObject({ cumpridoEm: null, cumpridoPor: null });
    expect((await api.resumoNos()).objetivosCumpridos).toBe(3);

    // Editar não mexe em quem cumpriu.
    const feito = (await api.objetivos()).find((o) => o.cumpridoPor === DEMO_PAR);
    if (!feito) throw new Error('falta um objetivo cumprido pelo par');
    expect(await api.guardarObjetivo({ id: feito.id, titulo: feito.titulo, categoria: feito.categoria, nota: 'Foi tão bom.', dataAlvo: feito.dataAlvo }))
      .toMatchObject({ cumpridoEm: feito.cumpridoEm, cumpridoPor: DEMO_PAR, nota: 'Foi tão bom.' });
  });

  it('objetivos: limites e apagar só o que criei', async () => {
    const api = nova();
    const base = { categoria: 'outros' as const, nota: null, dataAlvo: null };
    expect(await codigo(api.guardarObjetivo({ ...base, titulo: '  ' }))).toBe('texto_vazio');
    expect(await codigo(api.guardarObjetivo({ ...base, titulo: 'a'.repeat(121) }))).toBe('texto_longo');
    expect(await codigo(api.guardarObjetivo({ ...base, titulo: 'a', nota: 'a'.repeat(1001) }))).toBe('texto_longo');
    expect(await codigo(api.guardarObjetivo({ ...base, id: 'nao-existe', titulo: 'a' }))).toBe('desconhecido');
    expect(await codigo(api.marcarObjetivo('nao-existe', true))).toBe('desconhecido');
    expect(await api.objetivos()).toHaveLength(8);

    const os = await api.objetivos();
    const doPar = os.find((o) => o.autorId === DEMO_PAR);
    const meu = os.find((o) => o.autorId === DEMO_EU);
    expect(await codigo(api.apagarObjetivo(doPar?.id ?? ''))).toBe('nao_autorizado');
    await api.apagarObjetivo(meu?.id ?? '');
    expect((await api.objetivos()).map((o) => o.id)).not.toContain(meu?.id);
    expect(await api.objetivos()).toHaveLength(7);
  });

  it('demo_contagens: uma viagem a 23 dias, um aniversário anual e uma que já passou', async () => {
    const api = nova();
    const cs = await api.contagens();
    expect(cs).toHaveLength(3);
    const { proximas, passadas } = ordenarContagens(cs, HOJE);
    expect(proximas.map((p) => [p.c.titulo, p.c.emoji, p.dias, p.c.anual])).toEqual([
      ['Roma', '✈️', 23, false],
      [expect.any(String), expect.any(String), expect.any(Number), true],
    ]);
    expect(passadas).toHaveLength(1);
    expect(passadas[0].anual).toBe(false);
    expect(new Set(cs.map((c) => c.autorId))).toEqual(new Set([DEMO_EU, DEMO_PAR]));
    // Pela data, como no servidor.
    expect(cs.map((c) => c.dia)).toEqual([...cs.map((c) => c.dia)].sort());
  });

  it('contagens: criar, editar, limites e apagar só o que criei', async () => {
    const api = nova();
    const nova1 = await api.guardarContagem({ titulo: '  Concerto ', dia: '2027-02-14', emoji: ' 🎶 ', anual: false });
    expect(nova1).toMatchObject({ titulo: 'Concerto', dia: '2027-02-14', emoji: '🎶', anual: false, autorId: DEMO_EU });
    expect(await api.guardarContagem({ id: nova1.id, titulo: 'Concerto no Coliseu', dia: '2027-02-15', emoji: '  ', anual: false }))
      .toEqual({ id: nova1.id, autorId: DEMO_EU, titulo: 'Concerto no Coliseu', dia: '2027-02-15', emoji: null, anual: false });
    expect(await api.contagens()).toHaveLength(4);

    const base = { dia: '2027-02-14', emoji: null, anual: false };
    expect(await codigo(api.guardarContagem({ ...base, titulo: ' ' }))).toBe('texto_vazio');
    expect(await codigo(api.guardarContagem({ ...base, titulo: 'a'.repeat(61) }))).toBe('texto_longo');
    expect(await codigo(api.guardarContagem({ ...base, id: 'nao-existe', titulo: 'a' }))).toBe('desconhecido');

    // Qualquer um edita; apagar, só quem criou.
    const doPar = (await api.contagens()).find((c) => c.autorId === DEMO_PAR);
    if (!doPar) throw new Error('falta uma contagem do par');
    expect((await api.guardarContagem({ ...doPar, titulo: 'Outro título' })).autorId).toBe(DEMO_PAR);
    expect(await codigo(api.apagarContagem(doPar.id))).toBe('nao_autorizado');
    await api.apagarContagem(nova1.id);
    expect(await api.contagens()).toHaveLength(3);
  });

  it('demo_capsulas: quatro, pela data de abrir; uma minha para abrir, uma fechada, uma que o par abriu e uma que ainda posso mudar', async () => {
    const api = nova();
    const cs = await api.capsulas();
    expect(cs).toHaveLength(4);
    expect(cs.map((c) => c.abreEm)).toEqual([...cs.map((c) => c.abreEm)].sort());
    const paraMim = cs.filter((c) => c.destinatarioId === DEMO_EU);
    const minhas = cs.filter((c) => c.autorId === DEMO_EU);
    expect(paraMim.map((c) => [c.autorId, c.pronta, c.abertaEm, c.editavel])).toEqual([
      [DEMO_PAR, true, null, false],
      [DEMO_PAR, false, null, false],
    ]);
    expect(paraMim[1].abreEm).toBe('2027-02-12'); // daqui a 2 meses
    expect(minhas.map((c) => [c.destinatarioId, c.pronta, c.abertaEm !== null, c.editavel])).toEqual([
      [DEMO_PAR, false, true, false],
      [DEMO_PAR, false, false, true],
    ]);
    // O que escrevi leio sempre.
    expect(minhas.every((c) => typeof c.texto === 'string' && c.texto.length > 0)).toBe(true);
    expect((await api.resumoNos()).capsulasParaAbrir).toBe(1);
  });

  it('demo_capsula_fechada_sem_texto', async () => {
    const api = nova();
    const fechada = (await api.capsulas()).find((c) => c.destinatarioId === DEMO_EU && !c.pronta);
    expect(fechada).toMatchObject({ texto: null, abertaEm: null });
    expect(fechada?.titulo).toEqual(expect.any(String));
    // A carta não sai por nenhuma via enquanto não for o dia: nem ao tentar abrir.
    expect(await codigo(api.abrirCapsula(fechada?.id ?? ''))).toBe('capsula_por_abrir');
    expect((await api.capsulas()).find((c) => c.id === fechada?.id)?.texto).toBeNull();
  });

  it('demo_abrir_pronta: a primeira vez marca a hora; abrir outra vez só devolve a carta', async () => {
    const api = nova();
    const pronta = (await api.capsulas()).find((c) => c.pronta && c.abertaEm === null);
    if (!pronta) throw new Error('falta uma cápsula pronta por abrir');
    const aberta = await api.abrirCapsula(pronta.id);
    expect(aberta).toMatchObject({ id: pronta.id, pronta: true, editavel: false });
    expect(aberta.texto).toEqual(expect.any(String));
    expect(aberta.abertaEm).toEqual(expect.any(String));
    expect((await api.resumoNos()).capsulasParaAbrir).toBe(0);
    expect((await api.abrirCapsula(pronta.id)).abertaEm).toBe(aberta.abertaEm);
    expect((await api.capsulas()).find((c) => c.id === pronta.id)?.abertaEm).toBe(aberta.abertaEm);
  });

  it('demo_abrir_fechada_falha: antes do dia, capsula_por_abrir; a partir do dia, abre', async () => {
    let hoje = HOJE;
    const api = criarApiDemo(() => hoje);
    const fechada = (await api.capsulas()).find((c) => c.destinatarioId === DEMO_EU && !c.pronta);
    if (!fechada) throw new Error('falta uma cápsula fechada para mim');
    expect(await codigo(api.abrirCapsula(fechada.id))).toBe('capsula_por_abrir');
    expect(traduzirErro(new ErroApp('capsula_por_abrir'))).toBe('Ainda não é o dia de abrir esta cápsula.');
    hoje = '2027-02-11';
    expect(await codigo(api.abrirCapsula(fechada.id))).toBe('capsula_por_abrir');
    hoje = fechada.abreEm;
    expect((await api.capsulas()).find((c) => c.id === fechada.id)).toMatchObject({ pronta: true, abertaEm: null });
    expect((await api.resumoNos()).capsulasParaAbrir).toBe(2);
    expect((await api.abrirCapsula(fechada.id)).texto).toEqual(expect.any(String));
  });

  it('cápsulas: só quem recebe abre', async () => {
    const api = nova();
    const minha = (await api.capsulas()).find((c) => c.autorId === DEMO_EU && c.abertaEm === null);
    expect(await codigo(api.abrirCapsula(minha?.id ?? ''))).toBe('nao_encontrado');
    expect(await codigo(api.abrirCapsula('nao-existe'))).toBe('nao_encontrado');
    expect((await api.capsulas()).find((c) => c.id === minha?.id)?.abertaEm).toBeNull();
  });

  it('cápsulas: escrever (aparado, para o par) e os limites do título, da carta e da data', async () => {
    const api = nova();
    const id = await api.escreverCapsula({ titulo: '  Para o verão ', texto: ' Lembras-te de hoje? ', abreEm: '2027-07-01' });
    expect((await api.capsulas()).find((c) => c.id === id)).toMatchObject({
      autorId: DEMO_EU, destinatarioId: DEMO_PAR, titulo: 'Para o verão', texto: 'Lembras-te de hoje?', abreEm: '2027-07-01',
      abertaEm: null, pronta: false, editavel: true,
    });
    const base = { titulo: 'a', texto: 'a', abreEm: '2027-07-01' };
    expect(await codigo(api.escreverCapsula({ ...base, titulo: '  ' }))).toBe('titulo_vazio');
    expect(await codigo(api.escreverCapsula({ ...base, titulo: 'a'.repeat(61) }))).toBe('titulo_longo');
    expect(await codigo(api.escreverCapsula({ ...base, texto: ' ' }))).toBe('texto_vazio');
    expect(await codigo(api.escreverCapsula({ ...base, texto: 'a'.repeat(5001) }))).toBe('texto_longo');
    // De amanhã a 10 anos.
    expect(await codigo(api.escreverCapsula({ ...base, abreEm: HOJE }))).toBe('data_fora_do_limite');
    expect(await codigo(api.escreverCapsula({ ...base, abreEm: '2036-12-14' }))).toBe('data_fora_do_limite');
    await api.escreverCapsula({ ...base, abreEm: '2026-12-14' });
    await api.escreverCapsula({ ...base, titulo: 'a'.repeat(60), texto: 'a'.repeat(5000), abreEm: '2036-12-13' });
    expect(await api.capsulas()).toHaveLength(7);
  });

  it('cápsulas: editar só o que escrevi e enquanto não está pronta; a data só se verifica se mudar', async () => {
    let hoje = HOJE;
    const api = criarApiDemo(() => hoje);
    const cs = await api.capsulas();
    const editavel = cs.find((c) => c.editavel);
    const aberta = cs.find((c) => c.autorId === DEMO_EU && c.abertaEm !== null);
    const doPar = cs.find((c) => c.autorId === DEMO_PAR && !c.pronta);
    if (!editavel || !aberta || !doPar) throw new Error('faltam cápsulas de exemplo');
    await api.editarCapsula(editavel.id, { titulo: ' Outro título ', texto: 'Outra carta.', abreEm: '2027-03-01' });
    expect((await api.capsulas()).find((c) => c.id === editavel.id)).toMatchObject({ titulo: 'Outro título', texto: 'Outra carta.', abreEm: '2027-03-01', editavel: true });
    const igual = { titulo: 'Outro título', texto: 'Outra carta.', abreEm: '2027-03-01' };
    expect(await codigo(api.editarCapsula(editavel.id, { ...igual, titulo: ' ' }))).toBe('titulo_vazio');
    expect(await codigo(api.editarCapsula(editavel.id, { ...igual, abreEm: HOJE }))).toBe('data_fora_do_limite');
    expect(await codigo(api.editarCapsula(aberta.id, igual))).toBe('capsula_bloqueada');
    expect(await codigo(api.editarCapsula(doPar.id, igual))).toBe('nao_encontrado');
    expect((await api.capsulas()).find((c) => c.id === doPar.id)?.titulo).toBe(doPar.titulo);
    // No dia de abrir já não se muda.
    hoje = '2027-03-01';
    expect(await codigo(api.editarCapsula(editavel.id, igual))).toBe('capsula_bloqueada');
    expect((await api.capsulas()).find((c) => c.id === editavel.id)?.editavel).toBe(false);
  });

  it('cápsulas: apagar só o que escrevi e enquanto ninguém abriu (mesmo já pronta)', async () => {
    let hoje = HOJE;
    const api = criarApiDemo(() => hoje);
    const cs = await api.capsulas();
    const minha = cs.find((c) => c.editavel);
    const aberta = cs.find((c) => c.autorId === DEMO_EU && c.abertaEm !== null);
    const doPar = cs.find((c) => c.autorId === DEMO_PAR);
    if (!minha || !aberta || !doPar) throw new Error('faltam cápsulas de exemplo');
    expect(await codigo(api.apagarCapsula(aberta.id))).toBe('capsula_bloqueada');
    expect(await codigo(api.apagarCapsula(doPar.id))).toBe('nao_encontrado');
    expect(await api.capsulas()).toHaveLength(4);
    hoje = minha.abreEm; // pronta para o par, mas ele ainda não a abriu
    await api.apagarCapsula(minha.id);
    expect((await api.capsulas()).map((c) => c.id)).not.toContain(minha.id);
  });
});
