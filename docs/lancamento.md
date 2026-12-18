# Lançamento nas lojas: lista de verificação

App nativa **Between Us and Beyond** (`mobile/` + `supabase/`).
Cada linha tem uma caixa e um dono. A app atual (`src/app.html`) continua a funcionar durante tudo
isto e só se deixa de usar depois de o Roberto e a Marina confirmarem a migração.

Ficheiros de apoio: `mobile/app.json`, `mobile/eas.json`, `store/textos-pt.md`,
`store/privacidade.md`, `store/etiquetas-privacidade.md`, `scripts/README.md`.

## Por decidir ou preencher (Roberto)

- [ ] **Roberto e Marina:** escolher o ícone (folha em `store/out/icone-proposta.png`, gerada com `npm run store:icones`).
- [ ] **Roberto:** TODO: alojar a política e trocar `extra.privacidadeUrl` em `mobile/app.json`. Hoje está o endereço provisório `https://example.com/privacidade`; enquanto lá estiver, a ligação "Política de privacidade" em Nós → Sobre não aparece.
- [ ] **Roberto:** preencher `[nome do responsável]`, `[email de contacto]`, `[data de publicação]` e `[serviço de email]` em `store/privacidade.md`, e confirmar os dois pontos marcados no topo desse ficheiro (7 dias das cópias de segurança, idade mínima).
- [ ] **Roberto:** preencher os campos entre parênteses retos em `store/textos-pt.md` (URL de apoio, contacto, códigos de convite de teste).
- [ ] **Roberto:** rever os textos das lojas e a política antes de irem para as lojas.

## 1. Contas

- [ ] **Roberto:** conta Apple Developer (99 €/ano).
- [ ] **Roberto:** conta Google Play Console (25 €, uma vez).
- [ ] **Roberto:** confirmar se a conta Google é pessoal e nova. Se for, a Google exige um teste fechado de 14 dias com 12 ou mais testadores antes de publicar.
- [ ] **Roberto:** conta Expo (expo.dev), para os builds e os avisos.
- [ ] **Roberto:** inscrever a conta Apple no App Store Small Business Program (não custa nada; conta para quando houver plano pago).

## 2. Supabase

> **Estado a 14/12/2026 (projeto `hbolsyoibrzszpcizzkm`, `eu-central-1`):** as 13 migrações, até
> `20261214000300`, aplicadas; vault `functions_url` e `cron_secret` criados; `CRON_SECRET` posto
> pelo Roberto; as 4 funções publicadas (`verify_jwt` como no `config.toml`); `send-notifications`
> e `cleanup-photos` respondem `200` com o segredo e `401` sem ele; bucket `photos` com 5 MB e só
> JPEG; RLS ligada em todas as tabelas; `orphan_photos` dá `0`; funções auxiliares em `private`;
> `pg_net` 0.20.4 em `extensions`. Avisos do Supabase que ficam, de propósito: tabelas com RLS sem
> políticas (`diary_entries`, `notifications`, `code_attempts`: só as funções lhes chegam) e as
> funções `security definer` que são a API da app. Falta: a região das funções na app, Auth (OTP,
> SMTP, Apple, Google, redirecionamento) e o plano Pro. Restos da versão em português por apagar no
> painel: bucket `fotos` e funções `sair-do-espaco` e `limpar-fotos`.
>
> **Lição:** nos projetos Supabase novos, as tabelas, sequências e funções criadas em `public` não
> ficam com permissões automáticas para `anon`, `authenticated` nem `service_role`. Cada migração tem
> de dar, ela própria, as permissões de que precisa (incluindo à `service_role`, que as funções Edge
> usam). O `supabase/tests/shim.sql` imita isto, para os testes locais o apanharem.

- [ ] **Roberto (com Claude):** criar o projeto Supabase na região `eu-central-1` (Frankfurt). Plano Pro antes do lançamento público (cópias de segurança diárias, o projeto não pausa).
- [ ] **Roberto (com Claude):** na primeira ligação (`npx supabase link`), reconciliar `supabase/config.toml` com o que a CLI mostra do projeto remoto: `project_id`, a versão do Postgres (`[db] major_version`, hoje 16 no ficheiro) e as definições de Auth. Não fazer `config push` sem ler as diferenças.
- [ ] **Roberto (com Claude):** aplicar as migrações de `supabase/migrations/` (`npx supabase db push` ou a ferramenta MCP), pela ordem dos nomes.
- [ ] **Roberto (com Claude):** ativar `pg_cron` e `pg_net` (Database → Extensions). As migrações criam-nas se estiverem disponíveis; confirmar que ficaram as duas ligadas, `pg_net` incluída.
- [ ] **Roberto (com Claude):** gerar o segredo do cron (`openssl rand -hex 32`) e guardá-lo em dois sítios com o mesmo valor: no vault, com o nome `cron_secret`, e nas variáveis das funções, como `CRON_SECRET` (`npx supabase secrets set CRON_SECRET=<valor>`). Criar também no vault `functions_url` (`https://<ref>.supabase.co/functions/v1`, sem barra no fim). As tarefas do `pg_cron` enviam o segredo no cabeçalho `x-cron-secret` e as funções `send-notifications` e `cleanup-photos` comparam-no com `CRON_SECRET`. Já não dependem da chave JWT `service_role` antiga (legacy): servem os projetos só com chaves novas `sb_secret_…`. O segredo `service_key` do vault deixou de ser usado; se existir, pode apagar-se.
- [ ] **Claude:** `send-notifications` e `cleanup-photos` são publicadas sem verificação de JWT à entrada (`verify_jwt = false` em `supabase/config.toml`; quem chama é o `pg_cron`, que não tem JWT). Se a publicação não ler o `config.toml`, passar `--no-verify-jwt` só nestas duas. `delete-account` e `leave-space` ficam com a verificação ligada. Confirmar: um `POST` sem cabeçalhos a `send-notifications` responde `401 {"error":"unauthorized"}` (resposta da função, não do gateway).
- [ ] **Roberto (com Claude):** todas as migrações têm de estar aplicadas antes de publicar as funções e a app: `cleanup-photos` chama `daily_cleanup` (`20261213000800`), e a `20261213000900_final_review.sql` recria as tarefas do `pg_cron` com o segredo novo e cria `register_device` e `join_with_code`, que a app usa.
- [ ] **Roberto (com Claude):** publicar as **4** funções Edge: `delete-account`, `send-notifications`, `cleanup-photos` e `leave-space` (`npx supabase functions deploy <nome>`).
- [ ] **Claude:** confirmar as tarefas do `pg_cron`: `select jobname, schedule, active from cron.job` tem de mostrar `send-notifications` (`* * * * *`, a cada minuto) e `cleanup-photos` (`17 3 * * *`, todos os dias às 03:17 UTC), as duas ativas.
- [ ] **Claude:** confirmar que as tarefas chegam às funções: em `cron.job_run_details` as corridas dão `succeeded` e em `net._http_response` as respostas vêm com `200` (um `401` quer dizer que `cron_secret` no vault e `CRON_SECRET` nas funções não são iguais, ou que um deles falta; um erro de URL, `functions_url` errado).
- [ ] **Claude:** fixar as funções Edge na região `eu-central-1` e confirmar. Por defeito correm na região mais perto de quem chama: as do `pg_cron` saem da base de dados (Frankfurt), mas `delete-account` e `leave-space` são chamadas do telemóvel. As chamadas do `pg_cron` já levam o cabeçalho `x-region: eu-central-1` (migração `20261213000900`); a app já passa `region: eu-central-1` em `functions.invoke` (`mobile/src/api/supabase.ts`); falta ver nos registos de cada função (campo da região) que correu em `eu-central-1`. Até estar confirmado, a política só promete a UE para os dados guardados.
- [ ] **Claude:** chamar `cleanup-photos` uma vez à mão (cabeçalho `x-cron-secret` com o segredo do cron, ou `Authorization: Bearer` com a chave de serviço) e ver a resposta `{ok, deleted, spaces, notifications}`. Se vier `500 {error: "photos", …}`, a base de dados foi limpa mas houve fotos que o Storage não apagou: ver o registo da função; depois da prova final, `select count(*) from spaces e where not exists (select 1 from members m where m.space_id = e.id and m.status in ('active','archived'))` tem de dar `0` na manhã seguinte.
- [ ] **Claude:** depois de publicar, em staging: `select count(*) from orphan_photos(1000)` tem de dar `0`. Repetir depois da prova final (sair do espaço e apagar conta) e da corrida das 03:17 UTC.
- [ ] **Roberto (com Claude):** Auth → email: entrada por código (OTP) de **6 dígitos**; o modelo do email tem de mostrar o código (`{{ .Token }}`), não só a ligação.
- [ ] **Roberto (com Claude):** Auth → SMTP próprio para os emails dos códigos (o envio incluído no Supabase é só para testes e tem um limite muito baixo). O serviço escolhido entra em `[serviço de email]` na política.
- [ ] **Roberto (com Claude):** Auth → Apple: Service ID e chave (`.p8`) para o fluxo web, e o identificador `com.betweenusandbeyond.app` nos "Client IDs" para o botão nativo do iPhone.
- [ ] **Roberto (com Claude):** variáveis da função `delete-account` para revogar o "Sign in with Apple" quando alguém apaga a conta (a Apple exige-o, guideline 5.1.1(v)): `APPLE_TEAM_ID` (o Team ID da conta de programador), `APPLE_KEY_ID` (o ID da chave "Sign in with Apple"), `APPLE_PRIVATE_KEY` (o conteúdo do `.p8` dessa chave, com as quebras de linha ou com `\n`) e `APPLE_CLIENT_ID` (`com.betweenusandbeyond.app`, o identificador da app, porque o código vem do botão nativo do iPhone). `npx supabase secrets set …`; o `.p8` nunca entra no repositório. Sem estas variáveis a conta é apagada na mesma e o registo da função diz `apple: revogação saltada`.
- [ ] **Roberto (com Claude):** Auth → Google: IDs de cliente iOS, Android e web (a app usa o fluxo web do Supabase; o ID e o segredo do cliente web são os que entram no Supabase).
- [ ] **Roberto (com Claude):** Auth → URL de redirecionamento `betweenus://` (acrescentar `betweenus://**` à lista de URLs permitidos).
- [ ] **Claude:** correr `npm run db:test` e `npm run fn:test` antes de aplicar o que quer que seja ao projeto.
- [ ] **Roberto (com Claude):** se der, um segundo projeto de teste (staging) para o ensaio da migração e para a prova final, antes do de produção.

### Perguntas, objetivos e cápsulas (build do TestFlight de 20/12/2026)

Só depois de todas as tarefas aprovadas e com `npm run db:test`, `npm run fn:test` e
`cd mobile && npm run typecheck && npx jest && npm run visual` a passar no ramo. Por esta ordem:

- [ ] **Claude:** aplicar ao projeto `hbolsyoibrzszpcizzkm` as quatro migrações, uma de cada vez e verificando cada uma antes da seguinte: `20261218000100_questions.sql`, `20261218000200_questions_seed.sql`, `20261218000300_goals_countdowns.sql`, `20261218000400_time_capsules.sql`. Depois, correr os avisos do Supabase (advisors de segurança e de desempenho) e confirmar que não há novos. Os esperados: as tabelas `question_answers` e `time_capsules` têm RLS sem políticas de propósito (só as funções lhes chegam), como `diary_entries`.
- [ ] **Claude:** só depois das migrações, publicar `send-notifications` (textos novos e a chamada a `create_capsule_notices`) e confirmar nos registos que a corrida seguinte do cron responde `ok`.
- [ ] **Claude:** verificação rápida com SQL: `select deck, count(*) from questions group by deck` tem de dar 15 em cada um dos cinco baralhos (`fun`, `romantic`, `deep`, `future`, `travel`), 26 em `proust` e 60 em `daily`.
- [ ] **Claude:** regenerar o site da política (`npm run store:site`) e republicar no Netlify (`https://between-us-and-beyond.netlify.app/`). Regenerar também o PDF da política, pelo processo usado da última vez (não há script para isso no repositório).
- [ ] **Roberto:** build iOS de domingo: `cd mobile && eas build -p ios --profile production` e depois `eas submit -p ios`.
- [ ] **Roberto (com Claude):** nos espaços de teste da revisão, responder a perguntas e criar objetivos e contagens com as contas de par (passo 2 de "Preparar os espaços de teste" em `store/textos-pt.md`).

A "pergunta de hoje" está agendada de 21/12/2026 a 18/02/2027. Para publicar mais, ver
`docs/perguntas-admin.md`.

## 3. Expo, EAS e avisos

- [ ] **Roberto (com Claude):** `cd mobile && npx eas-cli login` e `npx eas-cli init`. O `init` escreve `extra.eas.projectId` (e `owner`) em `mobile/app.json`. Sem o `projectId` a app não pede a permissão dos avisos.
- [ ] **Roberto (com Claude):** variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` nos ambientes `development`, `preview` e `production` do EAS (`npx eas-cli env:create`). São públicas (vão dentro da app); a chave `service_role` nunca entra aqui.
- [ ] **Claude:** confirmar que `EXPO_PUBLIC_DEMO` e `EXPO_PUBLIC_CATALOGO` **não** existem em nenhum ambiente do EAS (a demonstração e o catálogo são só para os screenshots e para desenvolver).
- [ ] **Roberto (com Claude):** Android: projeto Firebase com a app `com.betweenusandbeyond.app`; pôr `google-services.json` em `mobile/` e `android.googleServicesFile` em `mobile/app.json`; carregar a chave da conta de serviço do FCM V1 no EAS (`npx eas-cli credentials`). Sem isto não chegam avisos no Android.
- [ ] **Roberto (com Claude):** iOS: deixar o EAS criar a chave de avisos da Apple (APNs) e os certificados no primeiro build.
- [ ] **Claude:** o perfil `development` de `mobile/eas.json` usa `developmentClient`: antes do primeiro build desse perfil, instalar `expo-dev-client` na versão de `node_modules/expo/bundledNativeModules.json`. Os perfis `preview` e `production` não precisam.
- [ ] **Claude:** confirmar num aparelho Android que o aviso chega com o ícone branco do coração e a cor coral (`#E8634F`), no canal "Avisos" (`default`, o mesmo nome em `mobile/src/lib/avisos.ts`, em `mobile/app.json` e no `channelId` de `send-notifications`).

## 4. Política de privacidade

- [ ] **Roberto:** alojar `store/privacidade.md` num URL público (uma página simples chega) e pô-lo em `extra.privacidadeUrl`.
- [ ] **Roberto:** o mesmo URL serve para "apagar a conta" no Google Play (a secção "Apagar a conta"); confirmar que a página diz como pedir por email.
- [ ] **Claude:** depois de trocar o URL, confirmar que a ligação aparece e abre em Nós → Sobre.

## 5. Builds e testes

- [ ] **Claude:** `eas build -p android --profile production` (gera o `.aab`) **o mais cedo possível**: é este que vai para o teste fechado do Google Play. O relógio dos 14 dias e dos 12 testadores só conta em teste fechado; o teste interno não conta.
- [ ] **Roberto:** carregar o primeiro AAB à mão em Teste fechado no Play Console (o `eas submit` não consegue fazer o primeiro envio de uma app nova).
- [ ] **Claude:** nos envios seguintes, `eas submit -p android --profile production`, que vai para a faixa `alpha` (teste fechado), como está em `mobile/eas.json`.
- [ ] **Claude:** `eas build -p android --profile preview` (APK) só para instalar à mão nos nossos telemóveis; não vai para o Google Play.
- [ ] **Roberto:** convidar 12 ou mais testadores para o teste fechado e pedir-lhes que fiquem inscritos os 14 dias.
- [ ] **Claude:** `eas build -p ios --profile production` + `eas submit` → TestFlight para o Roberto e a Marina.
- [ ] **Claude:** quando os 14 dias acabarem, pedir o acesso à produção no Play Console e promover o AAB já testado (ou um build `production` novo, se houve correções).
- [ ] **Roberto e Marina:** testar em aparelhos reais a lista "Prova final" (abaixo).

## 6. Antes de submeter

- [ ] **Roberto e Marina:** ícone escolhido. Depois, **Claude:** `npm run store:icones` (os nomes dos ficheiros em `mobile/assets/` não mudam) e build novo.
- [ ] **Claude:** screenshots das lojas (`npm run store:shots`). Para o Android, ver se é preciso um ecrã mais alto ou molduras: o Google Play aceita 16:9 a 9:16 e os telemóveis Android atuais são mais altos do que o iPhone dos screenshots.
- [ ] **Claude:** os screenshots têm de mostrar uma barra de estado (hora, rede, bateria) como num telemóvel a sério; hoje saem sem ela.
- [ ] **Roberto e Marina:** em aparelho real, o **desfoque do texto às cegas** esconde mesmo o texto do par (iPhone e Android; no Android o desfoque é diferente do da web).
- [ ] **Roberto e Marina:** em aparelho real, **exportar o ZIP e partilhar** (guardar em Ficheiros / Drive, abrir o ZIP e ver os textos e as fotos).
- [ ] **Roberto e Marina:** em aparelho real, **escolher fotos HEIC** no seletor de imagens (iPhone) e ver que chegam como JPEG ao momento.
- [ ] **Roberto e Marina:** em aparelho real, a folha **"Sair sem guardar?"** (`usePreventRemove`) aparece ao voltar atrás a meio de um texto: gesto de deslizar no iPhone, botão e gesto de voltar no Android.
- [ ] **Roberto e Marina:** em aparelho real Android, a **orientação EXIF**: uma foto tirada ao alto fica ao alto depois de enviada.
- [ ] **Claude:** numa foto enviada de um aparelho real, confirmar que o ficheiro guardado não leva a localização no EXIF (descarregar do Storage e ler os metadados).
- [ ] **Claude:** `npm run store:verificar` tem de passar antes de qualquer build `production` que vá para revisão. Falha enquanto `extra.privacidadeUrl` for o endereço provisório `example.com`, faltar `extra.eas.projectId`, houver campos `[por preencher]` na política ou nos textos, ou algum texto passar do limite (`node store/contar-textos.mjs`).
- [ ] **Claude:** conferir `store/etiquetas-privacidade.md` com o código desse dia (lista "Antes de responder nas lojas, confirmar").
- [ ] **Roberto (com Claude):** conta de teste para a revisão (ver abaixo).

### Conta de teste para a revisão

A app precisa de duas pessoas e entra por código enviado por email, por isso não há uma
palavra-passe para dar à Apple. O que está preparado em `store/textos-pt.md`, tudo para fazer
**antes de submeter**:

- [ ] **Roberto (com Claude):** criar três espaços de teste em produção, cada um com uma conta de par nossa que já escreveu (textos e fotos inventados), e pôr os três códigos de convite nas notas da revisão.
- [ ] **Claude:** pôr o fuso das contas de par em `America/Los_Angeles` e escrever o dia de hoje com cada uma no dia da submissão e enquanto a revisão durar (ou escrever os dois dias).
- [ ] **Claude:** nos campos de início de sessão do App Store Connect, escrever no próprio campo do utilizador `Use Sign in with Apple (see Notes)`; não pôr um email nosso.
- [ ] **Roberto (com Claude):** preparar a alternativa para o caso de a Apple pedir uma conta pronta com utilizador e palavra-passe, e tê-la a funcionar antes de submeter. A app não tem essa entrada. Escolher uma: (a) acrescentar no servidor um código fixo para um único email de teste (trabalho novo, com testes), ou (b) uma conta de teste com caixa de correio nossa e alguém disponível para responder à revisão com o código na hora. A (b) não custa código, mas a revisão pode não esperar.

## 7. Migração

O Roberto e a Marina passam o diário e os momentos da app atual para a nova. Passos e opções em
`scripts/README.md`, secção **"Migrar para a app nativa"**.

- [ ] **Roberto e Marina:** entrar na app nova e ficar no mesmo espaço.
- [ ] **Roberto e Claude:** nova exportação da app atual (`/backup` numa sessão do claude.ai), depois de um dia sem escrever nela.
- [ ] **Roberto e Claude:** ensaio primeiro, sem `--aplicar` (não escreve nada), e num projeto de teste se houver: `node scripts/migrar-para-supabase.mjs --backup backup --roberto <email> --marina <email>`. Ler o resumo e resolver o que ele apontar.
- [ ] **Roberto e Claude:** só depois, o mesmo comando com `--aplicar`, no projeto de produção.
- [ ] **Roberto e Claude:** correr outra vez sem `--aplicar`: tem de dizer `0 por entrar` no diário e nos momentos.
- [ ] **Roberto e Marina:** confirmar os dois, na app nova, que os dias e os momentos estão lá. Só então deixar de escrever na app atual (que continua acessível no claude.ai para consulta).

## 8. Submeter

- [ ] **Claude:** App Store Connect: textos de `store/textos-pt.md`, screenshots, App Privacy de `store/etiquetas-privacidade.md`, classificação 12+ (ou o escalão que o questionário der), notas da revisão com os códigos de teste.
- [ ] **Claude:** Google Play Console: textos, screenshots, Data safety, classificação Teen, acesso à app com os códigos de teste, URL para apagar a conta.
- [ ] **Claude:** submeter para revisão nas duas lojas.
- [ ] **Roberto:** responder aos pedidos da revisão (chegam ao email da conta de programador) e avisar o Claude.
- [ ] **Roberto e Marina:** depois da aprovação, instalar da loja e repetir a entrada e um dia do diário.

## Prova final

Manual, em **iPhone e Android**, com dois aparelhos (ou duas contas). Dono: **Roberto e Marina**.

- [ ] **Roberto e Marina:** criar conta por email (código de 6 dígitos).
- [ ] **Roberto e Marina:** criar conta com a Apple.
- [ ] **Roberto e Marina:** criar conta com a Google.
- [ ] **Roberto e Marina:** convidar o par com o código e o par entrar.
- [ ] **Roberto e Marina:** escrever às cegas e ver a revelação quando os dois escreveram.
- [ ] **Roberto e Marina:** receber os dois avisos ("já escreveu" e "já podes ver") e o lembrete à hora marcada.
- [ ] **Roberto e Marina:** criar um momento com 3 fotos HEIC.
- [ ] **Roberto e Marina:** editar esse momento.
- [ ] **Roberto e Marina:** o par não consegue editar o momento do outro.
- [ ] **Roberto e Marina:** sair do espaço com a cópia ZIP.
- [ ] **Roberto e Marina:** apagar a conta.
- [ ] **Roberto e Marina:** apagar uma conta criada com a Apple, no iPhone: a folha "Sign in with Apple" aparece mais uma vez depois de confirmar (é o código que o servidor usa para revogar). No fim, em Definições → [nome] → Iniciar sessão com a Apple, a app já não está na lista. **Claude:** a resposta de `delete-account` (`apple: "revoked"`) e o registo da função dizem `apple: ligação revogada`.
- [ ] **Roberto e Marina:** entrar com uma conta, fechar a app à força, abrir, terminar a sessão e entrar com outra conta no mesmo telemóvel: os avisos passam a ser só os da segunda conta.
- [ ] **Roberto e Marina:** pôr a app sem rede ao gravar o diário (o texto não se perde e a app diz o que fazer).
- [ ] **Roberto e Marina:** o nome por baixo do ícone é "Between Us", tanto com o telemóvel em português (de Portugal) como em inglês.
- [ ] **Roberto e Marina:** com o iPhone em inglês, a app continua em português, mas os ecrãs do sistema saem em inglês (o seletor de fotos, o pedido de permissão das fotos e dos avisos, a folha "Sign in with Apple"). É o esperado: a app declara as duas línguas para o nome por baixo do ícone. Ver só que nada fica partido.
