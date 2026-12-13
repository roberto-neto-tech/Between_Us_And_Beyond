// Sair do espaço / apagar a conta (só apresentação): a rota app/(tabs)/nos/sair.tsx liga-a à api.
// Explica o que acontece, oferece a cópia e só ativa o botão final depois de se escrever a palavra.
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { ErroApp } from '../api/erros';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Campo, Cartao, Ecra, IconeCaixa, Titulo, type NomeIcone } from '../ui';
import { Secao } from './comum';

export type ModoSair = 'sair' | 'apagar';
type EstadoCopia = 'parada' | 'a-preparar' | 'pronta';

export type PropsSair = {
  modo: ModoSair;
  /** Como se diz o par no início de uma frase ("A Marina", "O Roberto", "Alex"); sem par, fica "O teu par". */
  par?: string | null;
  /** Exporta, junta as fotos e partilha o ZIP. */
  aoCopia: () => Promise<void>;
  /** Sai do espaço ou apaga a conta; se correr bem, a app muda de ecrã sozinha. */
  aoConfirmar: () => Promise<void>;
  aoVoltar: () => void;
  /** Texto do erro do passo final (diz o que fazer). */
  erroDe: (e: unknown) => string;
  /** Conta Apple no iPhone: avisa que a folha da Apple vai aparecer ao apagar a conta. */
  avisoApple?: boolean;
  /** Só para os estados de exemplo (/dev/ecra). */
  inicial?: { palavra?: string; copia?: 'a-preparar' | 'erro'; erroFinal?: string };
};

/** A palavra conta em maiúsculas ou minúsculas e sem os espaços à volta. */
export function palavraCerta(escrita: string, modo: ModoSair): boolean {
  return escrita.trim().toUpperCase() === t(modo === 'sair' ? 'sair_palavra' : 'apagar_palavra');
}

export function Sair(p: PropsSair) {
  const { c, d } = useTema();
  const { esp } = d;
  const sair = p.modo === 'sair';
  const acao = t(sair ? 'def_sair_espaco' : 'def_apagar_conta');
  const [palavra, setPalavra] = useState(p.inicial?.palavra ?? '');
  const [copia, setCopia] = useState<EstadoCopia>(p.inicial?.copia === 'a-preparar' ? 'a-preparar' : 'parada');
  const [erroCopia, setErroCopia] = useState<string | null>(p.inicial?.copia === 'erro' ? t('sair_copia_erro') : null);
  const [aConfirmar, setAConfirmar] = useState(false);
  const [erroFinal, setErroFinal] = useState<string | null>(p.inicial?.erroFinal ?? null);
  // Um segundo toque enquanto o primeiro trabalha é ignorado (a cópia e o passo final nunca correm juntos).
  const ocupado = useRef(false);

  const descarregar = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setCopia('a-preparar');
    setErroCopia(null);
    try {
      await p.aoCopia();
      setCopia('pronta');
    } catch (e) {
      setCopia('parada');
      // Um telemóvel que não partilha ficheiros não melhora com outra tentativa: diz-se isso mesmo.
      setErroCopia(t(e instanceof ErroApp && e.codigo === 'copia_indisponivel' ? 'erro_copia_indisponivel' : 'sair_copia_erro'));
    } finally {
      ocupado.current = false;
    }
  };
  const confirmar = async () => {
    if (ocupado.current || !palavraCerta(palavra, p.modo)) return;
    ocupado.current = true;
    setAConfirmar(true);
    setErroFinal(null);
    try {
      // Se correr bem fica ocupado: a app sai deste ecrã (escolher um espaço, ou entrar).
      await p.aoConfirmar();
    } catch (e) {
      setErroFinal(p.erroDe(e));
      setAConfirmar(false);
      ocupado.current = false;
    }
  };

  const aCopiar = copia === 'a-preparar';
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra espaco={esp.xl}>
        <View style={{ gap: esp.l }}>
          <BarraVoltar rotuloVoltar={t('def_voltar')} aoVoltar={p.aoVoltar} titulo={t('def_titulo')} />
          <View style={{ gap: esp.s }}>
            <Titulo titulo={acao} />
            <Text style={{ ...d.tipo.subtitulo, color: c.suave }}>{t('sair_subtitulo')}</Text>
          </View>
          <Cartao estilo={{ gap: esp.l }} testID="sair-explicacao">
            <Ponto icone="diario" titulo={t(sair ? 'sair_teu_titulo' : 'apagar_teu_titulo')} texto={t(sair ? 'sair_teu_texto' : 'apagar_teu_texto')} />
            <Ponto icone="coracao" titulo={t('sair_par_titulo', { par: p.par || t('sair_par_generico') })} texto={t('sair_par_texto')} />
            <Ponto icone="cadeado" titulo={t('sair_fim_titulo')} texto={t(sair ? 'sair_fim_texto' : 'apagar_fim_texto')} />
          </Cartao>
        </View>

        <Secao titulo={t('sair_antes')}>
          <Cartao estilo={{ gap: esp.m }}>
            <View style={{ gap: esp.xs }}>
              <Text style={{ ...d.tipo.secao, color: c.texto }}>{t('sair_copia_titulo')}</Text>
              <Text style={{ ...d.tipo.ajuda, color: c.suave }}>{t('sair_copia_texto')}</Text>
            </View>
            <Botao
              titulo={t(aCopiar ? 'sair_copia_a_preparar' : 'sair_copia_botao')}
              variante="secundario"
              icone="partilhar"
              aoPremir={() => void descarregar()}
              aCarregar={aCopiar}
              desativado={aConfirmar}
              testID="descarregar-copia"
            />
            {erroCopia ? (
              <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.ajuda, color: c.perigo }}>
                {erroCopia}
              </Text>
            ) : copia === 'pronta' ? (
              <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.ajuda, color: c.suave }}>
                {t('sair_copia_pronta')}
              </Text>
            ) : null}
          </Cartao>
        </Secao>

        <View style={{ gap: esp.l }}>
          <View style={{ gap: esp.s }}>
            <Campo
              rotulo={t('sair_escreve', { palavra: t(sair ? 'sair_palavra' : 'apagar_palavra') })}
              valor={palavra}
              aoMudar={setPalavra}
              aoSubmeter={() => void confirmar()}
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              returnKeyType="done"
              editable={!aConfirmar}
              testID="campo-palavra"
            />
            {erroFinal ? (
              <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.ajuda, color: c.perigo }}>
                {erroFinal}
              </Text>
            ) : null}
          </View>
          {!sair && p.avisoApple ? (
            <Text testID="aviso-apple" style={{ ...d.tipo.ajuda, color: c.suave }}>
              {t('apagar_aviso_apple')}
            </Text>
          ) : null}
          <View style={{ gap: esp.s }}>
            <Botao
              titulo={aConfirmar ? t(sair ? 'sair_a_sair' : 'apagar_a_apagar') : acao}
              variante="perigo"
              aoPremir={() => void confirmar()}
              aCarregar={aConfirmar}
              desativado={!palavraCerta(palavra, p.modo) || aCopiar}
              testID="confirmar-sair"
            />
            <Botao titulo={t('sair_ficar')} variante="neutro" aoPremir={p.aoVoltar} desativado={aConfirmar} testID="ficar" />
          </View>
        </View>
      </Ecra>
    </View>
  );
}

/** Uma linha da explicação: ícone numa caixa, título e uma frase. */
function Ponto({ icone, titulo, texto }: { icone: NomeIcone; titulo: string; texto: string }) {
  const { c, d } = useTema();
  return (
    <View style={{ flexDirection: 'row', gap: d.esp.m }}>
      <IconeCaixa nome={icone} testID={`ic-ponto-${icone}`} />
      <View style={{ flex: 1, gap: d.esp.xs }}>
        <Text style={{ ...d.tipo.secao, color: c.texto }}>{titulo}</Text>
        <Text style={{ ...d.tipo.ajuda, color: c.suave }}>{texto}</Text>
      </View>
    </View>
  );
}
