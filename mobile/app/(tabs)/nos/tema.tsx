// Editor de um tema personalizado (novo, ou ?id= para editar): guarda neste telemóvel e passa a usá-lo.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { traduzirErro } from '../../../src/api';
import { EditorTema } from '../../../src/ecras/EditorTema';
import { RASCUNHO_NOVO, rascunhoDe, temaDoRascunho } from '../../../src/temas/paleta';
import { t } from '../../../src/textos';
import { useTema } from '../../../src/tema';

class ErroLimite extends Error {}

export default function EditorTemaRota() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { personalizados, guardarPersonalizado, definirTema } = useTema();
  const existente = id ? personalizados.find((x) => x.id === id) : undefined;
  // Um id novo por ecrã aberto (fica igual entre renders).
  const [novoId] = useState(() => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/nos/aparencia'));

  return (
    <EditorTema
      key={existente?.id ?? 'novo'}
      editar={!!existente}
      inicial={existente ? rascunhoDe(existente) : RASCUNHO_NOVO}
      aoGuardar={async (r) => {
        const tema = temaDoRascunho(r, existente?.id ?? novoId);
        if (!tema) return;
        if (!(await guardarPersonalizado(tema))) throw new ErroLimite();
        await definirTema(tema.id);
        fechar();
      }}
      erroDe={(e) => (e instanceof ErroLimite ? t('ap_limite') : traduzirErro(e))}
      aoFechar={fechar}
    />
  );
}
