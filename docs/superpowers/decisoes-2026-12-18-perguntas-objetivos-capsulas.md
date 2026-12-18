# Decisões tomadas durante a implementação (perguntas, objetivos, cápsulas)

Registo das decisões tomadas em nome do Roberto durante a execução do plano, com o custo se estiverem erradas, e dos pequenos pontos deixados para depois.

## Decisões

- **F1** Ruling: `reject_closed_space` só em `before insert or update` e só quando `current_user = 'authenticated'` (as funções `security definer`, as FK e a limpeza passam); nada em `delete` (as RLS `space_id = my_space()` já barram) — sem isto o segundo a sair, `ON DELETE SET NULL` e `daily_cleanup` falham com `space_closed` — custo se errado: não se consegue sair/apagar conta, o teste `limpeza_*` rebenta.
- **F2** Ruling: manter NO ACTION como no Rulings do plano (mesmo efeito de bloquear apagar pergunta com respostas, verificado no fim da instrução) — `restrict` falharia ao apagar espaços em cascata — custo se errado: limpeza diária falha; registar o desvio na migração.
- **F3** Ruling: `text_too_long` passa a mensagem sem número ("Texto demasiado longo para este campo.") e `empty_title`/`title_too_long` ganham chaves próprias sem "momento" para cápsulas, ou mensagens neutras — os limites reais são 1000/5000 e não 2000 — custo se errado: mensagem enganadora ao utilizador.
- **F4** Ruling: remover os dois testes de `copia.test.ts` (passam sem código novo) e substituí-los por um teste SQL que `export_my_data()` tem as chaves novas (já nas Tasks 1/7/10) — a cópia é passagem direta — custo se errado: falsa cobertura.
- **F5** Ruling: o ecrã Capsula mostra "Apagar" (com confirmação) a quem escreveu enquanto `abertaEm == null`, e a Task 13 ganha o teste `apagar_pronta_por_abrir` — spec 5.4 e Ruling do plano — custo se errado: autor não consegue apagar uma carta que ninguém abriu.
- **F6** Ruling: o trigger `goals_before_save` também em insert: `done_by := case when done_at is not null then auth.uid() end`, com teste de insert com `done_by` alheio — anti-objetivo de atribuição falsa — custo se errado: "cumprido por" forjável.
- **F7** Ruling: `update_capsule` só valida o intervalo da data quando `p_open_on` muda — spec 5.7 (editar até ficar pronta para quem recebe) — custo se errado: autor atrás/à frente do fuso não consegue corrigir o título e recebe `open_date_out_of_range`.
- **F8** Ruling: a rota `/nos/perguntas/[id]` cai para `RespostaPergunta` (pergunta + minha + par) quando o id não está em `perguntas()`, só leitura se `ativa: false` — spec 5.2 "Respondidas" — custo se errado: toque em Respondidas ou aviso abre ecrã vazio.
- **F9** Ruling: ordem em Nós: cabeçalho → próxima contagem → pergunta de hoje → "Para os dois"; Objetivos só mostra "x de y" com `y > 0` — spec 5.1 — custo se errado: só estética.
- **F10** Ruling: `proximaData` anual devolve `c.dia` se `c.dia >= hoje`; só depois a ocorrência anual seguinte, com teste — spec 5.3 — custo se errado: contagem anual de 2030 mostrada para 2027.
- **F11** Ruling: um só ponto `private.publish_cutoff() = (now() at time zone 'utc')::date + 1` usado pela política e por `question_visible` — evita desvio — custo se errado: política e função divergem (nit).
- **F12** Ruling: `servico_le` assere a contagem (`>= 0` com linha inserida) e `servico_chama` renomeia-se `servico_so_service_role` com caso positivo como `service_role` — testes devem afirmar algo — custo se errado: falsa confiança nas permissões.
- Ruling: Task1 minors 1 (partner_updated_at only after I answer) and 2 (trim custom body in DB via before-insert normalisation) folded into Task 2 dispatch as edits to 20261218000100 (not yet applied remotely) — cheap privacy/robustness — cost if wrong: one extra small diff.
- Ruling: minors 3,4 accepted as is.
- Ruling: Objetivos row in "Para os dois" always shows (counts only when total > 0) — it is the only way in to create the first goal; F9 meant the counts — cost if wrong: one extra row.
- Ruling: extra "Contagens" row in "Para os dois" when no countdown card exists — otherwise the first countdown can't be created — cost: a 4th row vs the spec's 3.
- Ruling: no emoji inside Text (visual rule letra-icone); "É hoje ❤" / "Fazem hoje {anos} ❤" must drop the ❤ (use "É hoje!" / "Fazem hoje {anos}") — fix in Task 9 fix round — cost: less warmth in copy.
- Ruling: recipient_id becomes nullable, on delete set null (spec §5.6 "as cápsulas que o par me escreveu são dele e ficam com ele" is binding over the brief); editable/ready null-safe; apagar_conta assertion inverted — cost if wrong: orphaned letters kept in the author's export/closed space (that is intended).
- Ruling: also fix minors 2 (update/delete require space_id = my_space()) and 3 (leave clears the leaver's own pending capsule_ready) in the same round — cheap and consistent with the read-only archived space.
- Ruling: capsule with destinatarioId null — author may still Apagar (F5 + server allow it; the letter is theirs); Editar stays hidden — fix in Task 13 fix round — cost: none.
- Ruling: "Abrir" stays available in a closed space — the recipient reading a letter written to them is a read, not an edit — cost if wrong: one opened_at write in a closed space.
- Ruling: closed space read-only wins over "author may delete when recipient gone" — consistent with every other section; the destinatarioId term is removed so the rule only depends on fechado/abertaEm — cost: author of a frozen capsule in a closed space can't delete it (it leaves with them in their export anyway).
- Ruling: also fix minors 1 (label uses !editavel), 2 (Convite copy), 3 (comment on dismissTo), 4 (capsulas_* keys) in the same round.
- Ruling: Anterior (read-only previous space) does not get the new sections in this build — not in the plan; data is kept and reachable via api — cost: after joining a new space, old answers/goals/capsules not viewable in-app until a later build.

## Pontos pequenos deixados para depois

- Task 9: minor (deferred): Nós countdown card pressable without target (Nos.tsx:106)
- Task 9: minor (deferred): screens import each other (Vazio/ErroCarregar/Nota/SemEditor → ./comum)
- Task 9: minor (deferred): Objetivos diaDe duplicates lib/datas
- Task 9: minor (deferred): shared ocupado ref drops taps on other goals silently
- Task 9: minor (deferred): Contagens apagarInicial unused
- Task 9: minor (deferred): momentos/editar params may be string[]
- Task 9: minor (deferred): app/dev/ecra.tsx ~540 lines
- Task 9: minor (deferred): plan line 314 and spec still say "É hoje ❤" — docs only
- Task 10: minor (deferred): three test blocks wipe time_capsules instead of scoping counts per user
- Task 10: minor (deferred): author account deleted without leaving → pending capsule_ready for a vanished capsule (≈1 min window); carried to Task 11
- Task 11: minor (deferred): textos.ts capsule_opened duplicates partner_answered pronoun block
- Task 11: minor (deferred): send-notifications failure branch untested; create_reminders throw skips capsules for that run
- Task 12: minor (deferred): demo 10-year limit on 29 Feb differs from Postgres; demo test date constant uncommented; title error keys in two places of pt.ts
- Task 13: minor (deferred): Vazio imported from Objetivos.tsx (screens depend on each other)
- Task 13: minor (deferred): SemEditor carries objetivos_fechar label; full visual run not repeated after fix round (216 pages only) — rerun at final review
- Task 14: minor (deferred): textos-pt notes-en at 3975/4000 — recheck when real codes/phone replace placeholders

## Decididas pelo Roberto (18/12/2026)

- Espaço anterior (só de leitura) sem as respostas, objetivos, contagens e cápsulas: fica para uma próxima versão.
- Cápsulas do tempo declaradas como mensagens nas etiquetas de privacidade (Apple: Emails or Text Messages; Google: Outras mensagens na app).
- Manter nas notas para a revisão da Apple a oferta de a conta do par escrever uma cápsula para o dia seguinte.
