import { ErroApp, codigoDe, traduzirErro } from './erros';

describe('traduzirErro', () => {
  const casos: [string, string][] = [
    ['codigo_invalido', 'Esse código não existe. Confirma as letras com o teu par.'],
    ['espaco_cheio', 'Esse espaço já tem duas pessoas.'],
    ['proprio_espaco', 'Esse é o teu próprio código. Envia-o ao teu par.'],
    ['ja_tem_par', 'Já estás num espaço com o teu par.'],
    ['dia_fora_do_limite', 'Só dá para escrever até 7 dias para trás.'],
    ['texto_vazio', 'Escreve pelo menos uma palavra.'],
    ['texto_longo', 'Texto demasiado longo (máx. 2000 caracteres).'],
    ['espaco_fechado', 'Este espaço está só para leitura.'],
    ['codigo_errado', 'Esse código não está certo ou já expirou. Pede um novo.'],
    ['muitos_pedidos', 'Já pediste vários códigos. Espera um minuto e tenta outra vez.'],
  ];
  it.each(casos)('traduz %s', (codigo, texto) => {
    expect(traduzirErro({ message: codigo })).toBe(texto);
    expect(traduzirErro(new ErroApp(codigo))).toBe(texto);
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
    expect(codigoDe(undefined)).toBe('desconhecido');
  });
});
