# Gap Analysis

Gerenciador de requisitos e ferramenta de *gap analysis* entre projetos de especificação.
HTML + CSS + JavaScript puro — sem build, sem servidor. Basta abrir `index.html` no navegador.

## Telas

| Tela | Rota | O que faz |
|---|---|---|
| **Projetos** | `#/` | Lista todos os projetos com cobertura (%), gap e cobertura por seção. Criar, editar, duplicar e excluir. |
| **Projeto** | `#/projeto/:id` | Aloca requisitos da biblioteca no projeto, escolhendo em quais seções cada um se aplica. Abas *Gap*, *Alocados* e *Todos*, filtro por seção, ações em lote e “desfazer”. |
| **Biblioteca de requisitos** | `#/requisitos` | Todos os requisitos, organizados por seção (Cotação, Proposta, Apólice, Endosso, Renovação, Impressão, Outros). Busca, filtro “sem projeto” e ordenação. |
| **Requisito** | `#/requisito/:id` | Cadastro/edição: nome, tipo (uma ou mais seções), descrição longa, projetos em que está alocado, data da última alteração e **histórico** com o que mudou (inclusive diff linha a linha da descrição). |
| **Comparar projetos** | `#/comparar` | Projeto A × B: em ambos, só em A, só em B e o que está na biblioteca mas fora dos dois. Similaridade, seções divergentes, filtro por seção, alocação rápida e exportação CSV. |

## Dados

- Ficam salvos no `localStorage` do navegador.
- Use **Exportar backup** / **Importar backup** (menu lateral) para levar os dados para outra máquina ou guardar uma cópia.
- Na primeira vez, o botão **Carregar dados de exemplo** cria requisitos e dois projetos de demonstração.

## Identidade visual

`assets/css/design-system.css` é independente da aplicação: tokens (cores, tipografia, espaçamento, sombras),
tema claro/escuro e componentes (botões, cards, chips, badges, tabelas, abas, modais, toasts, timeline).
Copie esse arquivo para os próximos projetos para manter a mesma identidade.

## Atalhos

`N` novo · `/` buscar · `Ctrl+S` salvar · `G P` / `G R` / `G C` navegar · `?` ajuda

## Estrutura

```
index.html
assets/css/design-system.css   # identidade visual reutilizável
assets/css/app.css             # estilos específicos da aplicação
assets/js/store.js             # dados, regras de domínio, histórico, persistência
assets/js/ui.js                # ícones, toasts, modais, menus, diff
assets/js/app.js               # roteamento e telas
```
