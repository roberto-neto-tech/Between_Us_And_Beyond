# Etiquetas de privacidade (App Store e Google Play)

Respostas para **App Privacy** (App Store Connect) e **Data safety / Segurança dos dados**
(Google Play Console). Correspondem ao que o código faz nesta versão (1.0.0); se o código mudar,
mudam aqui também. A política completa está em `store/privacidade.md`.

## De onde vêm estas respostas

| Dado | Onde está no código |
|---|---|
| Email e identificador da conta | Supabase Auth (`auth.users`): email com código, Apple e Google |
| Nome e imagem de perfil da Google | Supabase Auth guarda o que a Google envia ao entrar; a app não os mostra |
| Nome a mostrar, tratamento, fuso, lembrete | tabela `profiles` |
| Espaço (código, nome, ícone, data de início, membros) | tabelas `spaces` e `members` |
| Textos do diário | tabela `diary_entries` |
| Momentos (título, data, categoria, local escrito, texto) | tabela `moments` |
| Perguntas nossas e respostas | tabelas `questions` (só as `custom`, do espaço) e `question_answers` |
| Objetivos e contagens | tabelas `goals` e `countdowns` |
| Cápsulas do tempo (título, carta, datas) | tabela `time_capsules` |
| Fotos | Storage, bucket privado `photos` (`{espaco}/{autor}/{uuid}.jpg`) |
| Identificador do aparelho para avisos | tabela `devices` (token do Expo + `ios`/`android`), enviado ao serviço de avisos do Expo |
| Registo dos avisos | tabela `notifications` (tipo, dia, nome a mostrar e o identificador da pergunta ou da cápsula; nunca o texto nem o título); apagado 30 dias depois do envio |

As perguntas dos baralhos e a "pergunta de hoje" (`questions` sem `space_id`) são publicadas por
nós e iguais para todos: não são dados de ninguém.

**Perguntas às cegas, objetivos e contagens** são conteúdo do utilizador, como o diário e os
momentos. **As cápsulas do tempo** declaram-se como mensagens (Apple: Emails or Text Messages;
Google: Outras mensagens na app), por serem cartas de um para o outro. Nenhuma permissão nova e
nada é usado para rastreio.

O que **não** existe: SDK de estatísticas, de relatórios de falhas ou de anúncios (ver
`mobile/package.json`); localização (o "local" de um momento é texto escrito à mão); contactos;
câmara; microfone; identificador de publicidade; compras.

## App Store: App Privacy

**Recolhem dados desta app?** Sim.

**Os dados são usados para rastreio (tracking)?** Não, em todos os tipos.

Todos os tipos abaixo: **ligados à identidade do utilizador** (Linked to You), finalidade
**Funcionalidade da app** (App Functionality) e mais nenhuma.

| Categoria da Apple | Tipo | Declarar | O que é |
|---|---|---|---|
| Contact Info | Email Address | Sim | Email da conta |
| Contact Info | Name | Sim | Nome a mostrar (e o nome que a Google envia ao entrar) |
| User Content | Photos or Videos | Sim | Fotos dos momentos e do ícone do espaço |
| User Content | Emails or Text Messages | Sim | Cápsulas do tempo: cartas que um escreve para o outro, guardadas até ao dia de abrir |
| User Content | Other User Content | Sim | Textos do diário e dos momentos, perguntas criadas e respostas, objetivos, contagens, nome do espaço, data de início |
| Identifiers | User ID | Sim | Identificador da conta |
| Identifiers | Device ID | Sim | Identificador do aparelho para avisos (token de notificações) |

Tudo o resto: **não recolhido**. Em particular:

| Categoria da Apple | Resposta | Porquê |
|---|---|---|
| Location (Precise / Coarse) | Não | A app não pede localização |
| Contacts | Não | O convite é um código partilhado pelo menu do telemóvel |
| Health & Fitness, Financial Info, Sensitive Info | Não | A app não pede nada disto |
| Browsing History, Search History | Não | |
| Purchases | Não | Sem compras |
| Usage Data (Product Interaction, Advertising Data) | Não | Sem estatísticas nem anúncios |
| Diagnostics (Crash Data, Performance Data) | Não | Sem SDK de falhas |
| User Content: Audio Data, Gameplay Content, Customer Support | Não | |

Outros campos do App Store Connect:

- **Privacy Policy URL:** o URL público da política.
- **Encriptação (Export Compliance):** só a cifra normal do sistema (HTTPS). Já vai declarado em
  `ios.config.usesNonExemptEncryption: false`.
- **Sign in with Apple:** sim.
- **Apagar a conta:** dentro da app, em Nós → Definições → Apagar a minha conta.

## Google Play: Data safety

**A app recolhe ou partilha algum dos tipos de dados obrigatórios?** Sim.

**Todos os dados recolhidos são cifrados em trânsito?** Sim.

**Como se cria conta?** Nome de utilizador e outro método (email com código) e OAuth (Apple, Google).

**Os utilizadores podem pedir que os dados sejam apagados?** Sim. Dentro da app (Apagar a minha
conta) e pelo URL para apagar a conta (a secção "Apagar a conta" da página da política).

O que responder sobre o que é apagado e o que fica (igual a `store/privacidade.md`):

| Pergunta | Resposta |
|---|---|
| Dados apagados ao apagar a conta | Email e conta, perfil (nome), identificadores dos aparelhos, textos do diário, momentos, fotos, respostas às perguntas, perguntas criadas, objetivos e contagens criados, cápsulas escritas, avisos recebidos, o nome da pessoa nos avisos que outros receberam |
| Dados que ficam | Enquanto o par continuar no espaço: as marcas "Apagado" do diário (sem texto e sem ligação à conta) e o registo do espaço (nome, ícone, data de início, código), que é também do par; as cápsulas que o par escreveu à pessoa (são do par, ficam sem ligação à conta apagada); as perguntas que a pessoa criou e a que o par já respondeu (sem dizer quem as criou). São apagados na noite em que o espaço fica sem ninguém |
| Prazos | Apagado no momento; fotos que falhem e espaços sem ninguém, na limpeza dessa noite (03:17 UTC); registo dos avisos, 30 dias depois de enviados; cópias de segurança do alojamento, até 7 dias (confirmar o plano) |
| Apagar dados sem apagar a conta | Sim: "Sair do espaço" apaga os textos, os momentos, as fotos, as respostas, os objetivos, as contagens e as cápsulas da pessoa nesse espaço e mantém a conta |

**Dados partilhados com terceiros:** nenhum. O Supabase (UE), o Expo, a Apple (APNs) e a Google
(FCM) tratam dados por nossa conta, como prestadores de serviço, o que a Google não conta como
partilha. Os três últimos entregam os avisos e tratam o identificador do aparelho e o texto do
aviso fora da UE.

Dados **recolhidos**. Em todos: tratamento não efémero, recolha **obrigatória** (menos as fotos e
o identificador do aparelho, que são **opcionais**), finalidade **Funcionalidade da app**; no
email e no ID de utilizador, também **Gestão da conta**.

| Categoria da Google | Tipo | Recolhido | Partilhado | Obrigatório | O que é |
|---|---|---|---|---|---|
| Informações pessoais | Endereço de email | Sim | Não | Sim | Email da conta |
| Informações pessoais | Nome | Sim | Não | Sim | Nome a mostrar |
| Informações pessoais | IDs de utilizador | Sim | Não | Sim | Identificador da conta |
| Fotos e vídeos | Fotos | Sim | Não | Opcional | Fotos dos momentos e do ícone do espaço |
| Mensagens | Outras mensagens na app | Sim | Não | Opcional | Cápsulas do tempo: cartas que um escreve para o outro, guardadas até ao dia de abrir (não há conversa na app) |
| Ficheiros e documentos | | Não | Não | | |
| Atividade na app | Outros conteúdos gerados pelo utilizador | Sim | Não | Sim | Textos do diário e dos momentos, perguntas criadas e respostas, objetivos, contagens, nome do espaço, data de início |
| Dispositivo ou outros IDs | Dispositivo ou outros IDs | Sim | Não | Opcional | Identificador do aparelho para avisos (só com a permissão de notificações) |

Não recolhido: localização, informações financeiras, saúde e fitness, contactos, calendário,
áudio, navegação na Web, interações com a app, histórico de pesquisa, registos de falhas,
diagnósticos e outros dados de desempenho.

Outros campos do Google Play Console (Conteúdo da app):

- **Anúncios:** a app não tem anúncios.
- **Acesso à app:** restrito; dar as instruções e os códigos de convite de `store/textos-pt.md`.
- **Classificação de conteúdo:** questionário; o conteúdo é criado pelos utilizadores e visto só
  pelo par. Resultado esperado: Teen (ou o equivalente PEGI).
- **Público-alvo:** 13 anos ou mais; não é dirigida a crianças.
- **ID de publicidade:** a app não o usa (declarar "Não").
- **Permissões no manifesto:** as que o `.aab` final listar. Esperadas: `INTERNET`, `VIBRATE` (da
  app) e, trazidas pelas bibliotecas de avisos e de rede, `POST_NOTIFICATIONS`,
  `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` e `ACCESS_NETWORK_STATE`. Câmara, microfone e armazenamento
  estão bloqueados em `mobile/app.json`. Se aparecer outra, perceber de onde vem antes de publicar.

## Antes de responder nas lojas, confirmar

- [ ] `mobile/package.json` continua sem SDK de estatísticas, falhas ou anúncios.
- [ ] O Supabase está em `eu-central-1` e as funções Edge correm nessa região (ver `docs/lancamento.md`).
- [ ] As fotos enviadas não levam a localização do EXIF (ver "Antes de submeter" em
      `docs/lancamento.md`). Se levarem, corrigir antes de publicar em vez de declarar localização.
- [ ] No `.aab` final, a lista de permissões é a de cima, sem mais nenhuma (Play Console → versão → Permissões).
