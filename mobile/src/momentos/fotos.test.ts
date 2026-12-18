import { manipulateAsync } from 'expo-image-manipulator';
import { enviarTodas, LARGURA_ICONE, prepararFoto } from './fotos';

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(async () => ({ uri: 'file:///pronta.jpg', width: 1600, height: 1200 })),
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
}));

const manipular = manipulateAsync as jest.Mock;

beforeEach(() => manipular.mockClear());

describe('prepararFoto', () => {
  it('reduz para 1600 de largura uma foto mais larga (4032)', async () => {
    const uri = await prepararFoto('file:///IMG_0001.HEIC', 4032);
    expect(manipular).toHaveBeenCalledWith('file:///IMG_0001.HEIC', [{ resize: { width: 1600 } }], { compress: 0.8, format: 'jpeg' });
    expect(uri).toBe('file:///pronta.jpg');
  });

  it('não mexe no tamanho de uma foto estreita (1200), mas converte na mesma para JPEG 0,8', async () => {
    await prepararFoto('file:///estreita.png', 1200);
    expect(manipular).toHaveBeenCalledWith('file:///estreita.png', [], { compress: 0.8, format: 'jpeg' });
  });

  it('exatamente 1600 não é redimensionada', async () => {
    await prepararFoto('file:///certa.jpg', 1600);
    expect(manipular).toHaveBeenCalledWith('file:///certa.jpg', [], { compress: 0.8, format: 'jpeg' });
  });

  it('ícone do espaço: no máximo 512 de largura', async () => {
    await prepararFoto('file:///icone.jpg', 3000, LARGURA_ICONE);
    expect(manipular).toHaveBeenCalledWith('file:///icone.jpg', [{ resize: { width: 512 } }], { compress: 0.8, format: 'jpeg' });
  });
});

describe('enviarTodas', () => {
  it('envia em sequência e devolve os caminhos pela mesma ordem', async () => {
    const ordem: string[] = [];
    const enviar = jest.fn(async (uri: string) => {
      ordem.push(`inicio ${uri}`);
      await new Promise((ok) => setTimeout(ok, uri === 'a' ? 10 : 0));
      ordem.push(`fim ${uri}`);
      return `caminho-${uri}`;
    });
    const apagar = jest.fn(async () => {});
    await expect(enviarTodas(['a', 'b'], enviar, apagar)).resolves.toEqual(['caminho-a', 'caminho-b']);
    // A segunda só começa quando a primeira acaba.
    expect(ordem).toEqual(['inicio a', 'fim a', 'inicio b', 'fim b']);
    expect(apagar).not.toHaveBeenCalled();
  });

  it('envio_falhado_limpa: a 2.ª de 3 falha → apaga a 1.ª já enviada e rejeita', async () => {
    const erro = new Error('Network request failed');
    const enviar = jest.fn(async (uri: string) => {
      if (uri === 'file:///2.jpg') throw erro;
      return `caminho1`;
    });
    const apagar = jest.fn(async (_caminhos: string[]) => {});
    await expect(enviarTodas(['file:///1.jpg', 'file:///2.jpg', 'file:///3.jpg'], enviar, apagar)).rejects.toBe(erro);
    expect(apagar).toHaveBeenCalledWith(['caminho1']);
    // A 3.ª nunca chega a ser enviada.
    expect(enviar).toHaveBeenCalledTimes(2);
  });

  it('se a primeira falhar, não há nada para apagar', async () => {
    const apagar = jest.fn(async () => {});
    await expect(enviarTodas(['x'], async () => Promise.reject(new Error('falhou')), apagar)).rejects.toThrow('falhou');
    expect(apagar).not.toHaveBeenCalled();
  });

  it('o erro do envio ganha mesmo que apagar também falhe', async () => {
    const erro = new Error('envio');
    let n = 0;
    const enviar = async () => {
      if (++n === 2) throw erro;
      return 'c1';
    };
    await expect(enviarTodas(['1', '2'], enviar, async () => Promise.reject(new Error('apagar')))).rejects.toBe(erro);
  });

  it('lista vazia: nada a fazer', async () => {
    const enviar = jest.fn();
    await expect(enviarTodas([], enviar, jest.fn())).resolves.toEqual([]);
    expect(enviar).not.toHaveBeenCalled();
  });
});
