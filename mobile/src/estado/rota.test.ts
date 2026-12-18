import { redirecionar, rotaInicial } from './rota';

describe('rotaInicial', () => {
  it('sem sessão → entrar', () => {
    expect(rotaInicial({ sessao: false, perfil: false, espaco: false })).toBe('/entrar');
  });
  it('com sessão e sem perfil → perfil', () => {
    expect(rotaInicial({ sessao: true, perfil: false, espaco: false })).toBe('/primeira-vez/perfil');
  });
  it('com perfil e sem espaço → espaço', () => {
    expect(rotaInicial({ sessao: true, perfil: true, espaco: false })).toBe('/primeira-vez/espaco');
  });
  it('com perfil e espaço → diário', () => {
    expect(rotaInicial({ sessao: true, perfil: true, espaco: true })).toBe('/(tabs)/diario');
  });
  it('sem sessão ignora perfil e espaço antigos', () => {
    expect(rotaInicial({ sessao: false, perfil: true, espaco: true })).toBe('/entrar');
  });
});

describe('redirecionar', () => {
  const sem = { sessao: false, perfil: false, espaco: false };
  const pronto = { sessao: true, perfil: true, espaco: true };

  it('fica onde está quando já está no destino', () => {
    expect(redirecionar(['entrar'], sem)).toBeNull();
    expect(redirecionar(['primeira-vez', 'perfil'], { sessao: true, perfil: false, espaco: false })).toBeNull();
  });
  it('manda para o destino a partir de qualquer outro sítio', () => {
    expect(redirecionar([], sem)).toBe('/entrar');
    expect(redirecionar(['(tabs)', 'diario'], sem)).toBe('/entrar');
    expect(redirecionar(['entrar'], { sessao: true, perfil: true, espaco: false })).toBe('/primeira-vez/espaco');
  });
  it('com tudo pronto, sai do início, de entrar e da primeira vez', () => {
    expect(redirecionar([], pronto)).toBe('/(tabs)/diario');
    expect(redirecionar(['entrar'], pronto)).toBe('/(tabs)/diario');
    expect(redirecionar(['primeira-vez', 'espaco'], pronto)).toBe('/(tabs)/diario');
  });
  it('com tudo pronto, deixa estar nos outros ecrãs da app', () => {
    expect(redirecionar(['(tabs)', 'diario'], pronto)).toBeNull();
    expect(redirecionar(['(tabs)', 'nos', 'definicoes'], pronto)).toBeNull();
  });

  it('com erro ao carregar: dos ecrãs de entrada vai para o início (que mostra o erro); nos outros fica', () => {
    expect(redirecionar(['entrar'], { ...sem, erro: true })).toBe('/');
    expect(redirecionar(['primeira-vez', 'perfil'], { ...sem, sessao: true, erro: true })).toBe('/');
    expect(redirecionar([], { ...sem, erro: true })).toBeNull();
    expect(redirecionar(['(tabs)', 'diario'], { ...pronto, erro: true })).toBeNull();
  });
});
