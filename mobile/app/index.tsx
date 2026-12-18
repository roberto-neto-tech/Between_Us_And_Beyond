import { useState } from 'react';
import { api, traduzirErro } from '../src/api';
import { ErroConta } from '../src/ecras/ErroConta';
import { useEspaco } from '../src/estado/espaco';
import { Ecra } from '../src/ui';

// Início: o _layout redireciona para o passo certo. Só se vê se falhar a carregar a conta.
export default function Inicio() {
  const { erro, recarregar } = useEspaco();
  const [aTentar, setATentar] = useState(false);
  const [aTerminar, setATerminar] = useState(false);
  if (!erro) return <Ecra>{null}</Ecra>;
  return (
    <ErroConta
      erro={traduzirErro(erro)}
      aTentar={aTentar}
      aTerminar={aTerminar}
      aoTentar={async () => {
        setATentar(true);
        await recarregar();
        setATentar(false);
      }}
      aoTerminarSessao={async () => {
        setATerminar(true);
        try {
          // A sessão muda para nenhuma e o _layout leva para entrar.
          await api.terminarSessao();
        } catch {
          // Sem rede, a sessão local termina na mesma no Supabase; se não, fica o ecrã de erro.
        } finally {
          setATerminar(false);
        }
      }}
    />
  );
}
