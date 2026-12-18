// A cópia que cada pessoa leva antes de sair do espaço ou de apagar a conta:
// um ZIP com `dados.json` (o que escreveu) e `fotos/<nome>.jpg` (as fotos que guardou).
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { Platform } from 'react-native';
import { ErroApp } from '../api/erros';

export type FotoCopia = { caminho: string; base64: string };

const MIME_ZIP = 'application/zip';
/** Fotos descarregadas ao mesmo tempo. */
const EM_PARALELO = 4;

/** `between-us-and-beyond-copia-AAAA-MM-DD.zip` */
export function nomeDaCopia(hoje: string): string {
  return `between-us-and-beyond-copia-${hoje}.zip`;
}

/**
 * Nome de uma foto dentro do ZIP: o fim do caminho no bucket, só com `[A-Za-z0-9._-]`.
 * Um nome vazio, `.` ou `..` passa a `foto.jpg`; um nome repetido leva `-2`, `-3`… antes da extensão.
 */
export function nomeNoZip(caminho: string, usados: Set<string>): string {
  const limpo = (caminho.split('/').pop() ?? '').replace(/[^A-Za-z0-9._-]/g, '');
  const base = limpo === '' || limpo === '.' || limpo === '..' ? 'foto.jpg' : limpo;
  const ponto = base.lastIndexOf('.');
  const [raiz, ext] = ponto > 0 ? [base.slice(0, ponto), base.slice(ponto)] : [base, ''];
  let nome = base;
  for (let n = 2; usados.has(nome.toLowerCase()); n++) nome = `${raiz}-${n}${ext}`;
  // Sem distinguir maiúsculas: há sistemas de ficheiros onde `A.jpg` e `a.jpg` são o mesmo.
  usados.add(nome.toLowerCase());
  return nome;
}

/** Base64 de um ZIP com `dados.json` e `fotos/<nome>.jpg` (ver `nomeNoZip`). */
// TODO: escrever o ZIP para um ficheiro aos poucos (foto a foto) em vez de juntar tudo em memória em base64;
// com centenas de fotos isto pesa num telemóvel antigo.
export async function montarZip(dados: unknown, fotos: FotoCopia[]): Promise<string> {
  const zip = new JSZip();
  zip.file('dados.json', JSON.stringify(dados, null, 2));
  const usados = new Set<string>();
  for (const f of fotos) zip.file(`fotos/${nomeNoZip(f.caminho, usados)}`, f.base64, { base64: true });
  return zip.generateAsync({ type: 'base64' });
}

/** Caminhos das fotos dos meus momentos (`moments[].photos`), tal como vêm de `exportarMeusDados`, sem repetir. */
export function caminhosDasFotos(dados: unknown): string[] {
  const momentos = (dados as { moments?: unknown } | null)?.moments;
  if (!Array.isArray(momentos)) return [];
  const todas = momentos.flatMap((m: { photos?: unknown } | null) => (Array.isArray(m?.photos) ? m.photos : []));
  return [...new Set(todas.filter((c): c is string => typeof c === 'string' && c.length > 0))];
}

/** Descarrega uma foto (URL assinado) e devolve-a em base64. */
export async function descarregarFoto(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new ErroApp('falhou');
  const blob = await r.blob();
  return new Promise<string>((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onerror = () => rejeitar(new ErroApp('falhou'));
    // "data:image/jpeg;base64,AAAA" → "AAAA"
    leitor.onload = () => resolver(String(leitor.result).split(',').pop() ?? '');
    leitor.readAsDataURL(blob);
  });
}

type Fontes = {
  exportar: () => Promise<unknown>;
  urls: (caminhos: string[]) => Promise<Record<string, string>>;
  descarregar?: (url: string) => Promise<string>;
  /** Outras fotos minhas que não vêm nos momentos (ex.: a foto do ícone do espaço). */
  outras?: string[];
};

/**
 * Exporta o que é meu, descarrega as minhas fotos e monta o ZIP (base64).
 * Se uma foto não vier, falha: a cópia nunca fica a meio sem a pessoa saber.
 */
export async function prepararCopia({ exportar, urls, descarregar = descarregarFoto, outras = [] }: Fontes): Promise<string> {
  const dados = await exportar();
  const caminhos = [...new Set([...caminhosDasFotos(dados), ...outras])];
  const enderecos = caminhos.length > 0 ? await urls(caminhos) : {};
  const fotos: FotoCopia[] = [];
  for (let i = 0; i < caminhos.length; i += EM_PARALELO) {
    const grupo = caminhos.slice(i, i + EM_PARALELO);
    fotos.push(
      ...(await Promise.all(
        grupo.map(async (caminho) => {
          const url = enderecos[caminho];
          if (!url) throw new ErroApp('falhou');
          return { caminho, base64: await descarregar(url) };
        }),
      )),
    );
  }
  return montarZip(dados, fotos);
}

/**
 * No telemóvel: escreve o ZIP na cache e abre a folha de partilha (guardar em Ficheiros, enviar…).
 * Na web: descarrega o ficheiro pelo navegador.
 */
export async function guardarEPartilhar(base64Zip: string, nomeFicheiro: string): Promise<void> {
  if (Platform.OS === 'web') return descarregarNaWeb(base64Zip, nomeFicheiro);
  if (!(await Sharing.isAvailableAsync())) throw new ErroApp('copia_indisponivel');
  const ficheiro = new File(Paths.cache, nomeFicheiro);
  if (ficheiro.exists) ficheiro.delete();
  ficheiro.create();
  await ficheiro.write(base64Zip, { encoding: 'base64' });
  await Sharing.shareAsync(ficheiro.uri, { mimeType: MIME_ZIP, UTI: 'public.zip-archive' });
}

function descarregarNaWeb(base64Zip: string, nomeFicheiro: string): void {
  if (typeof document === 'undefined' || typeof atob !== 'function') throw new ErroApp('copia_indisponivel');
  const binario = atob(base64Zip);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: MIME_ZIP }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeFicheiro;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
