# Lançamento nas lojas: lista de verificação

App nativa **Entre Nós e Mais Além** / *Between Us and Beyond* (`mobile/` + `supabase/`).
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

- [ ] **Roberto (com Claude):** criar o projeto Supabase na região `eu-central-1` (Frankfurt). Plano Pro antes do lançamento público (cópias de segurança diárias, o projeto não pausa).
- [ ] **Roberto (com Claude):** na primeira ligação (`npx supabase link`), reconciliar `supabase/config.toml` com o que a CLI mostra do projeto remoto: `project_id`, a versão do Postgres (`[db] major_version`, hoje 16 no ficheiro) e as definições de Auth. Não fazer `config push` sem ler as diferenças.
- [ ] **Roberto (com Claude):** aplicar as migrações de `supabase/migrations/` (`npx supabase db push` ou a ferramenta MCP), pela ordem dos nomes.
- [ ] **Roberto (com Claude):** ativar `pg_cron` e `pg_net` (Database → Extensions). As migrações criam-nas se estiverem disponíveis; confirmar que ficaram as duas ligadas, `pg_net` incluída.
- [ ] **Roberto (com Claude):** criar no vault os segredos `url_funcoes` (`https://<ref>.supabase.co/functions/v1`, sem barra no fim) e `chave_servico`. A `chave_servico` tem de ser a chave **JWT `service_role` antiga** (legacy), igual ao `SUPABASE_SERVICE_ROLE_KEY` que as funções recebem. Uma chave nova `sb_secret_…` não serve: as funções comparam-na com esse valor.
- [ ] **Roberto (com Claude):** publicar as **4** funções Edge: `apagar-conta`, `enviar-avisos`, `limpar-fotos` e `sair-do-espaco` (`npx supabase functions deploy <nome>`).
- [ ] **Claude:** confirmar as tarefas do `pg_cron`: `select jobname, schedule, active from cron.job` tem de mostrar `enviar-avisos` (`* * * * *`, a cada minuto) e `limpar-fotos` (`17 3 * * *`, todos os dias às 03:17 UTC), as duas ativas.
- [ ] **Claude:** confirmar que as tarefas chegam às funções: em `cron.job_run_details` as corridas dão `succeeded` e em `net._http_response` as respostas vêm com `200` (um `401` quer dizer `chave_servico` errada; um erro de URL, `url_funcoes` errado).
- [ ] **Claude:** depois de publicar, em staging: `select count(*) from fotos_orfas(1000)` tem de dar `0`. Repetir depois da prova final (sair do espaço e apagar conta) e da corrida das 03:17 UTC.
- [ ] **Roberto (com Claude):** Auth → email: entrada por código (OTP) de **6 dígitos**; o modelo do email tem de mostrar o código (`{{ .Token }}`), não só a ligação.
- [ ] **Roberto (com Claude):** Auth → SMTP próprio para os emails dos códigos (o envio incluído no Supabase é só para testes e tem um limite muito baixo). O serviço escolhido entra em `[serviço de email]` na política.
- [ ] **Roberto (com Claude):** Auth → Apple: Service ID e chave (`.p8`) para o fluxo web, e o identificador `com.betweenusandbeyond.app` nos "Client IDs" para o botão nativo do iPhone.
- [ ] **Roberto (com Claude):** Auth → Google: IDs de cliente iOS, Android e web (a app usa o fluxo web do Supabase; o ID e o segredo do cliente web são os que entram no Supabase).
- [ ] **Roberto (com Claude):** Auth → URL de redirecionamento `betweenus://` (acrescentar `betweenus://**` à lista de URLs permitidos).
- [ ] **Claude:** correr `npm run db:test` e `npm run fn:test` antes de aplicar o que quer que seja ao projeto.
- [ ] **Roberto (com Claude):** se der, um segundo projeto de teste (staging) para o ensaio da migração e para a prova final, antes do de produção.

## 3. Expo, EAS e avisos

- [ ] **Roberto (com Claude):** `cd mobile && npx eas-cli login` e `npx eas-cli init`. O `init` escreve `extra.eas.projectId` (e `owner`) em `mobile/app.json`. Sem o `projectId` a app não pede a permissão dos avisos.
- [ ] **Roberto (com Claude):** variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` nos ambientes `development`, `preview` e `production` do EAS (`npx eas-cli env:create`). São públicas (vão dentro da app); a chave `service_role` nunca entra aqui.
- [ ] **Claude:** confirmar que `EXPO_PUBLIC_DEMO` e `EXPO_PUBLIC_CATALOGO` **não** existem em nenhum ambiente do EAS (a demonstração e o catálogo são só para os screenshots e para desenvolver).
- [ ] **Roberto (com Claude):** Android: projeto Firebase com a app `com.betweenusandbeyond.app`; pôr `google-services.json` em `mobile/` e `android.googleServicesFile` em `mobile/app.json`; carregar a chave da conta de serviço do FCM V1 no EAS (`npx eas-cli credentials`). Sem isto não chegam avisos no Android.
- [ ] **Roberto (com Claude):** iOS: deixar o EAS criar a chave de avisos da Apple (APNs) e os certificados no primeiro build.
- [ ] **Claude:** o perfil `development` de `mobile/eas.json` usa `developmentClient`: antes do primeiro build desse perfil, instalar `expo-dev-client` na versão de `node_modules/expo/bundledNativeModules.json`. Os perfis `preview` e `production` não precisam.
- [ ] **Claude:** confirmar num aparelho Android que o aviso chega com o ícone branco do coração e a cor coral (`#E8634F`), no canal "Avisos" (`default`, o mesmo nome em `mobile/src/lib/avisos.ts`, em `mobile/app.json` e no `channelId` de `enviar-avisos`).

## 4. Política de privacidade

- [ ] **Roberto:** alojar `store/privacidade.md` num URL público (uma página simples chega) e pô-lo em `extra.privacidadeUrl`.
- [ ] **Roberto:** o mesmo URL serve para "apagar a conta" no Google Play (a secção "Apagar a conta"); confirmar que a página diz como pedir por email.
- [ ] **Claude:** depois de trocar o URL, confirmar que a ligação aparece e abre em Nós → Sobre.

## 5. Builds e testes

- [ ] **Claude:** `eas build -p android --profile preview` e enviar ao teste fechado do Google Play **o mais cedo possível** (são 14 dias de espera).
- [ ] **Roberto:** convidar 12 ou mais testadores para o teste fechado e pedir-lhes que fiquem inscritos os 14 dias.
- [ ] **Claude:** `eas build -p ios --profile production` + `eas submit` → TestFlight para o Roberto e a Marina.
- [ ] **Claude:** `eas build -p android --profile production` (gera o `.aab`) quando o teste fechado estiver a acabar.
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
- [ ] **Claude:** `node store/contar-textos.mjs` (limites de caracteres dos textos das lojas).
- [ ] **Claude:** conferir `store/etiquetas-privacidade.md` com o código desse dia (lista "Antes de responder nas lojas, confirmar").
- [ ] **Roberto (com Claude):** conta de teste para a revisão (ver abaixo).

### Conta de teste para a revisão

A app precisa de duas pessoas e entra por código enviado por email, por isso não há uma
palavra-passe para dar à Apple. O que está preparado em `store/textos-pt.md`:

- [ ] **Roberto (com Claude):** criar três espaços de teste em produção, cada um com uma conta de par nossa que já escreveu (textos e fotos inventados), e pôr os três códigos de convite nas notas da revisão.
- [ ] **Claude:** escrever o dia de hoje com cada conta de par no dia da submissão e enquanto a revisão durar.
- [ ] **Roberto:** decidir o que fazer se a Apple pedir uma conta pronta com utilizador e palavra-passe. A app não tem essa entrada; seria preciso acrescentar um código fixo para um email de teste (trabalho novo, no servidor) ou responder à revisão com um código pedido na hora.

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
- [ ] **Roberto e Marina:** pôr a app sem rede ao gravar o diário (o texto não se perde e a app diz o que fazer).
- [ ] **Roberto e Marina:** o nome por baixo do ícone é "Entre Nós" com o telemóvel em português e "Between Us" em inglês.
