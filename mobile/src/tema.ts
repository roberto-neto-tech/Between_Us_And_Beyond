// Fachada: os ecrãs importam daqui.
export { useTema, TemaProvider, TemaForcado } from './temas/TemaProvider';
export { TEMAS, TEMA_PADRAO } from './temas/predefinidos';
export { gerarTema } from './temas/gerar';
export { razao, ajustarParaContraste } from './temas/contraste';
export type { Cores, TemaDef, TemaPers, Base } from './temas/tipos';
export { design, esp, raio, alt, icone, tipo, fontes } from './design';
