import { ErroApp, codigoDaBd, codigoDe, traduzirErro } from './erros';

describe('traduzirErro', () => {
  const casos: [string, string][] = [
    ['codigo_invalido', 'Esse código não existe. Confirma as letras com o teu par.'],
    ['espaco_cheio', 'Esse espaço já tem duas pessoas.'],
    ['proprio_espaco', 'Esse é o teu próprio código. Envia-o ao teu par.'],
    ['ja_tem_par', 'Já estás num espaço com o teu par.'],
    ['dia_fora_do_limite', 'Só dá para escrever até 7 dias para trás.'],
    ['texto_vazio', 'Escreve pelo menos uma palavra.'],
    ['texto_longo', 'Texto demasiado longo para este campo.'],
    ['espaco_fechado', 'Este espaço está só para leitura.'],
    ['codigo_errado', 'Esse código não está certo ou já expirou. Pede um novo.'],
    ['muitos_pedidos', 'Já pediste vários códigos. Espera um minuto e tenta outra vez.'],
  ];
  it.each(casos)('traduz %s', (codigo, texto) => {
    expect(traduzirErro({ message: codigo })).toBe(texto);
    expect(traduzirErro(new ErroApp(codigo))).toBe(texto);
  });

  // Os códigos que a base de dados e as funções levantam (inglês) dão as mesmas mensagens.
  const daBd: [string, string][] = [
    ['invalid_code', 'Esse código não existe. Confirma as letras com o teu par.'],
    ['space_full', 'Esse espaço já tem duas pessoas.'],
    ['own_space', 'Esse é o teu próprio código. Envia-o ao teu par.'],
    ['already_paired', 'Já estás num espaço com o teu par.'],
    ['day_out_of_range', 'Só dá para escrever até 7 dias para trás.'],
    ['empty_text', 'Escreve pelo menos uma palavra.'],
    ['text_too_long', 'Texto demasiado longo para este campo.'],
    ['space_closed', 'Este espaço está só para leitura.'],
    ['question_not_found', 'Esta pergunta já não está disponível.'],
  ];
  it.each(daBd)('traduz o código da base de dados %s', (codigo, texto) => {
    expect(traduzirErro({ message: codigo })).toBe(texto);
  });

  it.each([
    ['no_session', 'sem_sessao'], ['no_profile', 'sem_perfil'], ['no_space', 'sem_espaco'], ['invalid_timezone', 'fuso_invalido'],
    ['too_many_attempts', 'demasiadas_tentativas'], ['invalid_photo', 'foto_invalida'], ['failed', 'falhou'],
  ])('o código %s da base de dados é o %s da app, com texto próprio', (bd, app) => {
    expect(codigoDaBd(bd)).toBe(app);
    expect(traduzirErro({ message: bd })).toBe(traduzirErro(new ErroApp(app)));
    expect(traduzirErro({ message: bd })).not.toBe('Algo correu mal. Tenta outra vez.');
  });

  it('um código que a app não conhece passa como está', () => {
    expect(codigoDaBd('outra_coisa')).toBe('outra_coisa');
    expect(codigoDaBd('constructor')).toBe('constructor');
  });

  it('traduz erros de rede', () => {
    const rede = 'Sem ligação. Tenta outra vez quando tiveres rede.';
    expect(traduzirErro(new TypeError('Network request failed'))).toBe(rede);
    expect(traduzirErro(new TypeError('fetch failed'))).toBe(rede);
    expect(traduzirErro({ message: 'Network request failed' })).toBe(rede);
    expect(traduzirErro({ message: 'TypeError: Network request failed' })).toBe(rede);
    expect(traduzirErro(new ErroApp('TypeError: fetch failed'))).toBe(rede);
    expect(traduzirErro(new ErroApp('rede'))).toBe(rede);
  });

  it.each(['fuso_invalido', 'oauth_falhou', 'falhou', 'nao_autorizado'])('traduz %s (não é o genérico)', (c) => {
    expect(traduzirErro(new ErroApp(c))).not.toBe('Algo correu mal. Tenta outra vez.');
  });

  it('traduz pergunta_com_respostas', () => {
    expect(traduzirErro(new ErroApp('pergunta_com_respostas'))).toBe('Já há respostas a esta pergunta; por isso fica.');
  });

  // As cápsulas do tempo: código da base de dados → código da app → texto.
  const capsulas: [string, string, string][] = [
    ['no_partner', 'sem_par', 'Convida o teu par primeiro: as cápsulas são para ele ou para ela.'],
    ['empty_title', 'titulo_vazio', 'Dá-lhe um título.'],
    ['title_too_long', 'titulo_longo', 'Esse título é demasiado longo. Encurta-o um pouco.'],
    ['open_date_out_of_range', 'data_fora_do_limite', 'Escolhe uma data entre amanhã e daqui a 10 anos.'],
    ['capsule_locked', 'capsula_bloqueada', 'Esta cápsula já está pronta a abrir; já não se muda.'],
    ['capsule_not_ready', 'capsula_por_abrir', 'Ainda não é o dia de abrir esta cápsula.'],
    ['not_found', 'nao_encontrado', 'Isto já não está aqui. Volta atrás e abre a lista outra vez.'],
  ];
  it.each(capsulas)('cápsulas: %s é %s, com texto próprio', (bd, app, texto) => {
    expect(codigoDaBd(bd)).toBe(app);
    expect(traduzirErro({ message: bd })).toBe(texto);
    expect(traduzirErro(new ErroApp(app))).toBe(texto);
  });

  it('os erros de título servem qualquer secção: sem "momento" e sem limites por preencher', () => {
    for (const c of ['titulo_vazio', 'titulo_longo']) {
      expect(traduzirErro(new ErroApp(c))).not.toMatch(/momento|\{|\d/);
    }
  });

  it('traduz demo_indisponivel', () => {
    expect(traduzirErro(new ErroApp('demo_indisponivel'))).toMatch(/demonstração/);
  });

  it('usa texto genérico para o desconhecido', () => {
    const g = 'Algo correu mal. Tenta outra vez.';
    expect(traduzirErro({ message: 'qualquer' })).toBe(g);
    expect(traduzirErro(null)).toBe(g);
    expect(traduzirErro('x')).toBe(g);
  });
});

describe('codigoDe', () => {
  it('lê o código de ErroApp e de erros com message', () => {
    expect(codigoDe(new ErroApp('texto_vazio'))).toBe('texto_vazio');
    expect(codigoDe({ message: 'texto_vazio' })).toBe('texto_vazio');
    expect(codigoDe({ message: 'empty_text' })).toBe('texto_vazio');
    expect(codigoDe(undefined)).toBe('desconhecido');
  });
});
