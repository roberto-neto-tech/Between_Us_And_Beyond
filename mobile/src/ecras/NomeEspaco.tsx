// "Nome e ícone" do espaço (só apresentação): a rota app/(tabs)/nos/nome.tsx envia a foto e grava.
import { useRef, useState } from 'react';
import { Text, View, type ImageSourcePropType } from 'react-native';
import type { Espaco } from '../api';
import { CORES_ICONE, COR_ICONE_PADRAO, EMOJIS_ESPACO, HEX_ICONE, NOME_ESPACO_MAX, nomeDoEspaco, nomeEspacoValido } from '../lib/espaco';
import type { FotoEscolhida } from '../nos/escolherFoto';
import { Emoji, IconeEspaco } from '../nos/IconeEspaco';
import { SUGESTOES_NOME, t, type ChaveTexto } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Campo, Ecra, Escolhas, PaletaCores, Sugestoes, Titulo } from '../ui';
import { ErroGeral } from './comum';

export type IconeInicial = Pick<Espaco, 'nome' | 'iconeEmoji' | 'iconeCor' | 'iconeFoto'>;

/** A foto do ícone: a que já está guardada, uma nova escolhida agora, ou nenhuma (emoji). */
export type FotoIcone = { tipo: 'manter' } | ({ tipo: 'nova' } & FotoEscolhida) | { tipo: 'nenhuma' };

export type EscolhaIcone = { nome: string | null; iconeEmoji: string | null; iconeCor: string; foto: FotoIcone };

export type PropsNomeEspaco = {
  inicial: IconeInicial;
  /** A foto já guardada (URL assinado), quando há. */
  fonteFotoAtual: ImageSourcePropType | null;
  /** Abre a galeria; null se cancelar. */
  aoEscolherFoto: () => Promise<FotoEscolhida | null>;
  /** Grava; rejeita se falhar (o ecrã mostra `erroDe(e)` e fica aberto). */
  aoGuardar: (e: EscolhaIcone) => Promise<void>;
  erroDe: (e: unknown) => string;
  aoVoltar: () => void;
  /** Só para os estados de exemplo (/dev/ecra). */
  outroInicial?: string;
  fotoInicial?: FotoIcone;
};

const OUTRO = t('nome_outro');
const APP = t('nome_app');
const OPCOES_NOME = [...SUGESTOES_NOME, OUTRO, APP];

const CORES = CORES_ICONE.map((k) => ({ valor: k, hex: HEX_ICONE[k], nome: t(`cor_${k}` as ChaveTexto) }));

export function NomeEspaco(p: PropsNomeEspaco) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const ini = p.inicial;
  // A escolha do nome: uma sugestão, "Outro…" (com o texto) ou o nome da app (null).
  const [escolha, setEscolha] = useState<string>(
    p.outroInicial !== undefined ? OUTRO : ini.nome === null ? APP : SUGESTOES_NOME.includes(ini.nome) ? ini.nome : OUTRO,
  );
  const [outro, setOutro] = useState(p.outroInicial ?? (ini.nome && !SUGESTOES_NOME.includes(ini.nome) ? ini.nome : ''));
  const [emoji, setEmoji] = useState<string | null>(ini.iconeEmoji);
  const [cor, setCor] = useState<string>(ini.iconeCor ?? COR_ICONE_PADRAO);
  const [foto, setFoto] = useState<FotoIcone>(p.fotoInicial ?? (ini.iconeFoto ? { tipo: 'manter' } : { tipo: 'nenhuma' }));
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const ocupado = useRef(false);

  const nome = escolha === APP ? null : escolha === OUTRO ? nomeEspacoValido(outro) : escolha;
  const nomeOk = escolha !== OUTRO || nome !== null;
  const longo = escolha === OUTRO && outro.trim().length > NOME_ESPACO_MAX;

  const fonte = foto.tipo === 'nova' ? { uri: foto.uri } : foto.tipo === 'manter' ? p.fonteFotoAtual : null;
  const previa = { iconeEmoji: emoji, iconeCor: cor, iconeFoto: foto.tipo === 'nenhuma' ? null : 'foto' };

  const escolherFoto = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setErroFoto(null);
    try {
      const f = await p.aoEscolherFoto();
      if (f) setFoto({ tipo: 'nova', ...f });
    } catch {
      setErroFoto(t('nome_foto_erro'));
    } finally {
      ocupado.current = false;
    }
  };

  const guardar = async () => {
    if (ocupado.current || !nomeOk) return;
    ocupado.current = true;
    setAGravar(true);
    setErro(null);
    try {
      await p.aoGuardar({ nome, iconeEmoji: emoji, iconeCor: cor, foto });
    } catch (e) {
      setErro(p.erroDe(e));
    } finally {
      ocupado.current = false;
      setAGravar(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('nos_voltar')} aoVoltar={p.aoVoltar} titulo={t('nos_titulo')} />
        <Titulo titulo={t('nome_titulo')} subtitulo={t('nome_subtitulo')} />

        {/* Assim fica: o ícone e o nome como aparecem em Nós. */}
        <View style={{ alignItems: 'center', gap: esp.m, paddingVertical: esp.s }}>
          <IconeEspaco espaco={previa} tamanho={72} fonte={fonte} testID="previa" />
          <Text style={{ ...tipo.tituloM, color: c.texto, textAlign: 'center' }}>{nome ?? nomeDoEspaco(escolha === APP ? { nome: null } : { nome: outro.trim() || null })}</Text>
        </View>

        <View style={{ gap: esp.m }}>
          <Text accessibilityRole="header" style={{ ...tipo.secao, color: c.texto }}>
            {t('nome_secao_nome')}
          </Text>
          <Sugestoes rotulo={t('nome_sugestoes')} opcoes={OPCOES_NOME} valor={escolha} aoEscolher={(v) => v && setEscolha(v)} testID="sugestoes-nome" />
          {escolha === OUTRO ? (
            <Campo
              rotulo={t('nome_outro_campo')}
              placeholder={t('nome_outro_exemplo')}
              valor={outro}
              aoMudar={setOutro}
              autoCapitalize="words"
              erro={longo ? t('erro_nome_espaco_longo', { max: NOME_ESPACO_MAX }) : null}
              ajuda={t('nome_contador', { n: outro.trim().length, max: NOME_ESPACO_MAX })}
              testID="campo-outro"
            />
          ) : null}
        </View>

        <View style={{ gap: esp.m }}>
          <Text accessibilityRole="header" style={{ ...tipo.secao, color: c.texto }}>
            {t('nome_secao_icone')}
          </Text>
          <Escolhas
            rotulo={t('nome_emojis')}
            colunas={5}
            valor={foto.tipo === 'nenhuma' ? emoji : null}
            aoEscolher={(e) => {
              setEmoji(e);
              setFoto({ tipo: 'nenhuma' });
            }}
            itens={EMOJIS_ESPACO.map((e, i) => ({
              chave: e,
              rotulo: t('nome_emoji', { e }),
              conteudo: (
                <View testID={`av-emoji-${i}`} style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <Emoji emoji={e} tamanho={28} cor={c.texto} />
                </View>
              ),
            }))}
            testID="emojis"
          />
          <Text style={{ ...tipo.corpoP, color: c.texto }}>{t('nome_cores')}</Text>
          <PaletaCores
            rotulo={t('nome_cores')}
            cores={CORES}
            colunas={4}
            valor={cor}
            aoEscolher={(k) => {
              setCor(k);
              // Uma cor sem emoji não se veria: o coração por defeito vai junto.
              if (!emoji) setEmoji('❤️');
              setFoto({ tipo: 'nenhuma' });
            }}
            testID="cores-icone"
          />
          <Botao
            titulo={foto.tipo === 'nenhuma' ? t('nome_foto') : t('nome_outra_foto')}
            icone="foto"
            variante="secundario"
            aoPremir={() => void escolherFoto()}
            testID="usar-foto"
          />
          {erroFoto ? <Text style={{ ...tipo.ajuda, color: c.perigo }}>{erroFoto}</Text> : <Text style={{ ...tipo.ajuda, color: c.suave }}>{t('nome_foto_ajuda')}</Text>}
        </View>

        <View style={{ gap: esp.m, paddingTop: esp.s }}>
          <ErroGeral texto={erro} />
          <Botao titulo={aGravar ? t('nome_a_guardar') : t('nome_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} desativado={!nomeOk} testID="guardar" />
        </View>
      </Ecra>
    </View>
  );
}
