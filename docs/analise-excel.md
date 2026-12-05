# Análise do Excel "Caminho_Santiago_Plan_2026" (05/12/2026)

O Excel é o protótipo original da app. Este documento resume o que ele mostra sobre a dinâmica
do casal e o que isso muda na app nativa. **Não contém dados pessoais** (respostas, textos,
reservas): esses ficam só no Excel e em `backup/`.

## O que está no ficheiro

| Separador | O que é | Na app atual | Na v1 nativa |
|---|---|---|---|
| Paricularidades | Uma linha por dia, coluna de cada um | Diário | Sim |
| Question.PROUST | 40 perguntas, respostas dos dois lado a lado | Perguntas | Pergunta do dia |
| Question.ROMÂNTICO | 40 perguntas em 7 temas, ainda sem respostas | — | Banco de perguntas |
| GERAL, Dia 1…8, Regresso | Etapas, estadias, horários, paragens por km, frase do dia | Caminho / dias | Viagens |
| Gestão da mochila | Lista com preço e "na mochila sim/não" | Mochila | Viagens |
| Custos | Totais por categoria (comida e outros vazios) | Custos | Viagens |
| Rotas_possíveis | Duas alternativas de 12 etapas comparadas | — | Viagens (planos) |
| Preparação física_mental | Plano de treino e preparação | — | Mais tarde |
| RESTAURANTES | Sítio, mapa, foto, data, cidade, companhia, motivo | — | Momentos |
| Notas | Apps úteis para o Caminho, imagens | Notas | — |
| Cartas, NOTAS & OBS., OBJETIVOS_2027 | Vazios | Cartas, Notas, Objetivos | — |

## O que aprendemos

1. **O diário é o coração da app.** De 14/08 a 03/11 há 77 dias escritos por cada um e 76 com os
   dois. Um hábito diário destes, durante quase três meses, é o que as outras apps tentam criar e
   não conseguem. Os textos seguem quase sempre o padrão "Gosto/Adoro/Amei quando…".
2. **Cada um responde ao seu ritmo.** No Proust, a Marina respondeu a 18/09 e o Roberto noutra
   data. Ver logo as respostas do outro influencia a resposta. A mecânica de respostas às cegas
   (revelar só quando os dois responderem) resolve isto.
3. **O Proust tem 40 perguntas** (versão alargada), não 35. Dá 40 dias de pergunta do dia.
4. **O banco próprio de perguntas já começou.** O questionário romântico tem 40 perguntas boas,
   em 7 temas: mundo interior, ligação, conflitos, confiança, intimidade, futuro, as mais
   importantes. Pode ser a continuação do Proust na pergunta do dia.
5. **As viagens têm uma camada emocional única.** Cada dia do Caminho tem uma palavra (Começar,
   Confiar, Superar, Descobrir, Apreciar, Resistir, Libertar, Sentir, Chegar) e uma frase. Nenhuma
   app de viagens faz isto. É o que liga "viagens" a "casal".
6. **O planeamento é por km.** Cada etapa tem paragens ao longo do caminho: água, café, almoço,
   carimbo, visita (com ⭐ e tempo sugerido). É exatamente o que um peregrino ou caminhante
   precisa e não está nas apps de casal.
7. **Os restaurantes são memórias, não críticas.** A coluna "motivo" e a "companhia" contam a
   história do casal ("ainda uma amiga neste dia"). Encaixam em Momentos com local no mapa.
8. **Os separadores vazios** (Cartas, Notas, Objetivos 2027) mostram onde o Excel deixou de servir:
   texto livre, fotos e surpresas. Foi por isso que nasceu a app.

## Sugestões para a app nativa

### Na v1
- **Diário:** convite fixo "Hoje gostei de ti quando…". As duas entradas do dia revelam-se quando
  os dois escreverem (ou à meia-noite). Contador de dias seguidos do casal, sem castigo por falhar.
  Não mostrar dias futuros vazios (no Excel já há linhas até abril de 2027).
- **Pergunta do dia:** 40 de Proust → depois o questionário romântico → depois o banco próprio.
  Permitir rever e comparar respostas antigas. O tema "Intimidade e sexualidade" fica desligado
  por defeito e liga-se nas definições (ajuda também na classificação etária das lojas).
- **Viagens:** Viagem → Etapas (de → para, km, estadia, reserva, cancelamento, pequeno-almoço,
  custo) → Paragens (km, tipo, ⭐, tempo, notas). Cada dia com **palavra e frase do dia**.
  Custos somados automaticamente a partir das estadias e da mochila.
- **Carimbos:** registar os carimbos da credencial (foto + local) como colecionáveis da viagem.
- **Momentos:** tipo "Lugar/Restaurante" com mapa, data, companhia e motivo.
- **Apelidos:** cada um escolhe como o outro aparece ("Roberto meu amor").

### Cuidados
- **Códigos de reserva e PINs** estão em texto simples no Excel. Na app, o campo "reserva" deve
  ficar escondido até tocar, e nunca aparecer em capturas para as lojas.
- **O Excel já não tem palavra-passe** (antes tinha). Convém voltar a pô-la.
- **Ritual de fim de ano:** OBJETIVOS_2027 está vazio e estamos em dezembro. "Objetivos do ano"
  pode ser um ritual anual (versão seguinte), mas para já dá para usar a app atual.

### Mais tarde
- Plano de treino / preparação para a viagem.
- Comparar rotas alternativas.
- Gerar o itinerário com ajuda de IA (o plano do Caminho parece ter sido feito assim).
