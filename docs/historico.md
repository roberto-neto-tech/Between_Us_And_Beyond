# Histórico e decisões

Construída entre 3 e 5 de novembro de 2026 a partir do Excel `Caminho_Santiago_Plan_2026.xlsx`
(protegido por palavra-passe, que o Roberto conhece).

## O que a app faz (por separador)

- **Nós (início)** — moldura de fotos (passa a cada 6 s, toque abre o visualizador), dias juntos
  desde 12/11/2025 e contagem para o próximo "mêsversário"/aniversário de namoro, contagem para os
  anos (Marina 19/03, Roberto 20/04, com animação no dia), aviso de surpresas por abrir, atalhos
  (Diário, Caminhos, Momentos), músicas, recordação ao acaso.
- **Diário** — particularidades diárias de cada um, em letra manuscrita, pesquisa.
- **Cartas** — quadro livre com cartas posicionáveis (cor, tipo de canto, tamanho de letra, Morse
  com botão para decifrar). Modo "Arrumar" para arrastar/redimensionar.
- **Notas** — post-its em grupos de cores, posicionáveis, marcar feito; notas privadas (🔒) e
  revelação como surpresa embrulhada (🎁).
- **Momentos** — restaurantes, viagens, etc., com fotos e mapa.
- **Mais** → Caminho (vários caminhos, cada um com dias, preparação, rotas, custos, notas, ícone
  ou imagem própria), Álbuns, Mochila (listas por viagem, estados Falta/Separado/Na mochila),
  Objetivos (por ano e pessoa), Perguntas (Proust e Romântico), Definições.
- **Definições** — quem sou eu (guardado na conta), aparência, instalar no ecrã principal,
  como partilhar com a Marina, rever a apresentação.

## Decisões

- Artifact do claude.ai em vez de app nativa: funciona em iOS e Android pelo navegador e
  "Adicionar ao ecrã principal", sem lojas.
- Dados partilhados na `db` do Artifact; a Marina tem de ser convidada como **Editor** e entrar
  com a sua conta Claude. Link público deve ficar desligado.
- Separadores na barra limitados a 6; o resto no menu Mais.
- Fotos do início em 4:3, recortadas pelo utilizador ao carregar; guarda-se também o original.

## Limitações conhecidas (e porquê)

- **Capas/títulos de música automáticos**: impossível no Artifact (CSP bloqueia pedidos e imagens
  de YouTube/Spotify). Alternativas feitas: colar a mensagem partilhada (preenche título/artista),
  colar ou carregar imagem da capa, capa gerada com o nome.
- **Notificações push** e **link próprio**: não disponíveis no Artifact.
- Ambos resolvem-se se um dia a app migrar para alojamento próprio (ver `migracao.md`).
