# Perguntas às cegas, Objetivos e contagens, Cápsulas do tempo — desenho

Data: 18/12/2026. Pedido do Roberto. Completa `2026-12-07-app-nativa-v1-design.md` (a "spec v1"),
que continua a valer para tudo o que aqui não se diz.

## 1. Intenção e porquê

O Roberto vai mostrar a app nova à Marina na **segunda-feira, 21/12/2026**, no iPhone (TestFlight).
Hoje a app tem Diário, Momentos e Nós. O objetivo é a Marina sentir que a app nova já vale a pena
trocar pela antiga: mais rituais a dois, além do diário.

Três funcionalidades, que estavam marcadas v2 na spec v1 e passam a entrar já:

1. **Perguntas às cegas** — baralhos de perguntas; a resposta do par só aparece depois de
   responderes.
2. **Objetivos e contagens** — lista de sonhos do casal para ir riscando; contagens decrescentes.
3. **Cápsulas do tempo** — cartas para o par que só abrem numa data.

**Decisões do Roberto (18/12):**
- A **Intimidade fica de fora** (obrigaria a 17+ e a uma revisão da Apple mais exigente).
- As três funcionalidades **entram na app, também na versão para as lojas** ("o resto montamos
  tudo"). Não ficam escondidas atrás de uma opção.
- Ficam **dentro de Nós**; a barra de baixo continua Diário · Momentos · Nós.
- Prioridade até segunda: Perguntas → Objetivos e contagens → Cápsulas. O que estiver pronto e
  testado até **domingo 20/12 à tarde** entra no build do TestFlight; o que não estiver fica para o
  build seguinte.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- No iPhone, na segunda: os dois respondem a uma pergunta e veem as respostas revelarem-se; criam
  um objetivo e uma contagem; um escreve uma cápsula para o outro e o outro vê o envelope fechado.
- Tudo em português de Portugal, via `t()`, com o mesmo aspeto e componentes do resto da app
  (`mobile/src/ui/`), a passar a verificação visual.

**Não-objetivos (agora)**
- Intimidade; Pedidos com carinho; álbuns; viagens.
- Fotos nas cápsulas ou nas respostas (só texto).
- "Pergunta do dia", sequências, pontuações.
- Tradução inglesa dos textos novos (a app ainda só tem `pt.ts`).
- Migrar dados da app antiga para estas secções (a cópia de segurança guarda tudo para depois:
  perguntas → respostas, objetivos → objetivos, cartas → cápsulas).

**Anti-objetivos (falhar nisto é falhar, mesmo que funcione)** — os da spec v1 valem aqui, em
especial:
- **Uma resposta do par ou uma cápsula fechada chegar ao telemóvel antes de tempo**, por qualquer
  via: resposta da rede, cache, aviso, pré-visualização. O servidor nunca devolve esse texto.
- Uma pessoa conseguir apagar o que o outro criou.
- Avisos insistentes ou culpa ("ainda não respondeste").

## 3. Restrições

- A app atual (`src/app.html`, `test/`, publicação no claude.ai) não pode partir.
- Um só projeto Supabase (`hbolsyoibrzszpcizzkm`), ainda sem utilizadores reais: as migrações novas
  aplicam-se diretamente, mas pela ordem dos nomes e depois de `npm run db:test` passar.
- Mudanças nas funções Edge (textos dos avisos novos) exigem publicar `send-notifications` outra
  vez.
- Padrão da base de dados (ver `supabase/migrations/`): RLS em todas as tabelas, permissões
  explícitas (`grant`) porque a plataforma já não dá permissões por defeito, funções auxiliares no
  esquema `private`, `(select auth.uid())` nas políticas, `service_role` com acesso às tabelas.
- Texto escondido → **sem políticas** na tabela e acesso só por funções `security definer` (como o
  diário). Texto partilhado sem segredo → políticas RLS simples.
- O código é escrito pelo modelo Fable (pedido do Roberto); revisões por outro modelo.
- Limites e mensagens de erro como no resto da app (erros explicam o que fazer, sem pedir
  desculpa).

## 4. Abordagens consideradas

**Onde vivem as secções**
- (a) **Em Nós** (escolhida pelo Roberto): Nós ganha um bloco "Para os dois" com três entradas.
  Mantém a barra simples e a spec v1 ("v1: barra com Diário · Momentos · Nós").
- (b) Um separador novo "Juntos". Mais visível, mas 4 separadores para 3 coisas pequenas.

**Perguntas: onde ficam os textos dos baralhos**
- (a) Na app, numa lista fixa em `mobile/src/textos/`. Simples, mas cada pergunta nova obriga a
  uma versão nova da app.
- (b) **No servidor, com data de publicação** (escolhida pelo Roberto a 18/12): permite uma
  "pergunta de hoje" e perguntas novas publicadas para todos sem build.
- (c) Ir buscar a um site ou webservice de forma automática. Posta de parte: direitos de autor dos
  conjuntos que existem, quase só em inglês, sem controlo do que entra, e dependência de um
  serviço de fora. O questionário de Proust (domínio público) entra, traduzido, como baralho.
- **Administração:** por agora o Roberto publica perguntas no painel do Supabase (Table Editor),
  ou pede ao Claude lotes de perguntas. Um ecrã de administração dentro da app fica para depois.

**Respostas e cápsulas escondidas**
- (a) **Funções `security definer` sem políticas na tabela** (escolhida): a mesma técnica do
  diário, já revista e testada. O texto escondido nunca sai do servidor.
- (b) RLS com políticas por linha. Não esconde uma coluna (a resposta) de uma linha que se pode
  ver (o "já respondeu"), por isso não serve.

## 5. Como funciona

### 5.1 Nós
- Por baixo do cabeçalho do espaço, se houver contagens: um cartão com a **próxima contagem**
  ("Faltam 23 dias · Roma ✈️"); tocar abre a lista de contagens.
- Bloco **"Para os dois"** com três linhas: **Perguntas** (com "N por responder" quando o par já
  respondeu a perguntas que tu ainda não), **Objetivos** ("3 de 12 cumpridos"), **Cápsulas**
  ("1 para abrir" quando há uma pronta).
- Rotas novas em `mobile/app/(tabs)/nos/` (ex.: `perguntas/`, `objetivos/`, `contagens/`,
  `capsulas/`), ecrãs em `mobile/src/ecras/`, como os existentes.

### 5.2 Perguntas às cegas
- **Catálogo no servidor**, igual para todos os casais. Textos em PT-PT, escritos para a app, de bom
  gosto e sem conteúdo sexual. A Marina pode revê-los depois.
  - **Baralhos:** Divertidas · Românticas · Profundas · Futuro · Viagens, com 15 perguntas cada;
    **Proust**, com o questionário de Proust traduzido; **As nossas**, com perguntas criadas por
    qualquer um dos dois, até 200 caracteres, que só o casal vê.
  - **Pergunta de hoje:** um baralho especial com uma pergunta por dia (`publish_on`). Arranca com
    cerca de 60 já agendadas a partir de 21/12/2026. Aparece no topo de Perguntas e com um destaque
    em Nós ("Pergunta de hoje"). **Sem aviso no telemóvel todos os dias.** As de dias passados ficam
    num baralho "Perguntas de outros dias".
  - Uma pergunta com `publish_on` no futuro não aparece antes do dia, contado na data local do
    telemóvel. O servidor pode devolver até ao dia seguinte, porque o texto da pergunta não é
    segredo.
  - **Publicar uma pergunta nova:** no painel do Supabase, inserir uma linha em `questions`
    (baralho, texto, posição, data de publicação opcional). Aparece a todos na data indicada, ou
    logo se não tiver data. Para tirar uma pergunta põe-se `active = false`, sem apagar. As
    respostas que já tenham ficam na lista "Respondidas". O passo a passo fica em
    `docs/perguntas-admin.md`.
- **Lista de baralhos:** cada baralho mostra "respondidas pelos dois / total" e um ponto quando o
  par respondeu a alguma que tu ainda não.
- **Baralho:** lista das perguntas, cada uma com o seu estado:
  - *Por responder*;
  - *Respondeste · à espera de {par}*;
  - *{Par} respondeu · responde para ver* (em destaque);
  - *Reveladas* (mostra o início das duas respostas).
- **Pergunta:**
  - a pergunta em destaque e a minha resposta (até 1000 caracteres, em letra manuscrita como o
    diário);
  - a resposta do par aparece **desfocada, com um texto de enfeite** (o mesmo componente de
    desfoque do diário, nunca o texto verdadeiro) até eu guardar a minha. Depois de guardar,
    aparecem as duas.
- Posso **editar** a minha resposta depois; não há apagar (fica para a separação, como no diário).
- **Avisos**, que nunca levam a resposta nem a pergunta:
  - ao primeiro guardar de uma resposta, se o par ainda não respondeu → "{Par} respondeu a uma
    pergunta · responde para ver";
  - se o par já tinha respondido → "As vossas respostas estão reveladas";
  - editar não avisa.
- **Perguntas nossas:** qualquer um cria; apaga só quem a criou e só enquanto ninguém lhe
  respondeu.
- **Servidor:**
  - `questions`: `id uuid`, `deck` (`fun`, `romantic`, `deep`, `future`, `travel`, `proust`,
    `daily`, `custom`), `body` (até 300), `position`, `publish_on date` (opcional), `active`,
    `space_id` e `author_id` (só nas `custom`), `created_at`.
    - RLS: lê as globais ativas e as `custom` do meu espaço;
    - criar e apagar só `custom` do meu espaço, pelas regras acima;
    - as globais só se mudam no painel.
  - Migração com as perguntas de arranque (ids fixos).
  - `question_answers`: `space_id`, `question_id` (referencia `questions`, `on delete restrict`),
    `author_id`, `body`, `created_at`, `updated_at`. Uma por (espaço, pergunta, autor). Sem
    políticas.
  - Funções:
    - `answer_question(p_question, p_text)` valida que a pergunta é visível para mim, grava e cria
      o aviso;
    - `question_answers_list(p_space default null)` devolve, por pergunta, `my_answer`,
      `partner_answered` e `partner_answer` (este só se eu já respondi), com as datas.

### 5.3 Objetivos e contagens
- **Objetivos:** título (até 120), categoria (Viagem · Marcos · Encontros · Casa · Outros), nota
  opcional (até 1000), data alvo opcional. Lista agrupada **Por cumprir / Cumpridos**, filtro por
  categoria.
  - Qualquer um dos dois cria, edita e marca como cumprido (guarda quem e quando); desmarcar é
    possível.
  - **Apagar só quem criou** (anti-objetivo).
  - Ao marcar como cumprido: folha "Cumprido ❤ · Guardar como momento?" que abre o editor de
    momentos já com o título, a data de hoje e a categoria correspondente (Viagem → Viagem;
    Encontros → Data especial; Casa → Casa; resto → vazio). Recusar não faz nada.
- **Contagens:** título (até 60), data, emoji opcional, "repete todos os anos" (aniversários).
  - Lista ordenada pela próxima data; as passadas (não anuais) ficam numa secção "Já passaram" e
    podem apagar-se.
  - Qualquer um cria e edita; apagar só quem criou.
  - Texto: "Faltam N dias" · "É amanhã" · "É hoje ❤".
  - Se o espaço tiver a data de início da relação, aparece sempre uma contagem automática para o
    próximo aniversário ("Faltam N dias para fazerem X anos"), que não se apaga nem edita aqui.
- **Servidor:** `goals` e `countdowns`, com `space_id`, `author_id`, campos acima, `created_at`,
  `updated_at`. RLS: membros ativos leem, criam e atualizam; apagar só o autor. Sem avisos.

### 5.4 Cápsulas do tempo
- **Escrever:** título (até 60), carta (até 5000, letra manuscrita), data de abertura (de amanhã a
  10 anos). É sempre **para o par**; só se pode escrever com o par já no espaço.
- **Lista:** secções **Para abrir** (prontas e por abrir), **Fechadas** (envelope com título, de
  quem e "Abre a 14 de fevereiro de 2027"), **Abertas**, e **As que escrevi**.
  - O par vê das minhas fechadas só o título, a data e que é minha: **nunca o texto**.
  - Eu vejo sempre as minhas, e posso editar ou apagar uma minha **enquanto não abrir**; depois de
    aberta fica (é uma memória).
- **Abrir:** no dia (data no fuso de quem recebe), a cápsula passa a "Para abrir"; ao tocar há
  uma pequena animação de envelope e o texto aparece. O primeiro abrir guarda `opened_at` e avisa
  quem escreveu: "{Par} abriu a tua cápsula ❤".
- **Aviso no dia:** a tarefa diária (como os lembretes) cria "Tens uma cápsula para abrir 💌" de
  manhã no fuso de quem recebe. Nunca leva o título nem o texto.
- **Servidor:** `time_capsules (id, space_id, author_id, recipient_id, title, body, open_on,
  opened_at, created_at, updated_at)`, sem políticas. Funções `write_capsule`, `update_capsule`,
  `delete_capsule`, `capsules_list(p_space default null)` (devolve `body` só se sou o autor ou se
  `open_on` ≤ hoje no meu fuso) e `open_capsule(p_id)`.

### 5.5 Avisos
- Tipos novos em `notifications.kind`: `partner_answered`, `answers_revealed`, `capsule_ready`,
  `capsule_opened`. Textos em `send-notifications` (português, com o nome do par e o pronome,
  como os existentes); tocar num aviso abre a pergunta ou a lista de cápsulas.
- As regras de privacidade já existentes para avisos (`notifications_before_insert`,
  `strip_name_from_notifications`, limpeza ao sair) passam a cobrir os tipos novos onde se aplicam.

### 5.6 Sair do espaço, apagar conta e a minha cópia
- Mesma regra da spec v1: **o que é meu sai comigo e entra na minha cópia.**
  - `export_my_data` passa a incluir: as minhas respostas (com o texto da pergunta para as
    perguntas nossas), as perguntas nossas que criei, os objetivos e contagens que criei e as
    cápsulas que escrevi.
  - `leave_space_db` apaga do espaço o que é meu nestas tabelas e os avisos pendentes destes
    tipos para o par.
- O ZIP da cópia (`copia.ts`) inclui as secções novas no `dados.json`.
- Como hoje, quando um sai o espaço fecha e o par fica com ele só para ler (Nós → espaço
  anterior). Pormenores *(decisões de construção, para o Roberto ver)*:
  - As minhas respostas apagam-se: nas perguntas que estavam reveladas, o par fica só com a dele
    (igual ao diário, onde as minhas metades desaparecem).
  - Objetivos e contagens são de quem os criou. Se marquei como cumprido um objetivo do par, ele
    fica cumprido, mas sem o meu nome (`done_by` a nulo).
  - As cápsulas que o par me escreveu são dele e ficam com ele. Na minha cópia vão só as que eu
    escrevi, como no diário, onde só levo as minhas metades.

### 5.7 Regras de privacidade e de datas (decisões de construção)
- **Avisos:** os tipos novos seguem as regras do diário. O nome do par sai do aviso se ele sair do
  espaço, e os avisos pendentes apagam-se ao sair. O texto do aviso é sempre fixo: nunca leva a
  pergunta, a resposta, o título nem o texto de uma cápsula.
- **Contadores em Nós:** uma função pequena `nos_summary()` devolve só números (perguntas por
  responder com resposta do par, objetivos cumpridos/total, cápsulas para abrir). Não é preciso
  carregar todas as respostas para mostrar Nós.
- **Nada de texto escondido guardado no telemóvel:** as respostas reveladas e as cápsulas abertas
  ficam só em memória, como no diário. Não há cache persistente destes dados.
- **Datas das cápsulas:** "de amanhã a 10 anos" conta-se no fuso de quem escreve. A cápsula fica
  "para abrir" quando a data chega no fuso de quem recebe. Se alguém viajar, pode abrir algumas
  horas antes ou depois, e aceita-se.
- **Editar uma cápsula:** só enquanto ainda não está "para abrir" para quem recebe. Mudar a data
  apaga um aviso `capsule_ready` que ainda não tenha saído.
- **Espaço:** quem chama as funções está sempre num só espaço ativo (`my_space()`), como no
  diário. O parâmetro `p_space` existe só para ler o espaço anterior arquivado, em modo de leitura.
- **Textos das perguntas:** escreve-os quem constrói. A Marina revê-os depois de os ver na app.
  As correções fazem-se no servidor, sem build.

## 6. Deixado a quem constrói (com a regra de decidir e registar)

- Nomes exatos de rotas, componentes e chaves de `t()`; estrutura dos ecrãs dentro do estilo atual.
- Os textos das perguntas de arranque: 75 dos baralhos, Proust e cerca de 60 de "pergunta de hoje" (PT-PT, curtos, calorosos; a Marina pode rever depois).
- Animação do envelope (simples; respeitar "reduzir movimento").
- Índices, limites exatos de listagem e a hora do aviso `capsule_ready` (sugestão: 9h locais,
  na mesma tarefa dos lembretes).
- Testes: base de dados (`supabase/tests`, incluindo "o texto escondido nunca é devolvido"),
  Jest dos ecrãs e da api, rotas novas em `scripts/rotas-visuais.json` e a verificação visual.
- Atualizar `store/etiquetas-privacidade.md`, `store/privacidade.md` (a tabela "Que dados
  guardamos": respostas, objetivos, contagens, cápsulas) e a descrição em `store/textos-pt.md`.
  Republicar o site do Netlify e o PDF depois.

## 7. Ordem e entrega

Cada funcionalidade entra completa (servidor, api, ecrãs, avisos, cópia/sair/apagar e testes),
para que qualquer corte no domingo deixe a app coerente:

1. Perguntas às cegas.
2. Objetivos e contagens.
3. Cápsulas do tempo.
4. Documentos das lojas (privacidade, etiquetas, descrição).
5. Aplicar migrações e publicar `send-notifications` no Supabase; o Roberto faz o build iOS
   (`eas build -p ios --profile production` + `submit`) no domingo.
