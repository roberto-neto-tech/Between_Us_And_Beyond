// Criar/editar um tema personalizado (só apresentação): a rota app/(tabs)/nos/tema.tsx guarda-o.
// A app gera as versões clara e escura (gerarTema) e corrige o contraste; a pré-visualização é ao vivo.
import { useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { BASES_TEMA, hexValido, mascaraHex, NOME_TEMA_MAX, PALETA_TEMA, RASCUNHO_NOVO, temaDoRascunho, type RascunhoTema } from '../temas/paleta';
import { t, type ChaveTexto } from '../textos';
import { gerarTema, useTema, type Base } from '../tema';
import { BarraVoltar, Botao, Campo, Ecra, MiniTema, Opcoes, PaletaCores, Titulo } from '../ui';
import { destaqueEscurecido } from '../ui/cores';
import { TEXTOS_MINI } from './Aparencia';
import { ErroGeral } from './comum';

const BASES = BASES_TEMA.map((b) => ({ valor: b, texto: t(`tema_${b}` as ChaveTexto) }));
const CORES = PALETA_TEMA.map((x) => ({ valor: x.hex, hex: x.hex, nome: t(x.nome) }));

type CampoCor = 'destaque' | 'eu' | 'par';
const ROTULO: Record<CampoCor, ChaveTexto> = { destaque: 'tema_destaque', eu: 'tema_eu', par: 'tema_par' };
const ROTULO_CODIGO: Record<CampoCor, ChaveTexto> = { destaque: 'tema_codigo_destaque', eu: 'tema_codigo_eu', par: 'tema_codigo_par' };

export type PropsEditorTema = {
  editar: boolean;
  inicial: RascunhoTema;
  /** Grava; rejeita se falhar (o ecrã mostra `erroDe(e)`). */
  aoGuardar: (r: RascunhoTema) => Promise<void>;
  erroDe: (e: unknown) => string;
  aoFechar: () => void;
};

export function EditorTema(p: PropsEditorTema) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const [r, setR] = useState<RascunhoTema>(p.inicial);
  // A pré-visualização usa o último código completo de cada cor (enquanto se escreve, não pisca).
  const [validas, setValidas] = useState(() => {
    const v = (k: CampoCor) => (hexValido(p.inicial[k]) ? p.inicial[k] : RASCUNHO_NOVO[k]);
    return { destaque: v('destaque'), eu: v('eu'), par: v('par') };
  });
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const ocupado = useRef(false);

  const mudarCor = (k: CampoCor, v: string) => {
    setR((a) => ({ ...a, [k]: v }));
    if (hexValido(v)) setValidas((a) => ({ ...a, [k]: v }));
    setErro(null);
  };
  const previa = useMemo(() => gerarTema({ id: 'previa', nome: r.nome || t('tema_nome_exemplo'), base: r.base, ...validas }), [r.nome, r.base, validas]);
  const escurecido = destaqueEscurecido(previa.claro) || destaqueEscurecido(previa.escuro);
  const pronto = temaDoRascunho(r, 'x') !== null;

  const guardar = async () => {
    if (ocupado.current || !pronto) return;
    ocupado.current = true;
    setAGravar(true);
    setErro(null);
    try {
      await p.aoGuardar({ ...r, nome: r.nome.trim() });
    } catch (e) {
      setErro(p.erroDe(e));
    } finally {
      ocupado.current = false;
      setAGravar(false);
    }
  };

  const cor = (k: CampoCor) => (
    <View style={{ gap: esp.m }}>
      <Text style={{ ...tipo.corpoP, color: c.texto }}>{t(ROTULO[k])}</Text>
      <PaletaCores rotulo={t(ROTULO[k])} cores={CORES} colunas={6} valor={r[k]} aoEscolher={(v) => mudarCor(k, v)} testID={`paleta-${k}`} />
      <Campo
        rotulo={t(ROTULO_CODIGO[k])}
        semRotulo
        placeholder="#E8634F"
        valor={r[k]}
        aoMudar={(s) => mudarCor(k, mascaraHex(s))}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        erro={hexValido(r[k]) ? null : t('erro_hex')}
        ajuda={k === 'destaque' && escurecido ? t('tema_escurecido') : null}
        testID={`hex-${k}`}
      />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('tema_fechar')} aoVoltar={p.aoFechar} icone="fechar" titulo={t('ap_titulo')} />
        <Titulo titulo={p.editar ? t('tema_editar') : t('tema_novo')} />

        <View style={{ gap: esp.s }}>
          <Text accessibilityRole="header" style={{ ...tipo.corpoP, color: c.texto }}>
            {t('tema_previsualizacao')}
          </Text>
          <View style={{ flexDirection: 'row', gap: esp.m }}>
            {(['claro', 'escuro'] as const).map((m) => (
              <View key={m} style={{ flex: 1, gap: esp.xs }}>
                <MiniTema tema={previa} modo={m} textos={TEXTOS_MINI} testID={`previa-${m}`} />
                <Text style={{ ...tipo.meta, color: c.suave, textAlign: 'center' }}>{m === 'claro' ? t('tema_claro') : t('tema_escuro')}</Text>
              </View>
            ))}
          </View>
        </View>

        <Campo
          rotulo={t('tema_nome')}
          placeholder={t('tema_nome_exemplo')}
          valor={r.nome}
          aoMudar={(s) => setR((a) => ({ ...a, nome: s }))}
          maxLength={NOME_TEMA_MAX}
          autoCapitalize="sentences"
          ajuda={t('tema_contador', { n: r.nome.trim().length, max: NOME_TEMA_MAX })}
          testID="nome-tema"
        />
        <Opcoes<Base> rotulo={t('tema_base')} opcoes={BASES} valor={r.base} aoEscolher={(b) => setR((a) => ({ ...a, base: b }))} testID="base" />
        {cor('destaque')}
        {cor('eu')}
        {cor('par')}

        <View style={{ gap: esp.m, paddingTop: esp.s }}>
          <ErroGeral texto={erro} />
          <Botao titulo={t('tema_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} desativado={!pronto} testID="guardar" />
        </View>
      </Ecra>
    </View>
  );
}
