# Perguntas às cegas — publicar perguntas novas

Guia para o Roberto. As perguntas dos baralhos e a "pergunta de hoje" vivem na tabela `questions`
do Supabase e são iguais para todos os casais. Publicar uma pergunta nova não precisa de uma versão
nova da app: escreve-se no painel e aparece a toda a gente.

As perguntas de arranque (75 dos baralhos, 26 de Proust e 60 dias de "pergunta de hoje", de
21/12/2026 a 18/02/2027) estão em `supabase/migrations/20261218000200_questions_seed.sql`.
**A partir de 19/02/2027 não há pergunta de hoje** enquanto não publicares mais.

## Publicar uma pergunta

1. Abre o painel do Supabase → projeto da app → **Table Editor** → tabela **`questions`**.
2. Carrega em **Insert** → **Insert row**.
3. Preenche só estes campos:

| Campo | O que pôr |
|---|---|
| `deck` | O baralho (ver a lista abaixo), em minúsculas, tal e qual. |
| `body` | O texto da pergunta, até 300 caracteres. Curto, por "tu", a acabar em `?`. |
| `position` | A ordem dentro do baralho. Usa o número a seguir ao último (os baralhos de arranque acabam em 15, Proust em 26, a pergunta de hoje em 60). |
| `publish_on` | Vazio para aparecer logo. Para a "pergunta de hoje", o dia em que sai, no formato `AAAA-MM-DD` (ex.: `2027-02-19`). |

4. Deixa os outros como estão: `id`, `active` e `created_at` preenchem-se sozinhos; `space_id` e
   `author_id` ficam **vazios** (NULL) — só as perguntas dos casais os usam.
5. **Save**.

### Valores de `deck`

| `deck` | Nome na app |
|---|---|
| `fun` | Divertidas |
| `romantic` | Românticas |
| `deep` | Profundas |
| `future` | Futuro |
| `travel` | Viagens |
| `proust` | Proust |
| `daily` | Pergunta de hoje (nos dias seguintes passa para "Perguntas de outros dias") |
| `custom` | As nossas — **não usar no painel**: são as perguntas que cada casal escreve na app. |

## Quando aparece

- **Sem `publish_on`:** logo, a todos, da próxima vez que abrirem as Perguntas.
- **Com `publish_on`:** no dia indicado. Conta a **data local de cada telemóvel**: a pergunta de
  dia 19 aparece à meia-noite de dia 19 em Lisboa, e à meia-noite de dia 19 em Auckland para quem
  lá estiver.
- **Pergunta de hoje:** uma por dia. Usa sempre `deck = daily` com `publish_on`, e não repitas datas
  (com duas no mesmo dia, a app só destaca uma).

## Corrigir, tirar

- **Corrigir um texto:** edita o `body` na própria linha. Todos passam a ver o texto novo, também
  quem já respondeu. Por isso corrige gralhas à vontade, mas não mudes o sentido de uma pergunta que
  já tem respostas: publica antes uma nova.
- **Tirar uma pergunta:** põe `active = false`. **Nunca apagues a linha.** A pergunta sai dos
  baralhos, e quem já lhe respondeu continua a ver as respostas em "Respondidas". (Se a pergunta
  tiver respostas, o Supabase nem deixa apagar.)
- **Voltar a pôr:** `active = true`.
- **Não mexas nas linhas `custom`** (as que têm `space_id` preenchido): são dos casais.

Os espaços a mais no início e no fim do texto são tirados sozinhos ao guardar.

## Publicar um lote de uma vez

No painel → **SQL Editor** → cola, ajusta e carrega em **Run**. Exemplo com três perguntas de hoje
e uma nova no baralho Viagens:

```sql
insert into questions (deck, body, position, publish_on) values
  ('daily',  'Que cheiro te lembra as férias?',           61, '2027-02-19'),
  ('daily',  'O que te apetecia fazer agora, sem pressa?', 62, '2027-02-20'),
  ('daily',  'Que música punhas a tocar neste momento?',   63, '2027-02-21'),
  ('travel', 'Que comboio apanhavas comigo, só pela viagem?', 16, null);
```

Para ver o que já está agendado e até quando:

```sql
select publish_on, body from questions
where deck = 'daily' and active
order by publish_on desc
limit 10;
```

## Pedir ao Claude um lote novo de "pergunta de hoje"

Numa sessão do Claude Code neste repositório, pede por exemplo:

> Escreve 60 perguntas de hoje novas para as Perguntas às cegas, a começar em 19/02/2027, no mesmo
> tom das que estão em `supabase/migrations/20261218000200_questions_seed.sql`, sem repetir
> nenhuma. Dá-me o `insert` pronto para colar no SQL Editor do Supabase, com `position` a
> continuar em 61.

Diz-lhe as datas que queres marcadas (aniversários, Páscoa, dia em que se conheceram…). Lê as
perguntas antes de as colar: são para ti e para a Marina, e para os outros casais.
