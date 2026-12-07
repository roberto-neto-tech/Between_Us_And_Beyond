# App nativa v1 — desenho

Data: 07/12/2026 · Ideia: Marina · Decisões: Roberto · Estado: proposta para aprovação (revista)

## Autoria

- **A ideia da app é da Marina.** Também é dela o Excel `Caminho_Santiago_Plan_2026.xlsx`, que foi
  a principal base de trabalho para construir a app: as particularidades diárias, o plano do
  Caminho e a estrutura que deu origem às secções.
- **A app no claude.ai (`src/app.html`) foi construída pelo Roberto**, a partir dessa ideia e desse
  trabalho.
- Proposta para a app pública: um crédito visível em Nós → Sobre ("Uma ideia da Marina, feita
  pelo Roberto") e na descrição das lojas, se os dois quiserem.

## 1. Intenção e porquê

A "Nosso Caminho" nasceu como app privada do Roberto e da Marina (`src/app.html`, publicada no
claude.ai). O Roberto quer publicá-la nas lojas (App Store e Google Play) para **qualquer casal**:
um espaço privado a dois para guardar memórias e criar rituais do casal.

Os concorrentes (Between, Paired, Lovewick, Couply) fazem chat, perguntas e calendário. O que a
nossa tem de único é o **Diário a dois**: todos os dias cada um escreve uma coisa que amou no outro
("particularidades"). Na v1 isto é o centro da app.

Primeira língua: português de Portugal. Inglês depois (o código já preparado para traduções).

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos da v1**
- Publicada e aprovada na App Store e no Google Play.
- Um casal desconhecido consegue: criar conta → convidar o par → escrever no diário → guardar
  momentos com fotos, sem ajuda.
- O Diário às cegas cria um hábito diário (o par fica curioso para ver o que o outro escreveu).
- O Roberto e a Marina mudam-se para a app nova com todos os dados atuais e deixam a antiga.

**Não-objetivos da v1** (ficam para depois; a especificação completa em
`docs/especificacao-app-nativa.md` continua a ser o rumo)
- Cartas (quadro), Notas/post-its, Caminhos/viagens, Mochila, Objetivos, Perguntas, Músicas,
  Álbuns, cápsulas do tempo, contagens.
- Pagamentos. A subscrição opcional vem na v2; a v1 é grátis.
- Inglês (a v1 só tem PT-PT, mas todo o texto passa por um ficheiro de traduções).
- Versão web publicada (o Expo permite, mas não é alvo da v1).

**Anti-objetivos** (falhar nisto é falhar, mesmo que funcione)
- O texto do par às cegas ser visível antes de tempo por qualquer via (rede, cache, notificação,
  pré-visualização). Se isto falhar, perde-se a confiança e o motivo da app.
- O diário transformar-se numa obrigação: sem "perdeste a sequência", sem culpa, sem
  notificações insistentes.
- Uma pessoa conseguir apagar as memórias da outra.
- Partir a app atual enquanto o Roberto e a Marina a usam.

## 3. Restrições

- **Lojas:** Apple exige "Iniciar sessão com a Apple" se houver Google; apagar conta dentro da
  app; política de privacidade com URL; etiquetas de privacidade. Contas de programador: Apple
  99 €/ano, Google 25 € uma vez (o Roberto trata). Google exige teste fechado com 12+ testadores
  durante 14 dias para contas pessoais novas antes de produção.
- **RGPD:** dados pessoais e íntimos de cidadãos da UE. Alojamento Supabase na região UE
  (Frankfurt). Exportação e apagamento dos dados de cada pessoa.
- **Classificação etária:** sem decks "Spicy" na v1 → 12+ (Apple) / Teen (Google) por ser
  conteúdo gerado pelos utilizadores entre duas pessoas. Rever quando houver perguntas picantes.
- **Custos:** começar nos planos grátis (Supabase Free, EAS Free, Expo Push grátis). Passar ao
  Supabase Pro (~25 $/mês) antes do lançamento público, por causa das cópias de segurança diárias
  e de não pausar o projeto.
- **App atual intacta:** `src/app.html` e o fluxo `/publicar` continuam a funcionar até à
  migração.

## 4. Abordagens consideradas

1. **Expo + Supabase (escolhida pelo Roberto).** React Native/Expo com Expo Router, um código para
   iOS e Android; Supabase para contas, Postgres com RLS, Storage e funções. O segredo do diário é
   garantido pelo servidor. Contra: interface escrita de raiz.
2. **Expo + Firebase.** Modelo de documentos como o atual e push incluído, mas as regras não
   escondem um campo de um documento — o diário às cegas teria de ser montado no telemóvel.
   Contraria a especificação. Rejeitada.
3. **Casca nativa (Capacitor) à volta da página atual.** Mais rápido de mostrar, mas risco alto
   de rejeição pela Apple (regra 4.2) e a página depende do claude.ai na mesma. Rejeitada.

## 5. O que foi decidido

### 5.1 Contas e par
- Entrar com **email (código/ligação mágica), Apple e Google** (Supabase Auth).
- Primeiro ecrã depois de entrar: nome a mostrar, "Como preferes ser tratado/a?" (Ele / Ela /
  Neutro — decidido pelo Roberto; com Neutro usa-se frase sem género) + "Criar o nosso espaço" (gera código de convite
  de 6 caracteres, partilhável pelo menu de partilha do telemóvel) ou "Tenho um código".
- Um espaço = exatamente duas pessoas. Enquanto o par não entra, a app funciona só para um (pode
  escrever no diário; os textos ficam à espera).
- Data de início da relação (opcional) no espaço — usada no cabeçalho ("há 390 dias juntos").

### 5.2 Diário a dois (o diferencial)
- Um dia = um registo com dois textos, um de cada pessoa, a responder a
  "O que amaste hoje no/na <nome>?". O "dia" é a data local de quem escreve.
- **Às cegas:** o texto do par fica desfocado/escondido até eu escrever o meu para esse dia. Quando
  os dois escreveram, ficam ambos visíveis aos dois.
- **Garantia no servidor:** a base de dados nunca devolve o texto do par para um dia em que eu
  ainda não escrevi (vista/função com RLS; a tabela de base não é lida diretamente pelo cliente).
  O cliente só sabe "o par já escreveu" (sim/não).
- Notificação ao par quando escrevo ("A Marina já escreveu a dela 💛" / ou "Já podes ver o que a
  Marina escreveu" se eu já tinha escrito). A notificação **nunca** inclui o texto.
- Lembrete diário opcional, à hora que cada um escolhe (por defeito 21h), só se ainda não escreveu
  nesse dia.
- Pode-se escrever **até 7 dias para trás** (decidido pelo Roberto), contado na data local de quem
  escreve; o servidor recusa datas mais antigas ou futuras. Dias mais antigos com só uma metade
  mostram a outra como "não escrito" e o texto existente continua escondido do par.
- Pode-se editar o próprio texto depois de revelado, mas não esvaziá-lo nem apagá-lo: uma vez
  revelado, fica revelado. *(call meu: a revelação nunca volta atrás)*
- Os textos usam o género de cada pessoa ("no Roberto"/"na Marina", "a dele"/"a dela"); com
  Neutro, frases sem género.
- Contador simples "dias escritos juntos" (dias em que os dois escreveram). Sem sequências.
- Pesquisa no texto dos dias revelados. Lista por mês, mais recente primeiro.
- Letra manuscrita (Caveat) nos textos, como hoje.

### 5.3 Momentos
- Como na app atual, simplificado: título, data, categoria (texto livre com sugestões), local,
  texto, até 10 fotos, autor.
- **Cada momento é do seu autor:** só o autor edita, acrescenta fotos ou apaga; o par vê.
  *(call meu: ownership simples, cumpre "ninguém apaga as memórias do outro" e torna claro o que
  sai na separação)*
- Fotos comprimidas no telemóvel (largura máx. 1600 px, JPEG 0,8) e guardadas no bucket privado
  do espaço.
- Visível aos dois logo (sem cegueira).

### 5.4 Navegação da v1
Barra de baixo com 3 separadores: **Diário** (abre aqui) · **Momentos** · **Nós** (cabeçalho do
casal, dias juntos, convite do par, definições e conta).

### 5.5 Separação e apagar conta (opção A)
- "Sair do espaço" e "Apagar a minha conta" em Definições, com confirmação na própria página.
- Antes de sair: "Descarregar uma cópia" do que **eu** escrevi (diário + momentos + fotos minhas)
  em ZIP (JSON + imagens) partilhado pelo menu do telemóvel.
- Ao sair: os meus textos e momentos e as minhas fotos são apagados do espaço. O par fica com os
  dele; nos dias do diário a minha metade aparece como "apagado". O par pode convidar outra pessoa
  apenas criando um espaço novo (o antigo fica só dele, em modo leitura das suas coisas).
- Apagar conta = sair do espaço + apagar o utilizador do Auth.
- **Uma pessoa pertence a um espaço ativo de cada vez.** *(call meu)* Quem fica, quando o par sai,
  mantém o espaço sozinho com as suas coisas (só leitura do diário antigo, pode continuar a
  acrescentar momentos). Se criar ou entrar num espaço novo, o antigo passa a "arquivado" e fica
  acessível em Nós → "Espaço anterior" só para leitura. O modelo de dados guarda a ligação
  pessoa↔espaço numa tabela própria (não colunas `partner_a/b`) para isto ser possível.

### 5.6 Monetização
- v1 grátis. Diário e Momentos ficam sempre grátis.
- Preço de referência para a v2 (a decidir nessa altura): uma subscrição cobre o casal,
  2,99 €/mês ou 19,99 €/ano com 7 dias grátis. O plano pago dá mais espaço para fotos e as secções
  novas (álbuns, cápsulas, caminhos). Aderir ao Apple Small Business Program (comissão de 15%). Deixar um sítio único no código para saber se o
  espaço tem plano pago (`couple_spaces.plano`, por defeito `gratis`), sem nenhuma lógica de
  pagamento ainda.

### 5.7 Migração do Roberto e da Marina
- Script que lê `backup/` (91 dias de diário, momentos, imagens) e importa para o espaço deles,
  com os dias do diário já revelados — incluindo os 4 dias com só uma metade, que os dois já viam
  na app antiga *(call meu)*. Corre depois de os dois terem conta.
- O script é **idempotente** (usa a data do dia e o id do momento como chave): pode correr várias
  vezes, e a última corrida faz-se depois de um dia sem escrever na app antiga. *(call meu)*
- Campos dos momentos que a v1 não mostra (`pais`, `companhia`, `mapa`) vão para um campo `extra`
  (JSON) escondido, para não se perderem. *(call meu)*
- Antes, nova exportação dos dados atuais (ver `docs/migracao.md`) para apanhar o que mudou
  desde 21/11/2026. Só depois de os dois confirmarem tudo na app nova se deixa a antiga.
- As outras coleções (cartas, caminhos, álbuns/fotos da moldura, etc.) ficam guardadas em
  `backup/` para quando essas secções existirem. A app antiga não se apaga: continua acessível
  em modo leitura no claude.ai.

### 5.8 Organização do repositório
- O código novo fica em `mobile/` (projeto Expo próprio, com `package.json` próprio) e o
  Supabase em `supabase/` (migrações SQL, funções, testes de RLS). **A app atual não se move**
  (`src/app.html`, `test/`, `/publicar` ficam como estão) — isto substitui a nota da especificação
  que sugeria mover para `legacy/`, para não arriscar a app em uso.
- Estrutura dentro de `mobile/` segue a secção 6 da especificação (`app/`, `components/`, `lib/`,
  `hooks/`, `types/`).

## 6. Deixado a quem constrói

- Esquema exato das tabelas, nomes de colunas, políticas RLS e a forma da vista/função do diário
  (desde que cumpra 5.2 e os anti-objetivos). Incluir testes automáticos de RLS que provem que o
  par não lê o texto antes de tempo.
- Bibliotecas (NativeWind ou outra forma de estilo, gestão de estado, i18n), desde que comuns e
  mantidas.
- Visual: partir da app atual (azul = um, rosa = outro, âmbar de destaque, Caveat nos textos
  pessoais), adaptado a cores neutras por pessoa já que os nomes deixam de ser fixos. Modo claro e
  escuro.
- Ícone, screenshots e textos das lojas, política de privacidade (página simples alojada).

### Meta do plano (decidido pelo Roberto)
O plano termina com a app **aprovada nas duas lojas**. Inclui: ícone, screenshots, textos,
política de privacidade, etiquetas de privacidade, e o teste fechado do Google Play (12+ testadores
durante 14 dias). O Roberto cria as contas de programador e arranja os testadores; o plano deixa
tudo pronto para os convidar (TestFlight + teste fechado) e põe o build Android nas mãos dos
testadores o mais cedo possível, por causa dos 14 dias.
- Nome nas lojas: "Nosso Caminho" como provisório; confirmar disponibilidade nas lojas.
- Ordem de construção e testes.

## 7. Calls feitos por mim (a confirmar pelo Roberto)

- 3 separadores na v1 (Diário, Momentos, Nós).
- Lembrete por defeito às 21h; notificações nunca mostram texto.
- Pasta `mobile/` em vez de mover a app atual para `legacy/`.
- Supabase na região UE e passagem ao plano Pro antes do lançamento.
- Classificação 12+/Teen na v1.
- Revelação do diário nunca volta atrás (não se apaga a própria metade depois de revelada).
- Momentos só editáveis pelo autor.
- Uma pessoa num espaço ativo de cada vez; espaço anterior em leitura.
- Migração idempotente; dias incompletos importados como revelados; campos extra guardados.
