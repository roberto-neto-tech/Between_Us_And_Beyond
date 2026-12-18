# Textos das lojas (PT-PT)

Textos para a App Store e para o Google Play. Os blocos com limite têm o número de caracteres
contado ao lado (conferir com `node store/contar-textos.mjs`, que falha se algum passar do limite).

A app só existe em português nesta versão. Uma ficha em inglês é opcional e fica para quando a app
tiver textos em inglês (o nome da app já é inglês: "Between Us and Beyond", e "Between Us" por baixo do ícone).

## Nome

App Store (nome, máx. 30) e Google Play (título, máx. 30): **21 caracteres**

```nome max=30
Between Us and Beyond
```

Por baixo do ícone: **Between Us**, em todas as línguas (também com o telemóvel em português). Vem de `mobile/locales/`.

## Subtítulo (App Store, máx. 30)

**26 caracteres**

```subtitulo max=30
Um diário a dois, às cegas
```

## Descrição curta (Google Play, máx. 80)

**78 caracteres**

```curta max=80
Um diário a dois: o que o teu par escreveu só aparece depois de escreveres tu.
```

## Texto promocional (App Store, máx. 170, opcional)

**118 caracteres**

```promocional max=170
Um diário a dois em que cada um escreve às cegas, e os vossos momentos com fotos. Só para vocês os dois, sem anúncios.
```

## Descrição longa (App Store e Google Play, máx. 4000)

**1892 caracteres**

```longa max=4000
Between Us and Beyond é um sítio só vosso para guardarem o que vivem a dois.

DIÁRIO A DOIS
Todos os dias, a mesma pergunta: o que amaste hoje no teu par?
Cada um escreve a sua resposta às cegas. O que o teu par escreveu só aparece depois de escreveres a tua, e a partir daí ficam as duas à vista dos dois.
• Um aviso quando o teu par já escreveu, sem mostrar o texto
• Um lembrete diário à hora que escolheres
• Podes escrever até 7 dias para trás, para os dias em que a vida não deixou
• Letra manuscrita, como num caderno

MOMENTOS
O jantar daquele sábado, o passeio, a data especial. Cada momento tem título, data, local, um texto e até 10 fotos.
O que cada um cria é seu: só quem escreveu é que edita ou apaga.

PARA OS DOIS
• Perguntas às cegas: divertidas, românticas, profundas, sobre o futuro e sobre viagens, o questionário de Proust e uma pergunta nova todos os dias. A resposta do teu par só aparece depois da tua. Também podem criar as vossas.
• Objetivos e contagens: o que querem viver juntos e os dias que faltam para a viagem, o aniversário, o que aí vem.
• Cápsulas do tempo: uma carta para o teu par, que só abre no dia que escolheres.

NÓS
• Os dias que já levam juntos
• Um nome e um ícone para o vosso espaço
• Três temas prontos, em claro e escuro, e os temas que cada um criar

SÓ PARA DOIS
Um de vocês cria o espaço e partilha um código de 6 caracteres. O outro entra com esse código. Mais ninguém entra.

OS VOSSOS DADOS SÃO VOSSOS
• Sem anúncios e sem rastreio
• O que escrevem e as vossas fotos ficam guardados na União Europeia
• O servidor só mostra o texto do teu par depois de escreveres o teu, e uma cápsula só no dia de a abrir
• Os avisos nunca levam o que escreveram
• Podes descarregar uma cópia do que escreveste e das tuas fotos
• Podes sair do espaço ou apagar a conta dentro da app, quando quiseres

Entra com o teu email, com a Apple ou com a Google.
```

## Palavras-chave (App Store, máx. 100, separadas por vírgulas e sem espaços)

**94 caracteres**

```palavras max=100
casal,diário,amor,namorados,relação,par,memórias,momentos,fotos,gratidão,romance,a dois,namoro
```

## Outros campos

| Campo | Valor |
|---|---|
| Categoria principal | Estilo de vida (Lifestyle) |
| Categoria secundária (App Store) | Redes sociais, ou nenhuma |
| Classificação etária | 12+ (Apple) / Teen (Google). É o questionário de cada loja que decide: responder sem conteúdo sexual, sem violência, sem jogo, e com conteúdo criado pelos utilizadores visto só pelo par. Se o questionário atual da Apple não tiver 12+, fica o escalão seguinte (13+). |
| Preço | Grátis, sem compras na app |
| Anúncios | Não |
| URL da política de privacidade | o mesmo de `extra.privacidadeUrl` em `mobile/app.json` |
| URL para apagar a conta (Google Play) | a secção "Apagar a conta" da página da política |
| URL de apoio | https://between-us-and-beyond.netlify.app/ |
| Direitos de autor | 2026 Roberto Batista Neto |

## Novidades desta versão (1.0.0)

```novidades max=4000
A primeira versão: o diário a dois e os vossos momentos.
E, para os dois: perguntas às cegas, objetivos e contagens, e cápsulas do tempo.
```

## Notas para a revisão da Apple (App Review)

A app entra com um código enviado por email (sem palavra-passe) e precisa de duas pessoas. Por
isso a revisão não recebe uma palavra-passe: entra com a conta dela e junta-se, com um código de
convite, a um espaço de teste onde o par de teste (uma conta nossa) já escreveu.
Em "Sign-in required", os dois campos não podem ficar vazios. Utilizador: `Use Sign in with Apple
(see Notes)`. Palavra-passe: `see Notes`. Não pôr aí um email nosso: o código de entrada iria para
a nossa caixa de correio e a revisão ficava à porta. Colar as notas em inglês no campo "Notes".
A revisão lê em inglês: fica a versão em inglês para colar e a portuguesa para nós.

```notas-en max=4000
Between Us and Beyond (shown as "Between Us" on the home screen) is a private app for couples. A space always has exactly two people. The app has no passwords: you sign in with Apple, Google, or a 6-digit code sent to your email.

HOW TO TEST WITH A PARTNER
We prepared test spaces where a partner account that we control has already written. You join one with an invite code:
1. Sign in with "Continuar com a Apple" (Sign in with Apple) or with your own email ("Enviar código", then type the 6-digit code you receive).
2. Type a name and choose how you want to be addressed.
3. Tap "Tenho um código" and enter one of these invite codes: [código de convite 1], [código de convite 2], [código de convite 3].
Each code works once (a space holds two people), so we provide three. If you need more, or prefer a ready-made account, contact us at the address below and we will reply quickly.

WHAT YOU WILL FIND
• Diário (Diary): past days already written by the partner. For today the partner has already written: the partner's text stays hidden until you write yours, then both are revealed.
• Momentos (Moments): sample moments with photos created by the partner. Use the button in the header to create your own and attach photos from the library.
• Nós (Us) → "Para os dois": Perguntas (blind questions), Objetivos (goals), Contagens (countdowns) and Cápsulas (time capsules). See below.
• Nós (Us) → Definições (Settings): reminder time, appearance, "Sair do espaço" (leave the space) and "Apagar a minha conta" (delete my account).

PERGUNTAS ÀS CEGAS (BLIND QUESTIONS)
Nós → Perguntas. The decks and the "Pergunta de hoje" (question of the day) are published by us, the same for every couple. A couple can add its own questions in "As nossas", seen only by the two of them.
1. Open a deck and pick a question marked "… respondeu · responde para ver": the test partner has already answered it. The partner's answer is shown blurred (placeholder text; the real text is not sent to the device).
2. Type your answer and tap "Guardar". Both answers are revealed.
If you answer a question marked "Por responder", your answer stays hidden from the partner until the partner answers too.

OBJETIVOS E CONTAGENS (GOALS AND COUNTDOWNS)
Nós → Objetivos and Nós → Contagens. The test partner has created a few; you can add your own.

CÁPSULAS DO TEMPO (TIME CAPSULES)
Nós → Cápsulas. A capsule is a letter to your partner that opens on a date you choose.
1. Tap "Escrever", type a title and a letter, and choose the opening date (from tomorrow up to 10 years ahead). It appears under "As que escrevi".
2. Until that date the partner sees only the title and the date, never the letter. On that date (in the recipient's time zone) the capsule moves to "Para abrir"; the letter is shown only when the recipient taps "Abrir", and the author is notified.
A capsule needs both people in the space and opens the next day at the earliest, so none is waiting when you join. To see one being opened, contact us: the partner account will write you one for the following day.

ACCOUNT DELETION
Nós → Definições → Apagar a minha conta. It deletes the account and the user's content on our server (diary, moments, photos, answers, goals, countdowns and the capsules they wrote). Capsules the partner wrote to them belong to the partner and stay. Before that, "Descarregar uma cópia" exports the user's own content as a ZIP file.

PERMISSIONS
• Photos: only the system photo picker, to attach photos to a moment.
• Notifications: a daily reminder, and a notice when the partner writes, answers a question or opens your capsule, or when a capsule is ready to open. Notifications never contain diary text, questions, answers, capsule titles or capsule text.
The app does not use the camera, microphone, location, contacts or tracking. There are no ads and no purchases.

The app's interface is in Portuguese (Portugal).

Contact: Roberto Batista Neto, roberto.neto.tech@gmail.com, [telefone de contacto]
```

```notas-pt max=4000
A Between Us and Beyond é uma app privada para casais. Um espaço tem sempre duas pessoas. Não há palavras-passe: entra-se com a Apple, a Google ou um código de 6 dígitos enviado por email.

COMO TESTAR COM UM PAR
Preparámos espaços de teste onde uma conta de par, que é nossa, já escreveu. Entra-se com um código de convite:
1. Entrar com "Continuar com a Apple" ou com o vosso email ("Enviar código").
2. Escrever um nome e escolher o tratamento.
3. Tocar em "Tenho um código" e usar um destes: [código de convite 1], [código de convite 2], [código de convite 3].
Cada código serve uma vez (um espaço tem duas pessoas), por isso vão três.

O QUE VÃO ENCONTRAR
• Diário: dias já escritos pelo par. Hoje, o par já escreveu: o texto fica escondido até escreverem o vosso.
• Momentos: momentos de exemplo com fotos, criados pelo par.
• Nós → "Para os dois": Perguntas, Objetivos, Contagens e Cápsulas (ver abaixo).
• Nós → Definições: lembrete, aparência, "Sair do espaço" e "Apagar a minha conta".

PERGUNTAS ÀS CEGAS
Nós → Perguntas. As perguntas dos baralhos e a "Pergunta de hoje" são escritas e publicadas por nós, iguais para todos os casais. Cada casal pode criar as suas em "As nossas", que só os dois veem.
1. Abrir um baralho e escolher uma pergunta com "… respondeu · responde para ver": o par de teste já respondeu. A resposta dele aparece desfocada, com um texto de enfeite (o texto verdadeiro não chega ao telemóvel).
2. Escrever a resposta e tocar em "Guardar". Ficam as duas à vista.
Numa pergunta "Por responder", a vossa resposta fica escondida do par até ele responder também.

OBJETIVOS E CONTAGENS
Nós → Objetivos e Nós → Contagens. O par de teste já criou alguns. Podem criar os vossos, marcar um objetivo como cumprido e ver os dias que faltam.

CÁPSULAS DO TEMPO
Nós → Cápsulas. Uma cápsula é uma carta para o par, que abre na data escolhida.
1. Tocar em "Escrever", pôr um título, a carta e a data de abertura (de amanhã até daqui a 10 anos). Fica em "As que escrevi".
2. Até essa data, o par vê só o título e a data, nunca a carta. No dia (no fuso de quem recebe) passa a "Para abrir"; a carta só aparece quando quem recebe toca em "Abrir", e quem escreveu recebe um aviso.
Só se escreve uma cápsula com os dois no espaço, e abre no dia seguinte no mínimo: ao entrarem não há nenhuma à espera. Se quiserem ver uma a abrir, digam-nos e a conta de par escreve-vos uma para o dia seguinte.

APAGAR A CONTA
Nós → Definições → Apagar a minha conta. Apaga a conta e o que é da pessoa (diário, momentos, fotos, respostas, objetivos, contagens e as cápsulas que escreveu). As cápsulas que o par lhe escreveu são do par e ficam com ele. Antes, "Descarregar uma cópia" exporta o que é da pessoa num ZIP.

PERMISSÕES
Fotos (só o seletor do sistema) e avisos (lembrete; o par escreveu, respondeu a uma pergunta ou abriu a vossa cápsula; há uma cápsula para abrir). Os avisos nunca levam texto do diário, perguntas, respostas, nem o título ou o texto de uma cápsula. Sem câmara, microfone, localização, contactos, rastreio, anúncios ou compras.
```

### Preparar os espaços de teste (antes de submeter)

1. No projeto de produção, criar três contas de par de teste com emails nossos (um espaço só tem um par, por isso é uma conta por espaço; o email pode ser o mesmo com `+1`, `+2`, `+3` se o serviço de email aceitar).
2. Com cada uma, criar um espaço e guardar o código de convite. Escrever alguns dias do diário e dois ou três momentos com fotos. Responder a quatro ou cinco perguntas de baralhos diferentes e à pergunta de hoje (para a revisão ter perguntas "respondeu · responde para ver"), e criar dois ou três objetivos e duas contagens. Cápsulas não dá para deixar prontas: só se escrevem com os dois no espaço. Usar os textos e as fotos inventados da demonstração (`mobile/src/api/demo.ts`, `mobile/assets/demo/`), nunca dados reais.
3. Pôr o fuso das contas de par em `America/Los_Angeles` (a revisão da Apple é feita na Califórnia e o "hoje" do diário é a data local de quem escreve): entrar com cada conta num telemóvel com esse fuso, ou `update profiles set timezone = 'America/Los_Angeles'` para essas contas no projeto.
4. No dia da submissão e todos os dias enquanto a revisão durar, escrever o dia de hoje e responder à pergunta de hoje com cada conta de par, para a revisão ver a revelação. Se a revisão pedir para ver uma cápsula a abrir, escrever-lhe uma com a conta de par desse espaço, para o dia seguinte. Com esse fuso, o dia muda por volta das 08:00 de Lisboa. Se o fuso não tiver sido mudado, escrever os dois dias: o de hoje e, logo depois da meia-noite, o seguinte.
5. Pôr os três códigos nas notas. Depois de cada revisão, ver que códigos foram usados e preparar espaços novos antes de submeter outra vez.
6. No Google Play (Conteúdo da app → Acesso à app → "Todo ou parte do acesso é restrito"), dar as mesmas instruções e códigos.

Se a Apple pedir uma conta já pronta com utilizador e palavra-passe, a app não tem essa forma de entrar. A alternativa prepara-se antes de submeter: ver "Conta de teste para a revisão" em `docs/lancamento.md`.
