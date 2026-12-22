# Histórico de alterações

Tudo o que mudou no Gap Analysis, versão por versão (do mais recente para o mais antigo).
O mesmo conteúdo aparece na ferramenta em **Manual › Histórico de alterações** (`#/manual/historico`).
Gerado por `node tools/gerar-changelog.js` a partir de `assets/js/manual.js` — edite lá, não aqui.

## v1.8 — 22/12/2026 · Apresentação de contratação

- **Novo:** Botão Contratação no projeto: apresentação de 3 slides para a liderança, com o que falta no sistema, os impactos de não contratar, o investimento, o retorno e a decisão pedida. Em PowerPoint editável ou PDF. _(Manual: Apresentação de contratação (PowerPoint e PDF))_

## v1.7.1 — 15/12/2026 · Cotador no painel Desenvolvimento

- **Melhoria:** O painel Desenvolvimento do projeto ganha as caixas A desenvolver (cotador) e Existe no cotador, ao lado das do sistema core, com caixas menores e uma barra para o core e outra para o cotador. Clicar numa delas filtra a lista. _(Manual: Desenvolvimento: sistema core e cotador)_

## v1.7 — 15/12/2026 · Levar requisitos para outra máquina

- **Novo:** Exportar requisitos e Importar requisitos na biblioteca: o arquivo leva só o requisito puro (sem projetos, status, histórico e comentários), da lista filtrada ou da biblioteca inteira. _(Manual: Levar requisitos para outra máquina)_
- **Novo:** Na importação, os requisitos entram no fim da biblioteca com a numeração seguindo o último código criado. O código de origem fica no histórico. Repetidos podem ficar de fora ou entrar como cópia. _(Manual: Levar requisitos para outra máquina)_
- **Novo:** Nova tela Ajustar requisitos importados: decide de uma vez o que fazer com jornadas, blocos e ramos do arquivo que não existem aqui (criar, trocar por um existente ou não usar) e muda em lote bloco, jornadas, ramos, sistema core e cotador. _(Manual: Levar requisitos para outra máquina)_

## v1.6 — 15/12/2026 · Pasta da equipe: um arquivo por computador

- **Melhoria:** Trabalho em equipe pela pasta do SharePoint: cada computador grava o seu próprio arquivo e lê os de todos. Acaba o problema das versões diferentes do mesmo arquivo (cópias em conflito do OneDrive), que deixavam alterações de fora. _(Manual: Trabalho em equipe (SharePoint))_
- **Melhoria:** Mescla por item: vale a alteração mais recente de cada requisito, projeto, ramo, bloco e jornada; apagar vale para todos; arquivo que ainda está baixando nunca apaga nada. _(Manual: Trabalho em equipe (SharePoint))_
- **Correção:** O arquivo único antigo e as cópias em conflito que o OneDrive criou são lidos ao conectar a pasta: alterações que tinham ficado nessas cópias voltam. _(Manual: Trabalho em equipe (SharePoint))_
- **Melhoria:** Tutorial em vídeo da equipe regravado com a pasta. _(Manual: Ajuda: Manual, histórico e vídeos)_
- **Correção:** Código REQ repetido entre o arquivo antigo e uma cópia em conflito (duas pessoas criaram o mesmo número): o requisito criado depois ganha o próximo número, igual em todos os computadores, com registro no histórico. _(Manual: Trabalho em equipe (SharePoint))_

## v1.5 — 15/12/2026 · Backups de versões antigas e alocação No projeto

- **Melhoria:** Importar backup aceita backups de todas as versões anteriores (v1.0 a v1.4): a ferramenta reconhece a versão do arquivo e atualiza os dados passo a passo, sem perder nada. Uma mensagem avisa quando o backup era de uma versão antiga. _(Manual: Onde ficam os dados, backup e uso offline)_
- **Melhoria:** O backup passa a trazer o número do formato dos dados e a data da exportação. Backups feitos numa versão mais nova também entram, sem descartar o que esta versão não conhece. _(Manual: Onde ficam os dados, backup e uso offline)_
- **Correção:** Backup da v1.3 com requisito fora de qualquer projeto: o status que ele tinha fica guardado no histórico do requisito, em vez de se perder. _(Manual: Onde ficam os dados, backup e uso offline)_
- **Melhoria:** Na lista do projeto, no CSV e no Excel, a alocação “Completo” passa a se chamar No projeto, para não confundir com o status Completo do requisito, que fica ao lado. _(Manual: Alocar requisitos no projeto (Lista))_
- **Correção:** Arquivo da equipe passa a levar a lista de jornadas. Antes, uma jornada criada em Configurações não ia para o arquivo e podia sumir dos requisitos de quem sincronizava. Jornadas que já tinham sumido da lista voltam com o nome conhecido. _(Manual: Trabalho em equipe (SharePoint))_

## v1.4 — 10/12/2026 · Prioridades, dependências e Manual

- **Novo:** Prioridades por projeto: cada projeto cria a sua lista (Prioridade 1, 2, 3, Alta/Média/Baixa, MVP… ou o nome que quiser), com cor e ordem de importância, e um quadro para arrastar os requisitos entre as prioridades. _(Manual: Prioridades do projeto)_
- **Novo:** Lista do projeto com coluna e filtro Prioridade e o botão Definir prioridade para vários requisitos de uma vez. _(Manual: Alocar requisitos no projeto (Lista))_
- **Novo:** Dependências entre requisitos dentro do projeto: diga que um requisito depende de outro, com bloqueio de ciclos, ordem de desenvolvimento em etapas e pontos de atenção com correção em um clique. _(Manual: Dependências entre requisitos)_
- **Melhoria:** Modo reunião mostra e muda a prioridade, filtra por prioridade e traz as dependências no resumo do requisito. _(Manual: Modo reunião)_
- **Melhoria:** Excel e especificação trazem a prioridade e as colunas Depende de e Necessário para. _(Manual: Excel (.xlsx) e CSV)_
- **Novo:** Manual completo dentro da ferramenta, com busca, e este Histórico de alterações. O botão Manual avisa quando há novidades. _(Manual: Ajuda: Manual, histórico e vídeos)_
- **Novo:** Botão Baixar para usar offline no topo: baixa a ferramenta inteira num só arquivo HTML. _(Manual: Onde ficam os dados, backup e uso offline)_

## v1.3 — 04/12/2026 · Jornadas, status por projeto, modo reunião e backlog

- **Novo:** Status executivo em 3 slides (visão geral, desenvolvimento por bloco e pendências), na tela, em PowerPoint editável e em PDF. _(Manual: Status executivo (PowerPoint e PDF))_
- **Melhoria:** No cadastro do requisito, o bloco passa a ser uma lista suspensa com busca e o botão Novo bloco ao lado. _(Manual: Cadastrar um requisito)_
- **Melhoria:** “Tipo do requisito” passa a se chamar Jornada, e a lista de jornadas fica editável em Configurações. _(Manual: Configurações: jornadas, blocos e ramos)_
- **Novo:** Nova marcação Existe no cotador, como a do sistema core: no cadastro, na biblioteca, na lista do projeto (No cotador / A desenvolver), no Excel, no CSV e na especificação. _(Manual: Desenvolvimento: sistema core e cotador)_
- **Novo:** Comentários no requisito, com autor e data e hora automáticas. _(Manual: Histórico e comentários do requisito)_
- **Novo:** Modo reunião: pauta com estrela, todos pendentes, status com um clique, resumo com comentários e tela de apresentação; depois, separação por bloco e filtros. _(Manual: Modo reunião)_
- **Novo:** Backlog: o requisito continua no projeto (não vira gap), mas fica para um segundo momento — com aba própria no projeto e no Excel. _(Manual: Backlog)_
- **Melhoria:** O status do requisito passa a ser por projeto: cada projeto valida o requisito de novo. Dados antigos foram migrados. _(Manual: Status do requisito no projeto)_
- **Melhoria:** Lista do projeto com coluna e filtro Cotador, ações em ícones e o botão Novo requisito que já aloca no projeto. _(Manual: Alocar requisitos no projeto (Lista))_
- **Novo:** Retirar um produto de um requisito específico, só naquele projeto (marca −1 na lista). _(Manual: Produtos afetados por bloco)_
- **Melhoria:** Filtros com várias opções por filtro (A ou B), em todas as telas. _(Manual: Filtros)_
- **Correção:** Dicas (tooltips) sempre por cima de tudo: não ficam mais atrás de barras fixas nem são cortadas. As 148 dicas foram revisadas. _(Manual: Atalhos e navegação)_
- **Melhoria:** Tutoriais regravados com os termos novos e novo tutorial do modo reunião. _(Manual: Ajuda: Manual, histórico e vídeos)_

## v1.2 — 03/12/2026 · Especificação, Excel, sistema core e tutoriais

- **Novo:** Especificação funcional do projeto para enviar à TI, por bloco, em PDF, Word e HTML. _(Manual: Especificação funcional (PDF, Word e HTML))_
- **Novo:** Botão Voltar no topo (e Alt + ←). _(Manual: Atalhos e navegação)_
- **Novo:** Produtos afetados por bloco dentro do projeto. _(Manual: Produtos afetados por bloco)_
- **Novo:** Exemplo de Transporte: 4 projetos completos com mais de 100 requisitos. _(Manual: Dados de exemplo)_
- **Novo:** Exportação para Excel (.xlsx) com abas, cores, filtros e cabeçalho congelado. _(Manual: Excel (.xlsx) e CSV)_
- **Novo:** Marcação Existe no sistema core no requisito e painel Desenvolvimento no projeto (a desenvolver × no core × não avaliado). _(Manual: Desenvolvimento: sistema core e cotador)_
- **Novo:** Exportar a árvore do projeto como organograma em HTML. _(Manual: Árvore e mapa de blocos)_
- **Melhoria:** Filtros recolhíveis em todas as telas. _(Manual: Filtros)_
- **Novo:** Página Aprender com 7 tutoriais em vídeo, com o passo a passo ao lado. _(Manual: Ajuda: Manual, histórico e vídeos)_
- **Melhoria:** Revisão visual: nova paleta, uso mínimo de cor, melhor contraste no claro e no escuro e ajustes para celular.
- **Correção:** Dados vindos de backup ou do arquivo da equipe são validados: datas inválidas, ids repetidos e dados malformados não quebram mais a tela. _(Manual: Trabalho em equipe (SharePoint))_

## v1.1 — 02/12/2026 · Ramos, blocos, editor e trabalho em equipe

- **Novo:** Visão em árvore do projeto: projeto → jornadas → requisitos, com alocação pela caixa. _(Manual: Árvore e mapa de blocos)_
- **Novo:** Editar em lote: matriz requisito × jornada com prévia e desfazer. _(Manual: Editar em lote)_
- **Melhoria:** Duplicar requisito abre uma cópia preenchida; nome repetido na mesma jornada é bloqueado. _(Manual: Cadastrar um requisito)_
- **Novo:** Versão em arquivo único (dist/gap-analysis.html), para mandar por e-mail. _(Manual: Onde ficam os dados, backup e uso offline)_
- **Novo:** Arquivo da equipe: várias pessoas trabalhando nos mesmos dados por um arquivo no SharePoint. _(Manual: Trabalho em equipe (SharePoint))_
- **Novo:** Editor com formatação na descrição do requisito. _(Manual: Descrição com formatação)_
- **Novo:** Ramos (Auto, Residencial, Vida…) em Configurações, nos requisitos, nos projetos e nos filtros. _(Manual: Configurações: jornadas, blocos e ramos)_
- **Novo:** Blocos: requisitos amarrados a blocos, árvore jornada → bloco → requisito e o mapa de blocos. _(Manual: Árvore e mapa de blocos)_
- **Melhoria:** Barra de filtros mais clara, com contagens. _(Manual: Filtros)_

## v1.0 — 02/12/2026 · Primeira versão

- **Novo:** Projetos, biblioteca de requisitos, cadastro com histórico de alterações, alocação por jornada e comparação entre projetos. _(Manual: O que é o Gap Analysis)_
- **Novo:** Identidade visual do Roadmap de projetos, com tema claro e escuro.
