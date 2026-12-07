// Ecrãs com dados de exemplo, sem backend (só em desenvolvimento ou num export com EXPO_PUBLIC_CATALOGO=1).
// /dev/ecra?nome=entrar|perfil|espaco&estado=…&tema=…&modo=… — usado por `npm run visual`.
// Estados: entrar inicial|codigo|codigo-erro|reenviado|erro|erro-google · perfil inicial|preenchido|erro · espaco escolher|criado|codigo-erro · inicio erro.
// Os dados daqui são fictícios e só servem para ver os ecrãs.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ErroApp, traduzirErro, type Tratamento } from '../../src/api';
import { Entrar, type FaseEntrar } from '../../src/ecras/Entrar';
import { ErroConta } from '../../src/ecras/ErroConta';
import { PrimeiraVezEspaco, type FaseEspaco } from '../../src/ecras/PrimeiraVezEspaco';
import { PrimeiraVezPerfil } from '../../src/ecras/PrimeiraVezPerfil';
import { normalizarCodigoEmail, normalizarCodigoEspaco } from '../../src/estado/validar';
import { DEV_ATIVO } from '../../src/lib/dev';
import { t } from '../../src/textos';
import { TemaForcado } from '../../src/tema';

const nada = () => {};

function EntrarExemplo({ estado }: { estado: string }) {
  const fase: FaseEntrar = ['codigo', 'codigo-erro', 'reenviado'].includes(estado) ? 'codigo' : 'email';
  const [email, setEmail] = useState(estado === 'inicial' ? '' : estado === 'erro' ? 'marina@exemplo' : 'marina@exemplo.pt');
  const [codigo, setCodigo] = useState(estado === 'codigo-erro' ? '482913' : '');
  return (
    <Entrar
      fase={fase}
      email={email}
      aoMudarEmail={setEmail}
      codigo={codigo}
      aoMudarCodigo={(s) => setCodigo(normalizarCodigoEmail(s))}
      erroCampo={estado === 'erro' ? t('erro_email_invalido') : estado === 'codigo-erro' ? t('erro_codigo_errado') : null}
      avisoCodigo={estado === 'reenviado' ? t('entrar_reenviado') : null}
      erroGeral={estado === 'erro-google' ? traduzirErro(new ErroApp('oauth_falhou')) : null}
      mostrarApple={false}
      aoApple={nada}
      aoGoogle={nada}
      aoEnviarCodigo={nada}
      aoEntrar={nada}
      aoReenviar={nada}
      aoOutroEmail={nada}
    />
  );
}

function PerfilExemplo({ estado }: { estado: string }) {
  const [nome, setNome] = useState(estado === 'preenchido' ? 'Marina' : '');
  const [trat, setTrat] = useState<Tratamento | null>(estado === 'preenchido' ? 'ela' : null);
  const erro = estado === 'erro';
  return (
    <PrimeiraVezPerfil
      nome={nome}
      aoMudarNome={setNome}
      tratamento={trat}
      aoEscolherTratamento={setTrat}
      erroNome={erro ? t('erro_nome_vazio') : null}
      erroTratamento={erro ? t('erro_tratamento_vazio') : null}
      aoContinuar={nada}
    />
  );
}

function EspacoExemplo({ estado }: { estado: string }) {
  const fase: FaseEspaco = estado === 'criado' ? 'criado' : estado === 'codigo-erro' ? 'codigo' : 'escolher';
  const [codigo, setCodigo] = useState(estado === 'codigo-erro' ? 'ABC234' : '');
  return (
    <PrimeiraVezEspaco
      fase={fase}
      codigoCriado="K7MQ2P"
      codigo={codigo}
      aoMudarCodigo={(s) => setCodigo(normalizarCodigoEspaco(s))}
      erro={estado === 'codigo-erro' ? traduzirErro(new ErroApp('espaco_cheio')) : null}
      aoCriar={nada}
      aoTenhoCodigo={nada}
      aoEntrar={nada}
      aoVoltar={nada}
      aoEnviar={nada}
      aoContinuar={nada}
    />
  );
}

export default function EcraExemplo() {
  const p = useLocalSearchParams<{ nome?: string; estado?: string; tema?: string; modo?: string }>();
  if (!DEV_ATIVO) return <Redirect href="/" />;
  const modo = p.modo === 'escuro' || p.modo === 'claro' ? p.modo : undefined;
  const estado = p.estado ?? '';
  const ecra =
    p.nome === 'inicio' ? (
      <ErroConta erro={traduzirErro(new ErroApp('rede'))} aoTentar={nada} aoTerminarSessao={nada} />
    ) : p.nome === 'perfil' ? <PerfilExemplo estado={estado} /> : p.nome === 'espaco' ? <EspacoExemplo estado={estado} /> : <EntrarExemplo estado={estado} />;
  return (
    <TemaForcado temaId={p.tema} modo={modo}>
      {ecra}
    </TemaForcado>
  );
}
