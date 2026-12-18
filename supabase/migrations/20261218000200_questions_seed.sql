-- Perguntas de arranque do catálogo (globais, iguais para todos): cinco baralhos de 15, o
-- questionário de Proust e 60 dias de "pergunta de hoje", de 21/12/2026 a 18/02/2027.
--
-- Ids fixos: os doze últimos algarismos são o dígito do baralho seguido da posição com dois
-- algarismos (`fun` 1, `romantic` 2, `deep` 3, `future` 4, `travel` 5, `proust` 6: a `fun` 1 é
-- `…000000000101`); a "pergunta de hoje" usa 7 e três algarismos (`…000000007001` a `…000000007060`).
-- A posição é a ordem em que os textos estão escritos aqui.
-- `on conflict (id) do nothing`: repetir esta migração não estraga o que foi corrigido no painel.
-- Perguntas novas publicam-se no painel do Supabase (ver `docs/perguntas-admin.md`), não aqui.

insert into questions (id, deck, body, position, publish_on)
select
  ('00000000-0000-4000-8000-' || lpad((b.base + t.n)::text, 12, '0'))::uuid,
  b.deck, t.body, t.n::int,
  case when b.deck = 'daily' then date '2026-12-21' + (t.n::int - 1) end
from (values

  -- Divertidas
  ('fun', 100, array[
    'Se fôssemos uma dupla de filme, qual seria?',
    'Qual foi a coisa mais tonta que já fizemos juntos?',
    'Que música nos põe logo a dançar na cozinha?',
    'Se eu fosse um animal, qual seria e porquê?',
    'Qual é a minha mania que mais te faz rir?',
    'Que superpoder davas a cada um de nós?',
    'Se tivéssemos um programa de televisão, como se chamava?',
    'Qual de nós sobrevivia mais tempo numa ilha deserta?',
    'Que prato meu merecia um prémio, e qual é melhor esquecer?',
    'Se ganhássemos a lotaria amanhã, qual era a primeira extravagância?',
    'Que alcunha secreta me davas, se eu não pudesse reclamar?',
    'Qual foi a nossa gargalhada mais difícil de parar?',
    'Se trocássemos de vida por um dia, o que fazias primeiro no meu lugar?',
    'Que concurso ganhávamos de certeza, se jogássemos em equipa?',
    'Qual é a expressão ou piada que já é só nossa?'
  ]),

  -- Românticas
  ('romantic', 200, array[
    'Qual foi o momento em que percebeste que gostavas de mim?',
    'O que pensaste quando me viste pela primeira vez?',
    'Que pequeno gesto meu te mostra que gosto de ti?',
    'Qual é a recordação nossa a que voltas mais vezes?',
    'Em que momento do dia sentes mais a minha falta?',
    'O que é que em mim te conquistou sem eu dar por isso?',
    'Que canção te faz pensar em nós?',
    'Qual foi o nosso encontro perfeito até hoje?',
    'O que gostavas de ouvir de mim mais vezes?',
    'Que lugar passou a ser especial só por lá termos estado juntos?',
    'Qual foi a surpresa minha que mais te tocou?',
    'O que mudou em ti desde que estamos juntos?',
    'Que coisa simples fazemos juntos que não trocavas por nada?',
    'Como percebes, sem eu dizer nada, que estou feliz ao teu lado?',
    'Se pudesses reviver um dia nosso, qual escolhias?'
  ]),

  -- Profundas
  ('deep', 300, array[
    'Que medo teu gostavas que eu conhecesse melhor?',
    'Do que precisas de mim quando o dia corre mal?',
    'Que parte de ti sentes que ainda pouca gente conhece?',
    'Que momento da tua infância explica melhor quem és hoje?',
    'De que te orgulhas e raramente falas?',
    'O que te custa pedir, mesmo a mim?',
    'Quando sentiste que eu te compreendi mesmo a sério?',
    'Que conselho davas a quem eras há dez anos?',
    'O que significa para ti sentir que estás em casa?',
    'Que conversa nossa ainda está por ter?',
    'Em que é que somos mais diferentes, e o que ganhamos com isso?',
    'O que te ajuda a fazer as pazes depois de uma discussão?',
    'Que pessoa marcou a tua forma de gostar?',
    'De que tens saudades e não costumas dizer?',
    'O que te traz paz quando tudo anda depressa demais?'
  ]),

  -- Futuro
  ('future', 400, array[
    'Como imaginas um domingo nosso daqui a dez anos?',
    'Que sonho gostavas que realizássemos nos próximos cinco anos?',
    'Como é a casa dos nossos sonhos?',
    'Que tradição só nossa gostavas de começar?',
    'O que queres aprender comigo um dia destes?',
    'Onde nos imaginas a viver quando formos velhinhos?',
    'Que projeto a dois te dava vontade de começar já?',
    'O que gostavas que nunca mudasse entre nós?',
    'Que hábito novo nos fazia bem no próximo ano?',
    'Como gostavas de festejar o nosso próximo aniversário?',
    'Que aventura queres viver comigo nos próximos dez anos?',
    'O que gostavas que contássemos, um dia, sobre esta fase da nossa vida?',
    'Que coisa pequena podíamos mudar já amanhã para sermos mais felizes?',
    'Em que gostavas que fôssemos ainda melhores daqui a um ano?',
    'Qual é o plano que andamos a adiar e não devíamos?'
  ]),

  -- Viagens
  ('travel', 500, array[
    'Que viagem nossa repetias amanhã, tal e qual?',
    'Qual é o destino que mais queres conhecer comigo?',
    'Praia, montanha ou cidade: onde somos mais felizes?',
    'Qual foi a melhor refeição que fizemos em viagem?',
    'Que peripécia de viagem ainda nos faz rir?',
    'Se partíssemos este fim de semana sem planos, para onde íamos?',
    'O que não pode faltar na tua mala?',
    'Qual foi a paisagem que mais te deixou sem palavras?',
    'Preferes voltar a um sítio de que gostámos ou descobrir um novo?',
    'Que viagem de carro gostavas de fazer comigo, com a música bem alta?',
    'Em que cidade te imaginavas a viver uns meses comigo?',
    'Qual de nós é melhor a planear e qual é melhor a improvisar?',
    'Que sítio aqui perto ainda nos falta descobrir?',
    'Qual foi o momento de viagem em que te sentiste mais perto de mim?',
    'Se pudéssemos acordar amanhã em qualquer lugar do mundo, onde era?'
  ]),

  -- Proust: o questionário de 1890 (domínio público), traduzido e adaptado a "tu". Ficam de fora,
  -- por bom gosto, "como gostarias de morrer", "as figuras históricas que mais desprezas", "o feito
  -- militar" e "a reforma".
  ('proust', 600, array[
    'Qual é o principal traço do teu carácter?',
    'Que qualidade mais admiras numa pessoa?',
    'O que mais aprecias nos teus amigos?',
    'Qual é o teu principal defeito?',
    'Qual é a tua ocupação preferida?',
    'Qual é o teu sonho de felicidade?',
    'Qual seria a tua maior infelicidade?',
    'O que gostarias de ser?',
    'Em que país gostarias de viver?',
    'Qual é a tua cor preferida?',
    'Qual é a tua flor preferida?',
    'Qual é o teu pássaro preferido?',
    'Quais são os teus autores preferidos em prosa?',
    'Quais são os teus poetas preferidos?',
    'Quais são os teus heróis ou heroínas na ficção?',
    'Quais são os teus compositores preferidos?',
    'Quais são os teus pintores preferidos?',
    'Quem são os teus heróis na vida real?',
    'Que figuras da história mais admiras?',
    'Quais são os teus nomes preferidos?',
    'O que detestas acima de tudo?',
    'Que dom da natureza gostarias de ter?',
    'Qual é o teu estado de espírito neste momento?',
    'Que erros te inspiram mais indulgência?',
    'Quais são a tua comida e a tua bebida preferidas?',
    'Qual é o teu lema?'
  ]),

  -- Pergunta de hoje: a posição n sai no dia 21/12/2026 + (n - 1). Datas marcadas: a 5 é o Natal
  -- (25/12), a 11 o último dia do ano, a 12 o ano novo (01/01/2027) e a 56 o Dia dos Namorados
  -- (14/02/2027). Mudar a ordem muda os dias.
  ('daily', 7000, array[
    'O que te fez sorrir hoje?',                                      -- 21/12
    'Qual foi a melhor parte do teu dia?',
    'Que cheiro te leva logo para a infância?',
    'O que te apetecia mesmo jantar hoje?',
    'Qual é a tua recordação de Natal preferida?',                    -- 25/12
    'Que canção não te sai da cabeça esta semana?',
    'Que pequeno luxo te sabe sempre bem?',
    'O que despertou a tua curiosidade hoje?',
    'Qual foi a última coisa que te fez rir à gargalhada?',
    'Que filme vias outra vez esta noite?',
    'O que levas de melhor deste ano que acaba?',                     -- 31/12
    'Que desejo tens para nós neste ano novo?',                       -- 01/01
    'Qual é o teu sítio preferido cá em casa?',
    'Que palavra descreve o teu dia de hoje?',
    'Chá, café ou chocolate quente: o que te apetece agora?',
    'Que elogio recebeste e nunca esqueceste?',
    'O que gostavas de fazer no próximo dia livre?',
    'Que sobremesa nunca recusas?',
    'Qual foi o melhor presente que já recebeste?',
    'Que série ou livro te anda a fazer companhia?',
    'O que te ajuda a descansar depois de um dia cheio?',             -- 10/01
    'Que som te acalma?',
    'Qual é a tua estação do ano preferida e porquê?',
    'Que coisa pequena te deixou feliz esta semana?',
    'O que querias ser quando eras criança?',
    'Que talento escondido tens?',
    'Qual é o teu pequeno-almoço ideal?',
    'Que pessoa te apetecia abraçar hoje?',
    'Que lugar te vem à cabeça quando pensas em férias?',
    'O que te deu mais trabalho hoje?',
    'Que brincadeira de infância repetias hoje?',                     -- 20/01
    'Manhã, tarde ou noite: quando te sentes melhor?',
    'Que comida te lembra alguém de quem gostas?',
    'O que te apetece fazer no próximo fim de semana?',
    'Qual foi a última fotografia que tiraste e porquê?',
    'Que aplicação do telemóvel usas mais do que gostavas?',
    'Que mensagem gostavas de receber hoje?',
    'O que agradeces hoje?',
    'Qual é a tua palavra preferida?',
    'Que jogo te apetecia jogar comigo esta noite?',
    'O que te sabe melhor fazer num dia de chuva?',                   -- 30/01
    'Que notícia boa tiveste nos últimos dias?',
    'Que coisa nova aprendeste há pouco tempo?',
    'Que petisco pedias agora mesmo?',
    'Qual foi o momento mais calmo do teu dia?',
    'Que roupa te faz sentir mais tu?',
    'Que passeio curto te apetecia dar hoje?',
    'O que te tira logo o mau humor?',
    'De que hábito teu mais gostas?',
    'Que personagem de ficção convidavas para jantar?',
    'O que tens andado a adiar e gostavas de despachar?',             -- 09/02
    'Que objeto teu tem mais história?',
    'Qual é o teu cantinho preferido ao ar livre?',
    'Que frase te fez bem ouvir ultimamente?',
    'Que sabor de gelado serias hoje?',
    'De que mais gostas em nós neste Dia dos Namorados?',              -- 14/02
    'Que pequeno plano fazíamos esta semana, só os dois?',
    'Qual foi a melhor surpresa deste mês?',
    'O que te dá energia logo de manhã?',
    'Que desejo pedias agora a uma estrela cadente?'                  -- 18/02
  ])

) as b (deck, base, bodies)
cross join lateral unnest(b.bodies) with ordinality as t (body, n)
on conflict (id) do nothing;
