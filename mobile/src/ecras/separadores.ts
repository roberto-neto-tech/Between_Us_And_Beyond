// Os três separadores, por esta ordem: Diário primeiro. Ícones das maquetas (Nós é o coração).
import { t } from '../textos';
import type { ItemTab } from '../ui';

export function separadores(): ItemTab[] {
  return [
    { chave: 'diario', icone: 'diario', rotulo: t('tab_diario') },
    { chave: 'momentos', icone: 'momentos', rotulo: t('tab_momentos') },
    { chave: 'nos', icone: 'coracao', rotulo: t('tab_nos') },
  ];
}
