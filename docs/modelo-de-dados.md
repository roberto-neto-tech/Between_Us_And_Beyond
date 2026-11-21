# Modelo de dados

Base de dados do Artifact (coleções e documentos, estilo Firestore). Todas as coleções na raiz
são partilhadas entre o Roberto e a Marina. Campos `updatedAt` (ISO) e `updatedBy`
("roberto"|"marina") existem na maioria dos documentos.

Imagens: guardadas como *assets* do Artifact; os documentos guardam só o `id` (32 hex) e a página
mostra-as em `/_blob/<id>`.

| Coleção | id do documento | Campos principais |
|---|---|---|
| `diario` | data `AAAA-MM-DD` | `date`, `roberto`, `marina` (texto de cada um) |
| `caminhos` | slug ou id gerado | `nome`, `percurso`, `inicio`, `fim`, `icone` (emoji), `corIcone`, `imagem` (asset), `usarFoto`, `mochila` (nome da lista), `preparacao`, `notas` (texto rico), `comida`, `outros`, `rotas[]` |
| `caminho` | id | um **dia** de um caminho: `viagem` (id do caminho), `ordem`, `dia`, `data`, `rota`, `km`, `palavra`, `frase`, `estadia`, `pequenoAlmoco`, `custo`, `detalhe`/`plano` (texto rico), `memoria`, `fotos[]` |
| `momentos` | id | `titulo`, `categoria`, `data`, `local`, `pais`, `companhia`, `texto`, `mapa` (URL), `fotos[]`, `autor` |
| `fotos` | id do asset recortado | `asset` (recorte 4:3 para o início), `original` (foto inteira), `album`, `criado`, `quem` |
| `musicas` | id | `link`, `plataforma` (`spotify`/`youtube`/`outro`), `titulo`, `artista`, `nota`, `capa` (asset), `quem`, `data`, `criado` |
| `cartas` | id | `x`,`y`,`w`,`h`,`z` (posição no quadro), `cor`, `canto`, `fonte` (`p`/`m`/`g`), `morse` (bool), `de` (`roberto`/`marina`/`ambos`), `data`, `texto` |
| `notas` | id | post-its partilhados: `texto`, `grupo` (id), `feito`, `x`,`y`,`w`,`h`,`z`, `autor`; surpresas: `surpresa`, `de`, `vista`, `vistaEm`, `reveladaEm` |
| `notasGrupos` | id | `nome`, `cor` (chave de `NOTA_CORES`), `ordem` |
| `mochila` | id | `viagem` (nome da lista), `ordem`, `nome`, `categoria`, `nota`, `preco`, `estado` (`falta`/`separado`/`mochila`) |
| `objetivos` | id | `texto`, `ano`, `quem`, `feito`, `dataConclusao`, `obs`, `criado` |
| `perguntas` | `pNN` (Proust) / `rNN` (Romântico) | `grupo`, `secao`, `ordem`, `q`, `marina`, `roberto` |
| `config` | `inicio` | `album` (álbum a passar na moldura, vazio = todos), `incluirOutras` (bool) |

## Privado (só a conta de cada um)

| Caminho | Conteúdo |
|---|---|
| `data/users/<id>/perfil` | `{eu: "roberto"|"marina"}` — quem é esta conta |
| `data/users/<id>/privado/notas/<nota>` | notas privadas (mesmos campos de `notas`) até serem reveladas |

Revelar uma surpresa = copiar o documento para `notas` com `surpresa: true, de, vista: false` e
apagar o privado.

## Texto rico (planos, preparação, notas do caminho)

Formato simples interpretado por `richText()`:

- `## Título` → subtítulo
- `- Chave — texto` → linha de lista com a chave a negrito (antes de " — ")
- `> texto` → dica destacada
- linha normal → parágrafo
