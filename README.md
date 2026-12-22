# Gap Analysis

Gerenciador de requisitos e ferramenta de *gap analysis* entre projetos de especificação.
HTML + CSS + JavaScript puro — sem build, sem servidor. Basta abrir `index.html` no navegador.

## Telas

| Tela | Rota | O que faz |
|---|---|---|
| **Projetos** | `#/` | Lista todos os projetos com cobertura (%), gap e cobertura por jornada. Criar, editar, duplicar e excluir. |
| **Projeto** | `#/projeto/:id` | Aloca requisitos da biblioteca no projeto, escolhendo em quais jornadas cada um se aplica. Visão **Lista** (abas *Gap*, *Alocados*, *Todos*; agrupada por bloco), **Árvore** (projeto no topo → jornadas → **blocos** com progresso, que se abrem até os requisitos; gap tracejado) ou **Blocos** (mapa bloco × jornada com o que falta em cada um). Cada projeto tem seu **ramo**: gap e cobertura consideram os requisitos desse ramo e os gerais. **Editar em lote** (tecla `E`): matriz requisito × jornada para marcar o que entra e o que sai, com prévia das mudanças e “desfazer”. |
| **Especificação funcional** | `#/projeto/:id/especificacao` | Documento do projeto para enviar à TI, organizado **por bloco**: capa (ramo, versão, data, autor), sumário, visão geral com mapa bloco × jornada, convenções e um capítulo por bloco com as jornadas em que aparece, o ramo e cada requisito com a descrição completa (formatação preservada). Anexos opcionais: pendências do escopo e matriz de rastreabilidade requisito × jornada. Sai em **PDF** (imprimir), **Word (.doc)** ou **HTML**. Botão *Especificação* no projeto. Cada bloco traz também os **produtos afetados**. |
| **Biblioteca de requisitos** | `#/requisitos` | Todos os requisitos, organizados por jornada (Cotação, Proposta, Apólice, Endosso, Renovação, Impressão, Outros). Busca, filtro “sem projeto” e ordenação. |
| **Ajustar importação** | `#/importacao/:lote` | Abre depois de *Importar requisitos*. **Particularidades do arquivo**: cada jornada, bloco ou ramo do arquivo que não existe aqui, com quantos requisitos o usam, e a decisão *Criar aqui*, *usar um existente* ou *Não usar*, aplicada a todos de uma vez. **Requisitos importados**: seleção e ajuste em lote de bloco, jornadas, ramos, sistema core e cotador. *Concluir importação* tira a marca de importado. |
| **Requisito** | `#/requisito/:id` | Cadastro/edição: nome, **bloco** (lista suspensa com busca; *Novo bloco* ao lado cria um sem sair do cadastro), jornada (uma ou mais), descrição longa, projetos em que está alocado, data da última alteração e **histórico** com o que mudou (inclusive diff linha a linha da descrição). **Duplicar** abre uma cópia preenchida para ajustar antes de salvar. A descrição tem **editor com formatação** (veja abaixo). Marcação **Existe no sistema core** (Sim / Não / não informado), com filtro e coluna na biblioteca, e presente no Excel, no CSV e na especificação. No projeto, o painel **Desenvolvimento** mostra, dos requisitos alocados, quantos são *a desenvolver*, quantos *existem no core* e quantos *não foram avaliados*, e ao lado quantos são *a desenvolver no cotador* e quantos *existem no cotador*; clique num indicador para filtrar a lista e mude a marcação direto na coluna *Sistema core*. Os **filtros** ficam num painel recolhido (botão *Filtros*); recolhido, ele mostra só os filtros ativos, cada um com × para tirar. Na visão **Árvore**, *Exportar árvore (HTML)* gera um organograma completo — projeto → jornadas → blocos → requisitos, tudo aberto e ligado por linhas — num arquivo que abre em qualquer navegador, com zoom, “Ajustar à tela”, arrastar para navegar e imprimir. |
| **Reunião** | `#/projeto/:id/reuniao` | Lista ágil para conduzir a reunião com negócio e TI (feita para compartilhar a tela no Teams): os requisitos alocados que ainda não estão **Completos**, com letra grande. A lista vem **separada por bloco** (clique no cabeçalho para recolher; *Recolher/Abrir todos os blocos*) e tem **filtros** por status, bloco, jornada, sistema core e cotador. A **estrela** coloca o requisito na **pauta** do dia; o seletor alterna entre *Pauta da reunião*, *Todos pendentes* e *Backlog*. O status muda com um clique. Clicar num requisito abre um **resumo** (status, bloco, jornadas, core, cotador, descrição) com os **comentários** — a data e a hora entram sozinhas — e os botões *Anterior/Próximo*, *Pôr na pauta* e *Mover para backlog*. *Tela de apresentação* esconde o menu lateral. Botão *Reunião* no projeto. |
| **Prioridades** | `#/projeto/:id/prioridades` | Cada projeto cria a **sua** lista de prioridades (Prioridade 1, 2, 3, Alta/Média/Baixa, MVP… ou o nome que quiser), com cor e ordem de importância. Um quadro mostra os requisitos alocados por prioridade: **arraste** um cartão para outra coluna ou clique na etiqueta. A prioridade fica só no projeto — a biblioteca não muda. Na lista do projeto há a coluna e o filtro **Prioridade** e *Definir prioridade* em lote; no modo Reunião ela também aparece e muda com um clique. Excluir uma prioridade deixa os requisitos dela sem prioridade. |
| **Dependências** | `#/projeto/:id/dependencias` | Diz que um requisito **depende de outro** para ser desenvolvido (o pré-requisito vem antes), só dentro do projeto. Escolha o requisito e de qual ele depende (listas com busca); ciclos — mesmo indiretos — são bloqueados. Mostra as dependências de cada requisito (com × para remover), a **ordem de desenvolvimento** em etapas e **pontos de atenção** com correção em um clique: pré-requisito com prioridade menor que quem depende dele, ou pré-requisito no backlog. Na lista do projeto e na reunião aparecem as marcas *depende de N* / *necessário p/ N*; Excel e especificação trazem prioridade, *Depende de* e *Necessário para*. Tirar um requisito do projeto remove as dependências dele. |
| **Status executivo** | `#/projeto/:id/status` | Três slides montados com os números do projeto: visão geral (escopo, especificados, a desenvolver, já no core, cobertura por jornada), onde está o desenvolvimento (por bloco) e pendências com próximos passos. Baixa em **PowerPoint (.pptx)** com formas editáveis ou imprime em **PDF**. Cores: verde escuro, verde, vermelho e branco. |
| **Contratação** | `#/projeto/:id/contratacao` | Apresentação de **três slides** para pedir à liderança a contratação do que falta: por que contratar (requisitos sem sistema, por jornada), impactos de não contratar e proposta com a decisão pedida. O escopo vem do projeto; investimento, custo mensal, prazo, horas manuais e ganho são informados na tela (em branco = não aparece). Calcula o ganho líquido e o retorno. Sai em **PowerPoint (.pptx)** editável ou **PDF**. |
| **Aprender** | `#/aprender` | Trilha de tutoriais em vídeo, do começo ao fim de cada tarefa, com o passo a passo ao lado (clique num passo para pular para ele no vídeo). Oito tutoriais: criar um requisito, criar um projeto, alocar requisitos, marcar o que existe no sistema core, ler a árvore e o mapa de blocos, gerar a especificação e o Excel, conduzir a reunião (status, pauta, comentários e backlog) e trabalhar em equipe. Os vídeos ficam em `tutoriais/` e são gravados por `node tools/tutoriais/gravar.js <id|todos>` (Playwright + ffmpeg); no arquivo único, abrem a partir do site publicado. |
| **Manual** | `#/manual` | Manual completo dentro da ferramenta (botão **Manual** no topo e em *Ajuda* na barra lateral): um assunto por função, com índice, busca e *Abrir/Fechar tudo*. Os assuntos que mudaram na versão atual ganham o selo **Novo nesta versão**, e o botão mostra um ponto até a pessoa abrir. `#/manual?secao=<id>` abre direto num assunto. |
| **Histórico de alterações** | `#/manual/historico` | Tudo o que mudou na ferramenta, versão por versão (novidades, melhorias e correções), cada item com o link para o trecho do Manual. O mesmo conteúdo está em [`CHANGELOG.md`](CHANGELOG.md). |
| **Configurações** | `#/configuracoes` | Listas da ferramenta (valem para todos os projetos): **jornadas**, **blocos** e **ramos** — adicionar, renomear, reordenar, mudar a cor e excluir. Uma jornada só pode ser excluída quando nenhum requisito a usa. |
| **Comparar projetos** | `#/comparar` | Projeto A × B: em ambos, só em A, só em B e o que está na biblioteca mas fora dos dois. Similaridade, jornadas divergentes, filtro por jornada, alocação rápida e exportação CSV. |

### Exportar para Excel (.xlsx)

- **No projeto**, botão *Excel* (ou menu ⋯ › *Exportar para Excel*). A planilha tem 8 abas:
  **Resumo** (dados do projeto, indicadores, status dos requisitos, backlog, cobertura por jornada, legenda),
  **Requisitos** (um por linha, com existe no core/cotador, status no projeto, alocação e colunas
  Alocado/Gap/Backlog por jornada), **Alocação por jornada** (formato longo, bom para tabela dinâmica),
  **Mapa de blocos** (bloco × jornada, feito/total colorido), **Pendências**, **Backlog** (o que fica para um
  segundo momento), **Produtos** (produto × bloco) e **Descrições** (texto completo, agrupado por bloco).
- **Em Projetos**, botão *Exportar Excel*: todos os projetos (cobertura por jornada em %), alocação de todos,
  a biblioteca completa e os produtos.
- Toda aba de lista tem **filtro** no cabeçalho e cabeçalho **congelado**. As cores seguem o app: verde =
  alocado/completo, âmbar = gap/parcial, cinza = não se aplica. O arquivo é gerado no navegador, sem internet.

## Status, cotador, comentários e backlog

- **Jornada** (antes "tipo do requisito"): a lista é configurável em Configurações, como blocos e ramos.
- **Existe no cotador**: Sim / Não / não informado, igual ao *Existe no sistema core* — no cadastro, na
  biblioteca (coluna e filtro), no Excel, no CSV e na especificação.
- **Status do requisito — por projeto**: *Em definição → Em aprovação → Revisão apontada por TI → Completo*.
  O status fica na **alocação**, não na biblioteca: cada projeto valida o requisito de novo. Um requisito pode
  estar *Completo* num projeto e *Em definição* em outro. Todo requisito alocado começa *Em definição* (também na
  cópia de um projeto). Muda direto nas listas do projeto e no modo reunião (clique na etiqueta). No requisito, o
  card **Projetos e status** mostra (e muda) o status em cada projeto. Fica no histórico, com o nome do projeto.
  Dados antigos (status no requisito) são migrados: cada alocação herda o status que o requisito tinha.
- **Na lista do projeto** há a coluna **Cotador**, no mesmo estilo do *Sistema core*: **No cotador** (verde) ou **A desenvolver (cotador)** (laranja) — e o core mostra **No core** ou **A desenvolver (core)**; clique na etiqueta para mudar e o
  filtro *Cotador*. O botão **Novo requisito** cadastra o requisito na biblioteca e já o aloca no projeto, nas
  jornadas marcadas.
- **No projeto**, o painel **Requisitos por status** mostra, dos alocados, quantos há em cada status (clique
  para filtrar a lista) — é onde focar a escrita. A lista tem a coluna e o filtro *Status* (deste projeto).
- **Comentários**: cada requisito tem uma seção de comentários (só texto), com autor, **data e hora
  automáticas** e, quando feitos no modo reunião, a marca *Reunião · projeto*.
- **Backlog**: *Backlog* na linha do requisito alocado (ou em lote) — ele **continua no projeto e não vira
  gap**, mas sai da entrega atual e vai para a aba **Backlog**. Fica fora do painel Desenvolvimento, do status
  e dos "a desenvolver"; aparece marcado como **BACKLOG — segundo momento** no Excel (aba própria), no CSV, na
  especificação (capítulo próprio) e no status executivo.

## Trabalho em equipe (SharePoint)

A equipe usa uma **pasta** do SharePoint, sincronizada no computador de cada um pelo OneDrive.
**Cada computador grava só o seu próprio arquivo** nessa pasta (`gap-analysis-equipe--<nome>-<id>.json`)
e lê os arquivos de todos.

Por quê: quando duas pessoas gravavam o **mesmo** arquivo com segundos de diferença, o OneDrive não conseguia
juntar e criava uma cópia com o nome do computador (`gap-analysis-equipe-NOTEBOOK.json`); o que ia para a cópia
ficava de fora. Com um arquivo por computador, cada arquivo tem um único dono e o OneDrive nunca entra em conflito.

1. No SharePoint, abra a pasta da equipe e clique em **Sincronizar** (ou **Adicionar atalho a Meus arquivos**).
2. No Gap Analysis, barra lateral › **Conectar pasta da equipe**. Informe seu nome (vai para o histórico).
3. Clique em **Escolher a pasta** e selecione a pasta da equipe (todos escolhem a mesma). Se a pasta estiver vazia,
   dá para levar os dados que você já tem.
4. Quando o navegador pedir, escolha **Permitir** para editar a pasta.

Funciona no **Edge** ou no **Chrome** do computador (File System Access API). O app grava ~1 s após cada
alteração e lê os arquivos dos colegas a cada 15 s e ao voltar para a aba (só os que mudaram). A mescla é por
item (cada requisito, projeto, ramo, bloco e jornada):

- cada arquivo diz quando cada item foi alterado (`rev`); vale a versão mais recente. Se duas pessoas mudaram o
  mesmo requisito desde a última sincronização, fica a mais recente, com aviso, e o histórico das duas é mantido;
- apagar deixa uma marca (`apagados`) que vale para todos; um arquivo que ainda está baixando, veio vazio ou
  sumiu **nunca apaga nada**;
- a ordem das listas (ramos, blocos, jornadas) também é sincronizada; se duas pessoas criam requisitos ao mesmo
  tempo, os códigos `REQ-###` são ajustados para não repetir;
- **vindo do arquivo único** (até a v1.5): quem estava conectado vê o aviso para escolher a pasta. O arquivo antigo
  e as cópias em conflito do OneDrive que estiverem na pasta são lidos (vale a data de alteração de cada item), e
  o que estava guardado no computador continua;
- ao **desconectar**, você volta aos dados pessoais deste computador; os arquivos continuam na pasta.

Testes (várias pessoas gravando ao mesmo tempo, arquivo antigo e cópias em conflito):

```
node tests/equipe-pasta.test.js
```

## Manual e histórico de alterações

O texto do Manual e o histórico de versões ficam num só lugar: `assets/js/manual.js`. A cada versão nova:

1. acrescente a versão no **início** de `HISTORICO` (número, data, título e itens — `novo`, `melhoria` ou `correcao`, com a `secao` do Manual que explica a função);
2. atualize o texto das seções do Manual (`SECOES`) — as citadas na última versão ganham o selo *Novo nesta versão*;
3. gere o `CHANGELOG.md` e o arquivo único:

```
node tools/gerar-changelog.js
python3 tools/build-single.py
```

## Versão em arquivo único

`dist/gap-analysis.html` é o app inteiro num só arquivo (CSS, JS e fontes embutidos), para mandar por
e-mail ou abrir sem os demais arquivos. No site publicado, o botão **Baixar para usar offline** (no topo, à
direita) baixa esse arquivo. Os dados ficam no navegador de cada um: para levá-los ao arquivo baixado, use
*Exportar backup* no site e *Importar backup* no arquivo. Depois de alterar o código, gere de novo com:

```
python3 tools/build-single.py
```

## Descrição com formatação

Barra de ferramentas: desfazer/refazer, estilo do parágrafo (texto, título, subtítulo, bloco de código),
**negrito**, *itálico*, sublinhado, tachado, `código`, cor do texto, marca-texto, listas com marcadores e
numeradas, recuo, citação, link, tabela (com adicionar/remover linha e coluna), linha divisória, limpar
formatação e **tela cheia**.

- Atalhos: `Ctrl+B` `Ctrl+I` `Ctrl+U` `Ctrl+Shift+X` (tachado) `Ctrl+E` (código) `Ctrl+K` (link)
  `Ctrl+Shift+H` (marca-texto) `Ctrl+Shift+8`/`7` (listas). `Tab` recua na lista e anda entre células da tabela.
- Ao digitar no começo da linha: `- ` lista, `1. ` numerada, `# ` título, `## ` subtítulo, `> ` citação.
- Colar do Word, Google Docs ou de páginas da web mantém negrito, itálico, listas, tabelas e links
  e descarta o resto (estilos, imagens, scripts).
- O conteúdo é guardado como HTML limpo (lista fechada de tags). Descrições antigas em texto simples são
  convertidas na hora, sem contar como alteração. Busca, resumos e o diff do histórico usam o texto;
  mudanças só de formatação aparecem no histórico como "somente a formatação foi alterada".

## Blocos

A hierarquia é **Jornada (tela) → Bloco → Requisito**. Bloco é o assunto dentro da tela e se repete entre as telas:
*Dados do segurado*, *Dados do corretor*, *Dados do risco*, *Dados do item*, *Coberturas*, *Prêmio e pagamento*…

- A lista de blocos fica em **Configurações** (com sugestões de seguros); a ordem da lista é a ordem de exibição.
- Cada requisito fica amarrado a **um** bloco ("Nome do corretor" → *Dados do corretor*). As jornadas do requisito
  dizem em quais telas o bloco aparece. Dá para criar um bloco na hora, no próprio cadastro.
- **Projeto**:
  - **Árvore**: jornadas → blocos (fechados por padrão, com "2/3 · faltam 1" e barra de progresso) → requisitos.
    Clique no bloco para abrir; "Abrir tudo"/"Fechar blocos"; a busca abre os blocos com resultado.
  - **Blocos**: mapa bloco × jornada, cada célula com alocados/total colorida pela cobertura. Clique numa célula
    (ou no bloco) para abrir a lista já filtrada. O resumo mostra "X/Y blocos completos".
  - **Lista** e **Editar em lote**: agrupadas por bloco; o cabeçalho do bloco seleciona/marca o bloco inteiro.
- **Biblioteca** e **comparação**: filtro por bloco ("Sem bloco" para os sem amarração); a biblioteca agrupa por bloco
  (com "Novo neste bloco").
- Regra de nome: o mesmo nome na mesma jornada só é bloqueado **dentro do mesmo bloco** — "Nome" em *Dados do segurado*
  e "Nome" em *Dados do corretor* são requisitos diferentes.
- Excluir um bloco deixa os requisitos "Sem bloco" (nada é apagado; o histórico registra). Os blocos também são
  compartilhados pela pasta da equipe.

## Ramos

- A lista de ramos (Auto, Residencial, Vida…) é uma **configuração da ferramenta**, em **Configurações**, e vale
  para todos os projetos. No modo equipe ela também é compartilhada pelo arquivo do SharePoint.
- **Requisito**: um ou mais ramos. Sem ramo marcado, ele é **geral** e vale para todos os ramos.
- **Projeto**: um ou mais ramos. O gap, a cobertura, a árvore e a edição em lote consideram os requisitos desses
  ramos **e os gerais**. Requisitos já alocados que são de outro ramo aparecem marcados como "Outro ramo" e não
  entram na cobertura. Sem ramo no projeto, vale a biblioteca toda.
- **Filtros**: a biblioteca e a comparação filtram por ramo. O filtro traz **só aquele ramo**; para ver os
  requisitos sem ramo, use "Só gerais". (O escopo do projeto continua incluindo os gerais.)

## Filtros

Biblioteca, lista do projeto, árvore e comparação usam a mesma barra de filtros: rótulo (Jornada, Ramo), chips
clicáveis com a contagem de quantos requisitos ficam ao escolher cada opção, o filtro ativo em destaque com
"×" para remover (clicar de novo também remove), e um resumo "filtrando por…" com **Limpar filtros**.
No resumo do projeto, os cartões de jornada também filtram a lista.
- **Várias opções por filtro**: em qualquer filtro (jornada, bloco, ramo, status, core, cotador — na biblioteca,
  no projeto, na árvore, na comparação e no modo reunião) dá para marcar **mais de uma opção**; a lista mostra o
  que bate com **qualquer uma** delas (ex.: Bloco = Dados do segurado **ou** Dados do corretor). Clique de novo
  para tirar uma opção; *Todos* limpa o filtro. Filtros diferentes continuam somando (bloco **e** status).
  Os cartões de jornada, de status e do sistema core no projeto também aceitam mais de um.
- Renomear um ramo atualiza tudo; excluir tira o ramo dos requisitos e projetos (o histórico registra).

## Regra de nome

Não é possível salvar dois requisitos com o **mesmo nome na mesma jornada** (quando compartilham ao menos uma jornada).
É preciso ao menos uma letra de diferença — maiúsculas/minúsculas, acentos e espaços extras não contam como diferença.
O mesmo nome em jornadas diferentes é permitido (o sistema apenas avisa).

## Dados

- Ficam salvos no `localStorage` do navegador.
- Use **Exportar backup** / **Importar backup** (menu lateral) para levar os dados para outra máquina ou guardar uma cópia.
- **Backups de versões antigas**: *Importar backup* aceita backups de qualquer versão (desde a v1.0) sem perder dados.
  O backup leva `"formato"` (número da estrutura dos dados; hoje **11**) e `"app": "gap-analysis"`. Arquivos sem esse
  número (até a v1.4) têm o formato reconhecido pelos campos que usam. As migrações ficam em `assets/js/store.js`
  (`FORMATOS` e `MIGRACOES`) e rodam em ordem (1 → 2 → … → atual) no backup, nos dados do navegador e nos arquivos da pasta da equipe.

  | Formato | Versão | O que entrou |
  |---|---|---|
  | 1 | v1.0 | requisitos, projetos, alocações e histórico |
  | 2 | v1.1 | ramos |
  | 3 | v1.1 | blocos |
  | 4 | v1.2 | produtos afetados por bloco |
  | 5 | v1.2 | existe no sistema core |
  | 6 | v1.3 | jornadas configuráveis, cotador, status no requisito, comentários, backlog e pauta |
  | 7 | v1.3 | status passa para cada projeto (migração: cada alocação herda o status do requisito; requisito sem projeto guarda o status no histórico) |
  | 8 | v1.3 | produto retirado de um requisito no projeto |
  | 9 | v1.4 | prioridades e dependências por projeto |
  | 10 | v1.7 | requisitos importados de outra máquina (marca `importacao` até concluir o ajuste) |
  | 11 | v1.8 | dados da apresentação de contratação (`contratacao`, opcional no projeto) |

  Mudou a estrutura dos dados? Some 1 em `FORMATO_ATUAL`, descreva o formato em `FORMATOS`, crie a migração em
  `MIGRACOES` (se precisar), gere a amostra nova e rode os testes:

  ```
  node tools/backups/gerar-amostras.js      # amostras de backup de cada formato, geradas com o código de cada versão (precisa do git)
  node tests/importar-backups.test.js       # importa cada amostra com o código atual e confere campo a campo que nada se perdeu
  ```
- **Levar requisitos para outra máquina**: na biblioteca, *Exportar requisitos* baixa
  `{"app":"gap-analysis","tipo":"requisitos","formato":1,"requisitos":[{codigo,nome,descricao,jornadas,bloco,ramos,core,cotador}]}`
  (só o requisito puro, com jornadas, bloco e ramos pelo **nome**, porque os ids mudam de uma máquina para outra).
  *Importar requisitos* não substitui nada: cada requisito entra no fim, com o próximo `REQ-###`, e guarda em
  `importacao` o lote, o código de origem e os nomes que não existem aqui (comparados sem acento e sem maiúsculas),
  que a tela *Ajustar importação* resolve. Também aceita um backup completo. Testes: `node tests/transferir-requisitos.test.js`.
- Na primeira vez, o botão **Carregar dados de exemplo** cria requisitos e dois projetos de demonstração.
- **Exemplo de Transporte** (tela de Projetos ou Configurações → Dados de exemplo) cria 4 projetos completos de seguro de transporte — RC do transportador (RCTR-C, RC-DC, RC-V, RCTA-C, RCTR-VI), cotador de apólice avulsa, nacional anual com averbação e internacional — com ~100 requisitos em 16 blocos, produtos afetados e alguns gaps para comparar. Os códigos de produto são fictícios; as referências regulatórias são ponto de partida e devem ser validadas.
- **Produtos afetados**: dentro de cada projeto, cada bloco pode listar os produtos (código – nome) que ele afeta. Clique na etiqueta de produtos no cabeçalho do bloco (lista ou mapa de blocos) ou em *Produtos por bloco* no topo do projeto. Não altera o cadastro do bloco nem os requisitos.
  - **Retirar um produto de um requisito (só naquele projeto)**: no requisito, card *Projetos e status*, cada
    projeto mostra os produtos do bloco. Clique num produto para retirá-lo **só deste requisito, só neste
    projeto** (fica riscado; clique de novo para voltar). O bloco e os outros requisitos continuam com o produto.
    Na lista do projeto o requisito ganha a marca −1 (passe o mouse para ver qual); Excel, CSV e especificação
    usam a lista já sem o produto. Fica no histórico do requisito.
- **Voltar**: o botão no topo (ou Alt + ←) volta para a tela anterior; aberto direto por um link, sobe para a tela-pai.

## Identidade visual

Estrutura visual da ferramenta [Roadmap de projetos](https://github.com/PChiesi/Roadmap-projetos)
(**Bricolage Grotesque** nos títulos, **Instrument Sans** no texto, cartões de vidro, fundo "aurora",
movimento com efeito de mola) com a paleta **Moon haze**: grafite `#3A404E`, cinza-quente `#A19D98`,
areia `#E2D8C7`, cinza-azulado `#747883` e noite `#232836` (barra lateral, raiz da árvore e botões principais
em grafite; no tema escuro, os botões principais ficam em areia). Uso de cor mínimo: verde/âmbar só para
status (completo, parcial, gap), um ponto pequeno identifica cada jornada, e blocos e ramos são neutros,
reconhecidos pelos ícones (caixa e etiqueta). Os tokens ficam no fim de `assets/css/app.css`.

`assets/css/design-system.css` + `assets/fonts/` são independentes da aplicação: tokens e componentes
(botões, cards, chips, badges, tabelas, abas, modais, toasts, timeline). Copie os dois para os próximos
projetos para manter a mesma identidade. As fontes ficam no próprio projeto, então funciona sem internet.

## Atalhos

`N` novo · `E` editar em lote · `/` buscar · `Ctrl+S` salvar · `G P` / `G R` / `G C` navegar · `?` ajuda

## Estrutura

```
index.html
assets/css/design-system.css   # identidade visual reutilizável (padrão Roadmap)
assets/fonts/                  # Bricolage Grotesque e Instrument Sans (OFL)
assets/css/app.css             # estilos específicos da aplicação
assets/js/store.js             # dados, regras de domínio, histórico, persistência
assets/js/ui.js                # ícones, toasts, modais, menus, diff
assets/js/editor.js            # editor de texto formatado e limpeza (sanitize) do HTML
assets/js/team.js              # pasta da equipe (SharePoint/OneDrive): um arquivo por computador, leitura e mescla
assets/js/spec.js              # especificação funcional do projeto (prévia, PDF, Word, HTML)
assets/js/seed-transporte.js   # exemplo grande de seguro de transporte (4 projetos)
assets/js/app.js               # roteamento e telas
```
