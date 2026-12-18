# Between Us and Beyond — app para as lojas (v1 e v1.1)

Data: 07/12/2026 · Marina e Roberto · Estado: **validado pela Marina e pelo Roberto**

### Alterações depois da validação (07/12/2026)
- **Nome do projeto e da app:** *Between Us and Beyond* / *Entre Nós e Mais Além*; nome do espaço
  escolhido de uma lista ou personalizado (5.11).
- **Visual:** 3 direções desenhadas a partir do que as apps mais descarregadas têm em comum (fundo
  neutro, uma cor de destaque, títulos grandes, cartões suaves, grelha de 8) — ver anexo.
- **Temas (5.12):** as 3 direções ficam como temas prontos (Linho & Coral por defeito, Lilás ao
  Anoitecer, Sálvia & Pêssego), claro/escuro/automático, e temas personalizados criados por cada um.
- **Letra:** Plus Jakarta Sans em toda a app; Caveat (manuscrita) nos textos do diário.
- **Botões no Linho & Coral:** coral das maquetas com letra escura (opção 2), para se ler bem e não
  se confundir com o vermelho de "Apagar".
- **Regras de pormenor:** ícones sempre desenhados e centrados pela caixa (nunca letras como "+"),
  ação principal no cabeçalho (nunca um botão por cima do conteúdo), nada cortado, alvos de toque
  ≥ 44 pt, contraste mínimo 4,5. Cada ecrã só é aceite depois de passar a verificação automática
  (`npm run visual`: 3 temas × claro/escuro × 2 tamanhos de iPhone) e uma revisão de design.

## Autoria

- **A ideia da app é da Marina e do Roberto**, e estão a fazê-la juntos.
- **O ponto de partida foi o Excel da Marina** (`Caminho_Santiago_Plan_2026.xlsx`), que trouxe as
  ideias e as funcionalidades que querem para a app: as particularidades diárias, o plano do
  Caminho e a estrutura que deu origem às secções.
- Proposta para a app pública: um crédito visível em Nós → Sobre ("Feita pela Marina e pelo
  Roberto") e na descrição das lojas, se os dois quiserem.

## Resumo das funcionalidades

| Funcionalidade | O que é | Versão | Preço |
|---|---|---|---|
| Contas | Entrar com email, Apple ou Google | v1 | Grátis |
| Nome e ícone do espaço | Por defeito o nome da app na língua do utilizador; lista de sugestões (ex.: Nosso Caminho) ou "Outro…" com nome e ícone próprios | v1 | Grátis |
| Convite do par | Um cria o espaço do casal, o outro entra com um código de 6 letras | v1 | Grátis |
| Como te tratamos | Ele / Ela / Neutro, para os textos saírem certos | v1 | Grátis |
| **Diário a dois** | Todos os dias, uma coisa que amaste no outro. O texto do par só aparece depois de escreveres o teu | v1 | Grátis, sempre |
| Lembrete e avisos | Lembrete diário (21h por defeito) e aviso quando o par escreve, sem mostrar o texto | v1 | Grátis |
| Momentos | Restaurantes, passeios, datas especiais, com fotos | v1 | Grátis, sempre |
| Nós | Dias juntos, convite, definições, conta | v1 | Grátis |
| Temas | 3 temas prontos (Linho & Coral, Lilás ao Anoitecer, Sálvia & Pêssego), claro/escuro/automático, e temas personalizados criados por cada um | v1 | Grátis |
| Sair / apagar conta | Cada um leva uma cópia do que escreveu; o resto do par fica intacto | v1 | Grátis |
| Os vossos dados | Os dias do diário e os momentos da app atual passam para a nova | v1 | — |
| **Intimidade** 🔒 | Desejos e experiências, desafios picantes, lista de brinquedos. Protegida com Face ID / impressão digital / PIN | v1.1 | Grátis (sugestões extra pagas na v2, proposta) |
| Subscrição | Plano pago opcional por casal (referência: 2,99 €/mês ou 19,99 €/ano) | v2 | — |
| Álbuns | Álbuns de fotos e moldura do início | v2 | Pago (proposta) |
| Cápsulas do tempo | Cartas que só se abrem numa data | v2 | Pago (proposta) |
| Caminhos e viagens | Planos, dias, custos, mochila, registo diário | v2 | Pago (proposta) |
| Perguntas às cegas | Baralhos de perguntas; as respostas revelam-se quando os dois respondem | v2 | Básico grátis, baralhos extra pagos (proposta) |
| Pedidos com carinho | Melhorias no casal, pedidas com carinho e às cegas: cada um faz um pedido por semana e só se revelam quando os dois escreveram | v2 | Grátis (proposta) |
| Objetivos | Lista de sonhos e objetivos do casal | v2 | Grátis (proposta) |
| Contagens | Próxima viagem, aniversários | v2 | Grátis (proposta) |
| Inglês | App traduzida | v2 | — |
| Ícone do ecrã principal | Escolher entre 4–6 ícones desenhados por nós | v2 | Grátis (proposta) |
| Cartas (quadro), Notas e surpresas, Músicas, "Neste dia" | Secções da app atual que voltam mais tarde | mais tarde | a decidir |

## 1. Intenção e porquê

A app nasceu como "Nosso Caminho", app privada do Roberto e da Marina (publicada no claude.ai). O
objetivo agora é publicá-la na App Store e no Google Play para **qualquer casal**: um espaço
privado a dois para guardar memórias e criar rituais do casal.

Os concorrentes (Between, Paired, Lovewick, Couply) fazem chat, perguntas e calendário. O que a
nossa tem de único é o **Diário a dois**: todos os dias cada um escreve uma coisa que amou no outro
("particularidades"). Na v1 isto é o centro da app.

Primeira língua: português de Portugal. Inglês depois (todo o texto fica num ficheiro de
traduções desde o início).

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos da v1**
- Publicada e aprovada na App Store e no Google Play.
- Um casal desconhecido consegue, sem ajuda: criar conta → convidar o par → escrever no diário →
  guardar momentos com fotos.
- O Diário às cegas cria um hábito diário (curiosidade de ver o que o outro escreveu).
- O Roberto e a Marina mudam-se para a app nova com os dados atuais.

**Objetivo da v1.1:** a aba Intimidade, publicada como atualização logo a seguir à aprovação da v1.

**Não-objetivos da v1** (ver o resumo acima para quando chegam)
- Tudo o que está marcado v2 ou "mais tarde"; pagamentos; versão web publicada.

**Anti-objetivos** (falhar nisto é falhar, mesmo que funcione)
- Um texto escondido (diário ou desejo "só se for em comum") ficar visível antes de tempo por
  qualquer via: rede, cache, notificação, pré-visualização.
- O diário transformar-se numa obrigação: sem "perdeste a sequência", sem culpa, sem avisos
  insistentes.
- Uma pessoa conseguir apagar as memórias da outra.
- Alguém ver a aba Intimidade só por pegar no telemóvel desbloqueado.
- Partir a app atual enquanto o Roberto e a Marina a usam.

## 3. Restrições

- **Lojas:** a Apple exige "Iniciar sessão com a Apple" se houver Google, apagar a conta dentro da
  app, política de privacidade e etiquetas de privacidade. Contas de programador: Apple 99 €/ano,
  Google 25 € uma vez (o Roberto trata). A Google exige um teste fechado com 12+ testadores durante
  14 dias para contas pessoais novas antes de publicar.
- **Conteúdo sexual nas lojas:** nenhuma das lojas aceita conteúdo pornográfico. Texto de bom gosto
  (desejos, desafios, listas) é aceite em apps 17+. Por isso a Intimidade não tem fotos.
- **RGPD:** dados pessoais e íntimos. Servidores na UE (Frankfurt). Cada pessoa pode exportar e
  apagar os seus dados.
- **Classificação etária:** v1 → 12+ (Apple) / Teen (Google). v1.1 com Intimidade → 17+ (Apple) /
  Mature 17+ (Google).
- **Custos:** começar nos planos grátis (Supabase, EAS, Expo Push). Passar ao Supabase Pro
  (~25 $/mês) antes do lançamento público (cópias de segurança diárias, projeto nunca pausa).
- **App atual intacta** até à migração.

## 4. Abordagens consideradas

1. **Expo + Supabase (escolhida).** Uma app React Native para iOS e Android; Supabase para contas,
   base de dados com regras de acesso no servidor, fotos e funções. O segredo do diário é garantido
   pelo servidor. Contra: interface escrita de raiz.
2. **Expo + Firebase.** As regras do Firebase não escondem um campo de um documento; o diário às
   cegas teria de ser montado no telemóvel, menos seguro. Rejeitada.
3. **"Casca" nativa à volta da página atual.** Mais rápido, mas a Apple rejeita muitas vezes apps
   que são só uma página web, e a página depende do claude.ai. Rejeitada.

## 5. Como funciona

### 5.1 Contas e par
- Entrar com **email (código ou ligação mágica), Apple e Google**.
- Primeiro ecrã: nome a mostrar, "Como preferes ser tratado/a?" (Ele / Ela / Neutro; com Neutro
  usam-se frases sem género), e depois "Criar o nosso espaço" (gera um código de convite de 6
  caracteres, enviado pelo menu de partilha do telemóvel) ou "Tenho um código".
- Um espaço = exatamente duas pessoas. Enquanto o par não entra, a app funciona só para um.
- Data de início da relação (opcional), para "há 390 dias juntos".

### 5.2 Diário a dois (o diferencial)
- Um dia = dois textos, um de cada pessoa, a responder a "O que amaste hoje no/na <nome>?". O dia é
  a data local de quem escreve.
- **Às cegas:** o texto do par fica desfocado até eu escrever o meu para esse dia. Quando os dois
  escreveram, ficam visíveis aos dois ao mesmo tempo.
- **Garantia no servidor:** a base de dados nunca devolve o texto do par para um dia em que eu
  ainda não escrevi. O telemóvel só sabe "o par já escreveu" (sim/não).
- Aviso ao par quando escrevo ("A Marina já escreveu a dela 💛" ou "Já podes ver o que a Marina
  escreveu"). Os avisos **nunca** incluem o texto.
- Lembrete diário opcional, à hora que cada um escolhe (21h por defeito), só se ainda não escreveu.
- Pode-se escrever **até 7 dias para trás**; o servidor recusa datas mais antigas ou futuras. Dias
  antigos com só uma metade mostram a outra como "não escrito" e o texto existente fica escondido.
- O próprio texto pode ser editado depois de revelado, mas não apagado: revelado fica revelado.
  *(proposta)*
- Contador simples "dias escritos juntos". Sem sequências nem culpa.
- Pesquisa nos dias revelados; lista por mês, mais recente primeiro.
- Letra manuscrita (Caveat), como hoje.

### 5.3 Momentos
- Título, data, categoria (texto livre com sugestões), local, texto, até 10 fotos, autor.
- **Cada momento é de quem o criou:** só o autor edita, acrescenta fotos ou apaga; o par vê.
  *(proposta)*
- Fotos reduzidas no telemóvel antes de enviar (largura máx. 1600 px) e guardadas num espaço
  privado do casal.

### 5.4 Navegação
- v1: barra de baixo com **Diário** (abre aqui) · **Momentos** · **Nós**.
- v1.1: entra **Intimidade** 🔒 como quarto separador, só visível depois de ativada (ver 5.9).

### 5.5 Separação e apagar conta
- "Sair do espaço" e "Apagar a minha conta" nas definições, com confirmação no próprio ecrã.
- Antes de sair: "Descarregar uma cópia" do que **eu** escrevi (diário, momentos, fotos minhas,
  e os meus registos da Intimidade) num ZIP.
- Ao sair: o que é meu é apagado do espaço. O par fica com o que é dele; nos dias do diário a
  minha metade aparece como "apagado".
- Cada pessoa está num espaço ativo de cada vez. Quem fica mantém o espaço sozinho. Se começar um
  espaço novo, o anterior fica guardado só para leitura. *(proposta)*
- Apagar a conta = sair do espaço + apagar a conta.

### 5.6 Preço
- v1 grátis. Diário e Momentos ficam sempre grátis.
- Referência para a v2 (a decidir nessa altura): uma subscrição cobre o casal, 2,99 €/mês ou
  19,99 €/ano com 7 dias grátis. Apple Small Business Program (comissão de 15%). Por referência:
  Between ~14 $/ano, Lovewick ~30 $/ano, Paired ~75–80 $/ano.
- O código guarda desde já se o espaço tem plano pago (por defeito grátis), sem pagamentos ainda.

### 5.7 Migração do Roberto e da Marina
- Um programa lê a cópia de segurança (`backup/`: 91 dias de diário, momentos, imagens) e importa
  para o espaço deles, com os dias do diário já revelados — também os 4 dias com só uma metade, que
  os dois já viam. *(proposta)*
- Pode correr várias vezes sem duplicar; a última corrida faz-se depois de um dia sem escrever na
  app antiga. Antes, nova exportação para apanhar o que mudou desde 21/11/2026.
- Campos dos momentos que a v1 não mostra (país, companhia, mapa) ficam guardados à parte.
- O resto (cartas, caminhos, álbuns, notas…) fica na cópia de segurança até essas secções
  existirem. A app antiga continua acessível no claude.ai para consulta.

### 5.8 Organização do código
- O código novo fica nas pastas `mobile/` (app) e `supabase/` (base de dados, regras, funções,
  testes). A app atual (`src/app.html`) não se move.

### 5.9 Intimidade (v1.1)
Espaço privado para os desejos de intimidade do casal. **Sem fotografias.**

- **Ativação e consentimento** *(proposta)*: a aba vem desligada. Cada um ativa-a nas definições,
  confirmando que tem 18 anos ou mais. O conteúdo só é partilhado quando os dois a ativaram. Se um
  a desligar, fica escondida para os dois (os dados mantêm-se até alguém os apagar).
- **Proteção:**
  - Face ID / impressão digital, com o código do telemóvel como alternativa (sistema do próprio
    iOS/Android).
  - PIN próprio da app opcional, para quem empresta o telemóvel.
  - Volta a bloquear ao sair da aba ou após 1 minuto com a app em segundo plano.
  - Desfocada no ecrã de apps recentes.
  - Avisos desta aba nunca dizem o que é ("Tens uma novidade 💛").
  - Ligada por defeito; cada um gere no seu telemóvel.
- **Desejos e experiências:** cada um regista o que gostava de viver a dois, escolhendo:
  - **Partilhar já** — o par vê logo.
  - **Só se for em comum** *(proposta)* — fica escondido no servidor e só aparece aos dois quando o
    par também o escolheu (da lista de sugestões ou escrito por ele). Ninguém fica exposto num
    desejo que o outro não partilha.
  - Lista "Em comum" e estado "Já vivemos ❤".
- **Desafios picantes:** enviar um desafio ao par (das sugestões ou escrito por mim). Chega como
  surpresa e só se abre dentro da aba. O par pode marcar "Aceito", "Feito ❤" ou "Outra vez".
- **Brinquedos:** lista partilhada com estados "Temos" e "Queremos" e uma nota.
- **Sugestões de partida:** lista inicial de desejos e desafios em PT-PT, de bom gosto, escrita
  para a app. *(proposta: a Marina revê estes textos antes de publicar)*
- **Separação:** como o resto — o que é meu sai comigo e entra na minha cópia.
- **Classificação:** com esta aba a app passa a 17+ / Mature 17+.

### 5.10 Pedidos com carinho (v2) — ideia da Marina
Um espaço para melhorias no casal ("arruma os teus sapatos sempre que os tiras"), feito para ser
leve e divertido sem deixar o outro desconfortável. Nome provisório. Tudo nesta secção é proposta,
a discutir pelos dois.

- **Pedido, não queixa:** o formulário dá a forma — "Gostava que…" + "Porque…". Sugestões leves e
  com humor para começar (sapatos, tampa da pasta de dentes, telemóvel à mesa).
- **Primeiro um carinho:** antes de pedir, escreve-se uma coisa que se aprecia no outro.
- **Às cegas e em troca:** no máximo um pedido por semana por pessoa; os dois pedidos só aparecem
  quando os dois escreveram, para ninguém se sentir o alvo.
- **Resposta sem pressão:** "Combinado ✓", "Vamos falar" (fica para conversa cara a cara) ou
  "Proposta" ("arrumo os sapatos se tu…").
- **Só se conta o que corre bem:** os combinados vão para uma lista "Combinados"; quem pediu toca em
  "Obrigado, reparei ❤" quando nota a mudança, e o outro recebe esse aviso. Sem contar falhas, sem
  pontuação.
- **Limites:** no máximo 3 pedidos em aberto por pessoa; quem recebe pode pôr um pedido de lado sem
  avisar o outro; cada um apaga os seus quando quiser; nota discreta "Para conversas mais
  difíceis, falem cara a cara."
- **Onde fica:** no separador Nós.
- **Separação:** como o resto — o que é meu sai comigo.

### 5.11 Nome da app e do espaço (decidido pelo Roberto)
- **Nome da app nas lojas:** *Between Us and Beyond* (inglês) e *Entre Nós e Mais Além*
  (português). Nome curto por baixo do ícone: *Between Us* / *Entre Nós*. Subtítulo nas lojas para
  distinguir de outras apps "Between Us": *Diário a dois, às cegas*.
- **Nome do espaço do casal:** por defeito o nome da app na língua do utilizador. Em Nós, qualquer
  um dos dois pode escolher outro nome de uma lista de sugestões — PT: Nosso Caminho, Entre Nós,
  Nós Dois, A Nossa História, O Nosso Cantinho, Lado a Lado, Só Nosso; EN: Our Way, Just Us, The
  Two of Us, Our Story, Our Little Corner, Side by Side — ou "Outro…" (até 30 caracteres).
- **Ícone do espaço:** emoji com cor de fundo, ou uma foto. Aparece no topo da app e em Nós, igual
  para os dois.
- **Limite dos telemóveis:** o nome por baixo do ícone no ecrã principal não pode ser mudado pelo
  utilizador, e o ícone do ecrã principal só pode ser trocado por ícones incluídos na app (v2).
- Identificador técnico da app: `com.betweenusandbeyond.app`.

### 5.12 Temas (pedido pelo Roberto)
- **Temas prontos:** os 3 propostos em `docs/visual/` — *Linho & Coral* (por defeito), *Lilás ao
  Anoitecer*, *Sálvia & Pêssego*. Cada um tem versão clara e escura.
- **Modo:** Automático (segue o telemóvel), Claro ou Escuro.
- **Personalizado:** "Criar o meu tema" — dar um nome, escolher a base (quente, neutra ou fria), a
  cor de destaque, a minha cor e a cor do par (paleta de cores ou código hexadecimal). A app gera
  as versões clara e escura e corrige sozinha o contraste para os textos se lerem sempre bem
  (WCAG AA). Até 5 temas personalizados, que se podem editar e apagar.
- **Por pessoa:** cada um escolhe o seu tema neste telemóvel; não muda nada ao par.
- **O que nunca muda:** medidas, alinhamentos e letras (Plus Jakarta Sans; Caveat nos textos do
  diário) são as mesmas em todos os temas — o tema só muda as cores.
- Onde: Nós → Definições → Aparência, com pré-visualização ao vivo.
- **Botões no Linho & Coral (escolha do Roberto, opção 2):** coral das maquetas (`#E8634F`) com letra
  escura (contraste 5,2), em vez de escurecer o coral. No Lilás a letra fica branca (como nas
  maquetas), com o gradiente ligeiramente mais fundo. Nos temas personalizados: manter a cor e usar
  a letra (branca ou escura) que passa 4,5; só escurecer a cor se nenhuma passar.

## 6. Deixado a quem constrói

- Esquema exato da base de dados e regras de acesso, desde que cumpram 5.2, 5.9 e os
  anti-objetivos, com testes automáticos que provem que o par não lê o que está escondido.
- Bibliotecas e ferramentas, desde que comuns e mantidas.
- Visual: partir da app atual (cores por pessoa, âmbar de destaque, letra manuscrita nos textos
  pessoais), com modo claro e escuro.
- Ícone, screenshots, textos das lojas e política de privacidade.
- Ordem de construção e testes.

## 7. Até onde vai o plano

O plano termina com a app **aprovada nas duas lojas** (v1), seguida da **v1.1 com a Intimidade**.
Inclui ícone, screenshots, textos, política de privacidade, etiquetas de privacidade e o teste
fechado do Google Play. O Roberto cria as contas de programador e arranja os 12+ testadores; o
plano põe a versão Android nas mãos deles o mais cedo possível, por causa dos 14 dias.

## 8. Para a Marina validar

Decisões já tomadas pelo Roberto (a validar pela Marina):
- Nome da app: Between Us and Beyond / Entre Nós e Mais Além; nome e ícone do espaço personalizáveis (v1); ícone do ecrã principal à escolha (v2).
- Diário a dois às cegas como centro da app; até 7 dias para trás.
- Expo + Supabase; v1 grátis com subscrição opcional na v2.
- Na separação, cada um leva o que escreveu.
- Pergunta "Ele / Ela / Neutro" ao entrar.
- Intimidade numa atualização (v1.1) logo a seguir à aprovação, sem fotos e com bloqueio.

Propostas a confirmar:
- 3 separadores na v1 (Diário, Momentos, Nós) + Intimidade na v1.1.
- Lembrete às 21h; avisos nunca mostram o texto.
- Uma metade do diário revelada não volta a esconder-se.
- Momentos só editáveis por quem os criou.
- Intimidade: ativação pelos dois com confirmação de 18+, desejos "só se for em comum", sugestões
  revistas pela Marina.
- Crédito "Feita pela Marina e pelo Roberto" na app e nas lojas.
- Pedidos com carinho (v2): nome e regras da secção 5.10.
- Preço de referência para a v2: 2,99 €/mês ou 19,99 €/ano por casal.
