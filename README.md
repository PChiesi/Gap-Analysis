# Gap Analysis

Gerenciador de requisitos e ferramenta de *gap analysis* entre projetos de especificação.
HTML + CSS + JavaScript puro — sem build, sem servidor. Basta abrir `index.html` no navegador.

## Telas

| Tela | Rota | O que faz |
|---|---|---|
| **Projetos** | `#/` | Lista todos os projetos com cobertura (%), gap e cobertura por seção. Criar, editar, duplicar e excluir. |
| **Projeto** | `#/projeto/:id` | Aloca requisitos da biblioteca no projeto, escolhendo em quais seções cada um se aplica. Visão **Lista** (abas *Gap*, *Alocados*, *Todos*) ou **Ramos** (projeto no topo, uma coluna por seção, requisitos descendo em caixas; gap tracejado). **Editar em lote** (tecla `E`): matriz requisito × seção para marcar o que entra e o que sai, com prévia das mudanças e “desfazer”. |
| **Biblioteca de requisitos** | `#/requisitos` | Todos os requisitos, organizados por seção (Cotação, Proposta, Apólice, Endosso, Renovação, Impressão, Outros). Busca, filtro “sem projeto” e ordenação. |
| **Requisito** | `#/requisito/:id` | Cadastro/edição: nome, tipo (uma ou mais seções), descrição longa, projetos em que está alocado, data da última alteração e **histórico** com o que mudou (inclusive diff linha a linha da descrição). **Duplicar** abre uma cópia preenchida para ajustar antes de salvar. |
| **Comparar projetos** | `#/comparar` | Projeto A × B: em ambos, só em A, só em B e o que está na biblioteca mas fora dos dois. Similaridade, seções divergentes, filtro por seção, alocação rápida e exportação CSV. |

## Versão em arquivo único

`dist/gap-analysis.html` é o app inteiro num só arquivo (CSS, JS e fontes embutidos), para mandar por
e-mail ou abrir sem os demais arquivos. Depois de alterar o código, gere de novo com:

```
python3 tools/build-single.py
```

## Regra de nome

Não é possível salvar dois requisitos com o **mesmo nome no mesmo tipo** (quando compartilham ao menos uma seção).
É preciso ao menos uma letra de diferença — maiúsculas/minúsculas, acentos e espaços extras não contam como diferença.
O mesmo nome em tipos diferentes é permitido (o sistema apenas avisa).

## Dados

- Ficam salvos no `localStorage` do navegador.
- Use **Exportar backup** / **Importar backup** (menu lateral) para levar os dados para outra máquina ou guardar uma cópia.
- Na primeira vez, o botão **Carregar dados de exemplo** cria requisitos e dois projetos de demonstração.

## Identidade visual

Mesma identidade da ferramenta [Roadmap de projetos](https://github.com/PChiesi/Roadmap-projetos):
verde institucional (`#006729` / `#65A518`), tinta azul-petróleo (`#0B2A3C`, títulos `#003960`),
**Bricolage Grotesque** nos títulos e **Instrument Sans** no texto, cartões de vidro, fundo "aurora",
barra lateral verde em degradê e movimento com efeito de mola. Tema claro/escuro com a mesma paleta.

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
assets/js/app.js               # roteamento e telas
```
