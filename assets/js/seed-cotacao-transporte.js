/* ==========================================================================
   Módulo de Cotação — Transporte (Tese do Transporte)
   Projeto "Cotador de Transporte — Módulo de Cotação": todos os campos e regras
   necessários para cotar os seguros de transporte, só na jornada Cotação,
   organizados em blocos. Cobre embarcador (nacional avulsa/anual/ajustável e
   internacional) e RC do transportador (RCTR-C, RC-DC, RC-V, RCTR-VI e demais
   modais). Referências regulatórias: Lei 14.599/2023, Res. CNSP 472/2024 e
   478/2024, Res. SUSEP 51/2025, Res. ANTT 6.068/2025, Lei 15.040/2024 — ponto
   de partida para validação do jurídico/compliance. Valores numéricos marcados
   como "parâmetro" são exemplos a definir pela subscrição/atuária.
   Os requisitos entram sem avaliação de "existe no core/cotador": essa marcação
   é feita pela equipe no levantamento.
   ========================================================================== */
(function () {
  'use strict';

  const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inl = s => e(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/==(.+?)==/g, '<mark>$1</mark>');
  const P = s => `<p>${inl(s)}</p>`;
  const H = s => `<h3>${inl(s)}</h3>`;
  const UL = (...items) => `<ul>${items.map(i => `<li>${inl(i)}</li>`).join('')}</ul>`;
  const OL = (...items) => `<ol>${items.map(i => `<li>${inl(i)}</li>`).join('')}</ol>`;
  const T = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${inl(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  /** Tabela de campos: [campo, formato, obrigatório, regra] */
  const F = rows => T(['Campo', 'Formato', 'Obrig.', 'Regras e validações'], rows);
  const REG = s => `<blockquote>${inl('**Regulatório:** ' + s)}</blockquote>`;
  const APL = s => P('**Aplica-se a:** ' + s);
  const D = (...parts) => parts.join('');

  /* Mesmos nomes de ramo do Exemplo de Transporte: os dois exemplos compartilham a lista */
  const RAMOS = { R: 'RC do Transportador', V: 'Transporte Nacional Avulso', N: 'Transporte Nacional Anual', X: 'Transporte Internacional' };
  /* Blocos na ordem da tela de cotação. Nomes iguais aos do outro exemplo são reaproveitados. */
  const BLOCOS = {
    CAB: 'Identificação da cotação', PRD: 'Produto e modalidade', SEG: 'Dados do segurado', COR: 'Dados do corretor',
    COM: 'Dados de comissão', VIG: 'Dados do seguro e vigência', OPE: 'Perfil da operação e movimentação',
    MER: 'Mercadoria e embalagem', VIA: 'Viagem e embarque', VEI: 'Veículos e frota', PGR: 'Gerenciamento de risco (PGR)',
    COB: 'Coberturas', LIM: 'Limites, franquias e POS', HIS: 'Histórico e sinistralidade', CAL: 'Cálculo do prêmio',
    PAG: 'Prêmio, IOF e pagamento', SUB: 'Subscrição e alçadas', RES: 'Resultado e saída da cotação', REG: 'Regulatório e controles',
  };

  /* Requisitos: [chave, bloco, nome, ramos, descrição] — todos na jornada Cotação.
     Ramos: R RC do transportador · V nacional avulso · N nacional anual · X internacional */
  const REQS = [
    /* ================= Identificação da cotação ================= */
    ['cab-num', 'CAB', 'Número, versão e situação da cotação', 'RVNX', D(
      P('Toda cotação recebe um número único na criação e um número de **versão** a cada recálculo que muda prêmio, coberturas ou limites. A situação acompanha o ciclo de vida até virar proposta.'),
      F([
        ['Número da cotação', 'Numérico sequencial (ex.: 2026 06 0000123)', 'Sim (automático)', 'Ano + grupo SUSEP 06 + sequencial; nunca reutilizado'],
        ['Versão', 'Inteiro', 'Sim (automático)', 'Começa em 1; nova versão a cada "Calcular" com mudança de dado que afeta preço'],
        ['Situação', 'Lista', 'Sim', 'Em digitação · Calculada · Em análise da subscrição · Aprovada · Recusada · Expirada · Convertida em proposta · Cancelada'],
        ['Data/hora de criação e do último cálculo', 'Data e hora', 'Sim (automático)', 'Fuso de Brasília; base para validade'],
        ['Usuário e canal', 'Texto / lista', 'Sim (automático)', 'Canal: Portal do corretor · Interno (comercial/subscrição) · API (corretora digital/TMS)'],
      ]),
      UL('Versões anteriores ficam só para consulta (somente leitura) e podem ser comparadas lado a lado.', 'Convertida em proposta: a cotação congela e não aceita mais edição.'),
    )],
    ['cab-tipo', 'CAB', 'Tipo de cotação: seguro novo, renovação ou congênere', 'RVNX', D(
      P('Define o que é pré-preenchido e quais blocos de histórico ficam obrigatórios.'),
      F([
        ['Tipo de cotação', 'Lista', 'Sim', 'Seguro novo · Renovação própria · Renovação de congênere (vem de outra seguradora) · Substituição de apólice'],
        ['Apólice anterior (própria)', 'Número da apólice', 'Sim na renovação própria', 'Buscar no core: copia segurado, corretor, coberturas, LMG, PGR e histórico; só apólices vigentes ou vencidas há até 30 dias (parâmetro)'],
        ['Seguradora anterior', 'Lista de seguradoras (código SUSEP)', 'Sim na congênere', 'Exige anexar apólice anterior e relação de sinistros (ver Histórico e sinistralidade)'],
        ['Número da apólice anterior (congênere)', 'Texto (30)', 'Sim na congênere', '—'],
        ['Fim de vigência da apólice anterior', 'Data', 'Sim na renovação', 'Sugere o início da nova vigência no dia seguinte, sem lacuna'],
      ]),
      UL('Na renovação de RC do transportador, alertar se a apólice anterior é de outro ramo (ex.: RC-V emitido em RC facultativo de veículos antes do ramo 0659).', 'Não permitir duas cotações ativas de renovação para a mesma apólice.'),
    )],
    ['cab-validade', 'CAB', 'Validade da cotação', 'RVNX', D(
      P('A cotação vale por um prazo fixo após o cálculo; vencida, só pode ser recalculada (nova versão), nunca convertida em proposta.'),
      F([
        ['Validade', 'Data (calculada)', 'Sim', 'Parâmetro por produto: ex.: 15 dias corridos (anual/RC) e 5 dias (avulsa); internacional limitado também à data de embarque'],
        ['Motivo de prorrogação', 'Texto', 'Só se prorrogar', 'Prorrogação só pela subscrição, uma vez, com registro'],
      ]),
      UL('Mudança de tabela de taxas, de condições gerais ou de IOF durante a validade: a cotação mantém o preço até vencer, mas a proposta usa as CGs vigentes na data do início do risco (Lei 15.040/2024).', 'Exibir contagem regressiva da validade na tela e no PDF.'),
    )],
    ['cab-origem', 'CAB', 'Origem comercial e campanha', 'RVNX', D(
      F([
        ['Sucursal / filial emissora', 'Lista', 'Sim', 'Vem do cadastro do corretor; editável só pelo comercial'],
        ['Executivo comercial / inspetor', 'Lista', 'Sim', 'Vem da carteira do corretor'],
        ['Campanha / convênio', 'Lista', 'Não', 'Aplica descontos ou comissões especiais parametrizados (ver Cálculo do prêmio)'],
        ['Observações internas', 'Texto (2000)', 'Não', 'Não aparece no PDF da cotação'],
      ]),
    )],

    /* ================= Produto e modalidade ================= */
    ['prd-perfil', 'PRD', 'Quem contrata: embarcador ou transportador', 'RVNX', D(
      P('Primeira escolha da cotação. Abre dois fluxos diferentes com blocos, campos e cálculo próprios.'),
      T(['Perfil', 'Seguros disponíveis', 'Segurado'], [
        ['Embarcador (dono da carga)', 'Transporte Nacional (avulsa, anual averbável, ajustável) · Transporte Internacional (importação/exportação)', 'Indústria, comércio, importador, exportador'],
        ['Transportador', 'RCTR-C · RC-DC · RC-V · RCTR-VI (C e Carta Azul) · RCTA-C · RCA-C · RCTF-C · RC-OTM-C', 'ETC, TAC, CTC ou OTM'],
      ]),
      UL('A escolha filtra a lista de produtos e esconde blocos que não se aplicam (ex.: Veículos e frota só para transportador; Incoterm só para internacional).', 'Mudar o perfil depois de calculado apaga coberturas e cálculo, com confirmação.'),
    )],
    ['prd-modalidade', 'PRD', 'Produto, modalidade e ramo SUSEP', 'RVNX', D(
      P('Seleção do produto comercial. Cada produto está ligado a um ramo SUSEP do grupo 06 e a uma versão de condições gerais (processo SUSEP).'),
      T(['Modalidade', 'Ramo SUSEP', 'Obrigatória?'], [
        ['Transporte Nacional', '0621', 'Não'],
        ['Transporte Internacional', '0622', 'Não'],
        ['Transporte Fácil (PME, embarcador)', '0621 (a confirmar)', 'Não'],
        ['RCTR-C', '0654', 'Sim — Lei 14.599/2023'],
        ['RC-DC (antigo RCF-DC)', '0655', 'Sim — desde 01/07/2025'],
        ['RC-V', '0659', 'Sim — ramo específico (Res. SUSEP 51/2025)'],
        ['RCTR-VI (carga e Carta Azul)', '0632', 'Acordos do Mercosul'],
        ['RCTA-C · RCA-C · RCTF-C · RC-OTM-C', 'Grupo 06 (códigos a confirmar)', 'Res. CNSP 472/2024'],
      ]),
      F([
        ['Produto', 'Lista', 'Sim', 'Filtrado pelo perfil e pelos produtos que o corretor está habilitado a vender'],
        ['Ramo SUSEP', 'Código (4)', 'Sim (automático)', 'Vem do produto; não editável'],
        ['Versão das condições gerais', 'Texto (processo SUSEP + versão)', 'Sim (automático)', 'A vigente na data de início de vigência; mostrar link para a CG'],
        ['Pacote do transportador', 'Indicador', 'Não', 'Cota RCTR-C + RC-DC + RC-V juntos (um cálculo por ramo, uma apólice por ramo)'],
      ]),
      H('Produtos da Yelum hoje (site oficial, CGs do Grupo HDI)'),
      T(['Produto', 'Processo SUSEP', 'Versão das CGs'], [
        ['Transporte Nacional', '15414.000694/2008-56', 'dez/2025'], ['Transporte Internacional', '15414.901725/2013-55', 'dez/2025'],
        ['Transporte Fácil', '15414.900220/2016-16', 'dez/2025'], ['RCTR-C', '15414.002909/2011-79', 'dez/2025'],
        ['RC-DC', '15414.004158/2011-25', 'dez/2025'], ['RC-V', '15414.645814/2025-40', '07/08/2026'],
        ['RCTA-C · RCA-C · RCTR-VI-C', 'ver manuais', 'dez/2025'],
      ]),
      REG('Lei 14.599/2023 (art. 13 da Lei 11.442/2007): RCTR-C, RC-DC e RC-V obrigatórios para o transportador rodoviário de carga. Res. SUSEP 51/2025: RC-V no ramo próprio; contratos do RC-V em outro ramo não cumprem a obrigação. Conferir códigos na Circular SUSEP 682/2022 consolidada.'),
    )],
    ['prd-tipo-apolice', 'PRD', 'Tipo de apólice e forma de faturamento', 'RVNX', D(
      F([
        ['Tipo de apólice', 'Lista', 'Sim', 'Avulsa (um embarque) · Aberta/averbável (anual) · Ajustável (anual com prêmio sobre projeção)'],
        ['Forma de faturamento', 'Lista', 'Sim no anual', 'Mensal pelas averbações · Prêmio fixo antecipado com ajuste final · Prêmio mínimo mensal + excedente'],
        ['Período de ajuste', 'Lista', 'Só ajustável', 'Anual · Semestral · Trimestral'],
      ]),
      UL('RC do transportador: sempre apólice anual averbável (não existe avulsa), com prêmio inicial sobre o LMG e fatura mensal das averbações.', 'RC-V para TAC subcontratado: permitir apólice **por viagem** contratada pelo contratante do frete, ou **coletiva** em nome de vários TACs (Res. CNSP 478/2024).', 'Avulsa: só para embarcador (nacional ou internacional).'),
    )],
    ['prd-facil', 'PRD', 'Transporte Fácil: cotação simplificada para PME', 'VN', D(
      P('Produto da Yelum para micro e pequenas empresas (CG 15414.900220/2016-16): mercadorias **próprias** do segurado em viagens **terrestres e/ou aéreas** no Brasil, em veículos próprios ou de terceiros, **sem averbação** embarque a embarque. É o candidato natural a cotação automática.'),
      F([
        ['Elegibilidade (porte)', 'Receita: ME/EPP/MEI ou faturamento até o teto (parâmetro)', 'Sim', 'Fora do porte → oferecer Transporte Nacional'],
        ['Mercadoria nova ou usada', 'Lista', 'Sim', 'Nova: todos os riscos (acidente, incêndio, raio, explosão, avarias, roubo, furto qualificado, roubo em depósito até 3 dias com o veículo). Usada: só riscos nomeados'],
        ['LMI — limite máximo de indenização na vigência', 'Moeda', 'Sim', 'Soma dos prejuízos pagos; atingido o LMI a apólice é cancelada'],
        ['LMG por viagem/acúmulo', 'Moeda', 'Sim', '≤ LMI'],
        ['Reintegração do LMI', 'Sim/Não', 'Não', 'Facultativa, com prêmio adicional'],
        ['Incentivos fiscais / impostos', 'Verba própria (moeda)', 'Não', 'Extensão da básica para mercadoria nova'],
        ['Liberação de pista', 'Adicional', 'Não', 'Limite de responsabilidade por veículo/acúmulo'],
        ['Remessa postal (Correios)', 'Condição particular', 'Não', 'Só franqueadas dos Correios'],
        ['Participação obrigatória do segurado', 'Parâmetro', 'Sim (automático)', '—'],
      ]),
      UL('Lembrar no PDF: não substitui os seguros obrigatórios do transportador.'),
    )],
    ['prd-estipulante', 'PRD', 'Contratação por estipulante ou contratante do frete', 'RV', D(
      P('Casos em que quem contrata e paga não é o segurado: contratante do frete que contrata o RC-V por viagem para o TAC; embarcador que exige medidas extras no PGR do transportador; apólice coletiva.'),
      F([
        ['Há estipulante / contratante?', 'Sim/Não', 'Sim', '—'],
        ['CNPJ do estipulante', 'CNPJ', 'Se Sim', 'Validar na Receita; não pode ser igual ao segurado'],
        ['Papel', 'Lista', 'Se Sim', 'Contratante do frete (RC-V TAC) · Estipulante de apólice coletiva · Embarcador que custeia medidas extras de PGR'],
        ['Pró-labore do estipulante', '% (2 casas)', 'Não', 'Ver Dados de comissão; limite por produto'],
      ]),
      REG('Res. CNSP 478/2024 (RC-V do TAC por viagem ou coletiva); Lei 14.599/2023 §1º (contratante pode exigir medidas adicionais de PGR, às suas custas).'),
    )],

    /* ================= Dados do segurado ================= */
    ['seg-doc-cot', 'SEG', 'CNPJ ou CPF do proponente na cotação', 'RVNX', D(
      P('Em transportes o segurado é quase sempre pessoa jurídica. CPF só para **TAC** (transportador autônomo) no RC e para embarcador pessoa física na avulsa.'),
      F([
        ['Tipo de pessoa', 'PF / PJ (pela máscara)', 'Sim', 'RC do transportador PJ: ETC ou CTC; PF: só TAC com RNTRC'],
        ['CNPJ / CPF', 'Numérico 14 ou 11', 'Sim', 'Dígitos verificadores; bloquear sequências repetidas'],
        ['Consulta à Receita', 'Retorno automático', 'Sim', 'Bloquear CNPJ baixado, inapto, suspenso ou nulo; CPF cancelado ou falecido'],
        ['Matriz ou filial', 'Indicador (automático)', 'Sim', 'Cotar pela raiz do CNPJ (8 primeiros dígitos); filiais entram como locais/itens'],
        ['Data de abertura', 'Data (Receita)', 'Sim', 'Menos de 12 meses (parâmetro) → encaminha para subscrição'],
      ]),
      UL('Ao digitar o documento, buscar cotações e apólices existentes do mesmo CNPJ raiz e avisar o corretor (evita duplicidade e conflito de corretagem).', 'RC do transportador: se já existe apólice vigente do mesmo ramo para o mesmo RNTRC, bloquear (regra de apólice única).'),
    )],
    ['seg-cadastro-cot', 'SEG', 'Razão social, CNAE e endereço do proponente', 'RVNX', D(
      F([
        ['Razão social', 'Texto (150) — Receita', 'Sim', 'Preenchida pela consulta; edição só se a consulta falhar, com log'],
        ['Nome fantasia', 'Texto (80)', 'Não', '—'],
        ['CNAE principal e secundários', 'Código (7) — Receita', 'Sim', 'Valida coerência com o perfil: transportador deve ter CNAE de transporte de carga (49.30-2 etc.); CNAE fora da lista → subscrição'],
        ['Natureza jurídica / porte', 'Receita', 'Sim', 'MEI, ME, EPP, demais; usado para oferecer produto simplificado (PME)'],
        ['CEP e endereço da sede', 'CEP + campos', 'Sim', 'UF da sede usada como região de referência do risco'],
        ['Inscrição estadual', 'Texto', 'Não', 'Obrigatória para emissão de CT-e/NF-e; só informativa na cotação'],
      ]),
    )],
    ['seg-rntrc-cot', 'SEG', 'RNTRC e categoria do transportador', 'R', D(
      P('Registro Nacional de Transportadores Rodoviários de Cargas (ANTT). Os seguros obrigatórios são vinculados ao RNTRC.'),
      F([
        ['Número do RNTRC', 'Numérico (até 14)', 'Sim no rodoviário', 'Consultar ANTT: situação Ativo; titular igual ao CNPJ/CPF do proponente'],
        ['Categoria', 'Lista (ANTT)', 'Sim', 'ETC (empresa) · TAC (autônomo) · CTC (cooperativa)'],
        ['Situação na ANTT', 'Retorno', 'Sim', 'Suspenso/cancelado → cotação só com alerta "regularizar RNTRC"; permite cotar porque o seguro é condição para reativar'],
        ['Seguros obrigatórios já registrados na ANTT', 'Retorno', 'Não', 'Se a ANTT já mostrar apólice vigente de outra seguradora no mesmo ramo: alertar (substituição ou congênere)'],
        ['Data de validade do RNTRC', 'Data', 'Não', '—'],
      ]),
      REG('Lei 14.599/2023 §5º (uma apólice por ramo, por segurado, vinculada ao RNTRC); Res. ANTT 6.068/2025 (RNTRC exige RCTR-C, RC-DC e RC-V); Portaria SUROC 27/2025 (envio automático dos dados de apólices à ANTT).'),
    )],
    ['seg-perfil-emb', 'SEG', 'Perfil do embarcador na operação', 'VNX', D(
      F([
        ['Atividade na operação', 'Lista', 'Sim', 'Fabricante · Distribuidor/atacadista · Varejista · Importador · Exportador · Trading · Operador logístico'],
        ['Faturamento anual', 'Faixa', 'Sim no anual', 'Base para sugerir o volume embarcado e o produto PME'],
        ['Contrata o transporte com', 'Lista múltipla', 'Sim', 'Frota própria · Transportadoras · Autônomos · Correios/courier · Aéreo · Marítimo'],
        ['Exige seguro do transportador?', 'Sim/Não', 'Sim', 'Pergunta usada para DDR e para o desconto de regresso'],
      ]),
    )],
    ['seg-contato-cot', 'SEG', 'Contato do proponente para a cotação', 'RVNX', D(
      F([
        ['Nome do responsável pelo seguro', 'Texto (80)', 'Sim', '—'],
        ['E-mail', 'E-mail (120)', 'Sim', 'Formato válido; recebe a cotação só se o corretor marcar "enviar ao cliente"'],
        ['Telefone', 'DDD + número', 'Sim', '—'],
      ]),
      P('Dados pessoais do contato seguem a LGPD: finalidade "atendimento da cotação", sem uso para marketing sem consentimento.'),
    )],
    ['seg-grupo', 'SEG', 'Grupo econômico e empresas ligadas', 'RNX', D(
      F([
        ['Pertence a grupo econômico?', 'Sim/Não', 'Sim no anual', '—'],
        ['CNPJs das empresas do grupo', 'Lista de CNPJ', 'Se Sim', 'Usado para somar exposição (acúmulo de LMG do grupo) e sinistralidade conjunta'],
        ['Incluir empresas como cossegurados?', 'Sim/Não', 'Não', 'No RC do transportador não: cada RNTRC tem sua própria apólice'],
      ]),
    )],
    ['seg-restricoes', 'SEG', 'Restrições cadastrais, PEP e sanções do proponente', 'RVNX', D(
      F([
        ['Consulta de restrições financeiras', 'Retorno de bureau', 'Sim no anual', 'Score abaixo do mínimo (parâmetro) → subscrição; não bloqueia avulsa paga à vista'],
        ['Inadimplência com a seguradora', 'Retorno do core', 'Sim', 'Prêmio em atraso em outra apólice → bloqueia até regularizar'],
        ['Sócios / administradores PEP', 'Retorno', 'Sim', 'PEP → diligência reforçada (PLD/FT)'],
        ['Listas de sanções (ONU, OFAC, UE)', 'Retorno', 'Sim no internacional', 'Positivo → bloqueia a cotação'],
      ]),
      REG('Circular SUSEP 612/2020 (PLD/FT).'),
    )],

    /* ================= Dados do corretor ================= */
    ['cor-ident-cot', 'COR', 'Corretor da cotação e registro SUSEP', 'RVNX', D(
      F([
        ['Código do corretor', 'Código interno', 'Sim', 'No portal vem do login; internamente, busca por código, nome ou CNPJ'],
        ['Registro SUSEP', 'Numérico', 'Sim (automático)', 'Consultar situação na SUSEP: ativo e habilitado para ramos elementares'],
        ['Nome / razão social', 'Texto', 'Sim (automático)', '—'],
        ['Habilitação em transportes', 'Indicador', 'Sim', 'Corretor sem contrato/produto de transporte liberado não vê os produtos'],
        ['Situação comercial', 'Lista', 'Sim', 'Ativo · Bloqueado (débito, documentação) · Em análise; bloqueado não cota'],
      ]),
      UL('Corretor com limite de produção ou alçada própria (parâmetro) recebe a regra no cálculo (ver Subscrição e alçadas).'),
    )],
    ['cor-contato-cot', 'COR', 'Contato e assessoria do corretor', 'RVNX', D(
      F([
        ['Pessoa de contato na corretora', 'Texto (80)', 'Sim', '—'],
        ['E-mail e telefone', 'E-mail / telefone', 'Sim', 'Recebem a cotação e os pedidos de pendência'],
        ['Assessoria / plataforma', 'Lista', 'Não', 'Quando o corretor opera por assessoria ou corretora digital; remuneração própria (ver comissão)'],
      ]),
    )],
    ['cor-cocorretagem-cot', 'COR', 'Cocorretagem na cotação', 'RVNX', D(
      F([
        ['Há cocorretagem?', 'Sim/Não', 'Sim', '—'],
        ['Corretores', 'Lista (até 3, parâmetro)', 'Se Sim', 'Cada um validado na SUSEP'],
        ['Corretor líder', 'Indicador', 'Se Sim', 'Exatamente um; recebe os documentos'],
        ['Participação de cada corretor', '% (2 casas)', 'Se Sim', 'Soma = 100%'],
      ]),
    )],
    ['cor-conflito', 'COR', 'Conflito de corretagem com outra cotação ou apólice', 'RVNX', D(
      P('Ao informar o CNPJ, verificar se existe cotação ativa ou apólice vigente do mesmo CNPJ raiz e produto com **outro corretor**.'),
      UL('Cotação ativa de outro corretor: avisar e permitir seguir; a primeira que virar proposta prevalece, salvo carta de nomeação.', 'Apólice vigente com outro corretor: exigir carta de nomeação do segurado para seguir (anexo).', 'Registrar a ocorrência para o comercial.'),
    )],

    /* ================= Dados de comissão ================= */
    ['com-percentual', 'COM', 'Percentual de comissão de corretagem', 'RVNX', D(
      P('A comissão é informada na cotação e faz parte do cálculo do prêmio comercial.'),
      F([
        ['Comissão (%)', '% (2 casas)', 'Sim', 'Entre mínimo e máximo do produto; padrão sugerido pelo produto'],
        ['Faixa permitida', 'Mín. / padrão / máx. (parâmetro por produto e canal)', 'Sim (automático)', 'Ex. ilustrativo: RC do transportador 10–20%, embarcador 10–25%, avulsa até 20%'],
        ['Comissão sobre prêmio mínimo', 'Indicador', 'Sim', 'Se o prêmio calculado cair no mínimo, a comissão incide sobre o mínimo'],
      ]),
      UL('Fora da faixa: bloqueia; acima do padrão até o máximo: permitido com redução proporcional de desconto técnico (ver regra de flex).', 'Comissão não incide sobre IOF nem sobre custo de apólice.'),
    )],
    ['com-flex', 'COM', 'Troca de comissão por desconto (flex)', 'RVNX', D(
      P('O corretor pode abrir mão de parte da comissão para baixar o prêmio, dentro dos limites do produto.'),
      F([
        ['Redução de comissão', 'p.p. (2 casas)', 'Não', 'Até a comissão mínima do produto'],
        ['Desconto resultante no prêmio', '% (calculado)', 'Sim (automático)', 'Prêmio comercial recalculado: prêmio puro carregado ÷ (1 − comissão − demais carregamentos)'],
      ]),
      UL('Mostrar lado a lado: prêmio com comissão padrão × com comissão escolhida.', 'Registrar a escolha no histórico da versão.'),
    )],
    ['com-agenciamento', 'COM', 'Pró-labore, agenciamento e remuneração de assessoria', 'RVNX', D(
      F([
        ['Pró-labore do estipulante', '% (2 casas)', 'Não', 'Só com estipulante; soma com comissão ≤ teto de carregamento do produto'],
        ['Remuneração da assessoria/plataforma', '% (2 casas)', 'Não', 'Parametrizada por contrato; entra no carregamento'],
        ['Total de carregamento comercial', '% (calculado)', 'Sim (automático)', 'Comissão + pró-labore + assessoria ≤ máximo do produto (parâmetro)'],
      ]),
    )],
    ['com-split', 'COM', 'Divisão da comissão entre cocorretores', 'RVNX', D(
      P('Com cocorretagem, a comissão total é dividida pela participação de cada corretor. Mostrar o valor estimado em R$ de cada um sobre o prêmio estimado anual (ou do embarque, na avulsa).'),
    )],

    /* ================= Dados do seguro e vigência ================= */
    ['vig-anual-cot', 'VIG', 'Vigência da apólice anual', 'RNX', D(
      F([
        ['Início de vigência', 'Data', 'Sim', 'Não pode ser anterior à data da cotação (sem retroatividade); até 60 dias à frente (parâmetro)'],
        ['Fim de vigência', 'Data', 'Sim', 'Padrão 12 meses; mínimo 1 mês e máximo 13 meses (parâmetro) para alinhar vencimentos'],
        ['Hora de início', 'Hora', 'Sim (automático)', '00h00 do dia de início até 24h00 do dia final'],
      ]),
      UL('RC do transportador: na renovação, início = dia seguinte ao fim da anterior, sem lacuna (o RNTRC exige seguro contínuo).', 'A cobertura de cada embarque começa no recebimento da mercadoria com CT-e dentro da vigência.'),
    )],
    ['vig-avulsa-cot', 'VIG', 'Dados do embarque na apólice avulsa', 'VX', D(
      F([
        ['Data prevista de embarque', 'Data', 'Sim', 'Não pode ser passada; embarque já iniciado não é segurável'],
        ['Previsão de chegada', 'Data', 'Sim', 'Maior que o embarque; prazo máximo da viagem por modal (parâmetro)'],
        ['Nº da NF / fatura comercial', 'Texto', 'Não na cotação', 'Obrigatório na proposta'],
      ]),
    )],
    ['vig-moeda', 'VIG', 'Moeda, câmbio e importância segurada em moeda estrangeira', 'X', D(
      F([
        ['Moeda da IS', 'Lista (BRL, USD, EUR…)', 'Sim', 'Internacional pode ser em moeda estrangeira'],
        ['Taxa de câmbio', 'Numérico (4 casas)', 'Sim (automático)', 'PTAX de venda do dia útil anterior; congela na validade da cotação'],
        ['Prêmio em reais', 'Moeda', 'Sim (automático)', 'IOF e cobrança sempre em reais'],
      ]),
    )],
    ['vig-cosseguro-cot', 'VIG', 'Cosseguro e resseguro na cotação', 'RNX', D(
      F([
        ['Há cosseguro?', 'Sim/Não', 'Não', 'Só pela subscrição'],
        ['Cosseguradoras e quotas', 'Lista + %', 'Se Sim', 'Soma 100%; líder definida'],
        ['Necessita resseguro facultativo?', 'Indicador (automático)', 'Sim', 'LMG acima da capacidade automática do contrato → encaminha para resseguro'],
      ]),
    )],
    ['vig-outros-seguros', 'VIG', 'Outros seguros sobre o mesmo interesse', 'RVNX', D(
      F([
        ['Possui outro seguro para o mesmo risco?', 'Sim/Não', 'Sim', 'As CGs exigem a declaração na proposta'],
        ['Seguradora e apólice', 'Texto', 'Se Sim', 'RC do transportador rodoviário: só uma apólice por ramo e RNTRC — bloquear se for do mesmo ramo'],
      ]),
    )],

    /* ================= Perfil da operação e movimentação ================= */
    ['ope-volume', 'OPE', 'Volume embarcado: quantidade e valores mensais', 'RN', D(
      P('Base da precificação da apólice anual. São as perguntas que o mercado faz para cotar o RC do transportador e o embarcador anual.'),
      F([
        ['Quantidade média de embarques/viagens por mês', 'Inteiro', 'Sim', '> 0'],
        ['Valor médio mensal embarcado', 'Moeda (R$)', 'Sim', 'Base do prêmio estimado mensal'],
        ['Valor médio por embarque/veículo', 'Moeda (R$)', 'Sim', '≤ valor máximo por veículo'],
        ['Valor máximo por veículo/embarque', 'Moeda (R$)', 'Sim', 'Sugere o LMG; não pode ser maior que o LMG sem pedido de aceitação'],
        ['Projeção anual', 'Moeda (calculada)', 'Sim (automático)', 'Mensal × 12; editável se houver sazonalidade'],
      ]),
      UL('Coerência: valor mensal ≈ quantidade × valor médio (tolerância de 30%, parâmetro); fora disso, pede confirmação.'),
    )],
    ['ope-sazonalidade', 'OPE', 'Sazonalidade e picos de movimentação', 'RN', D(
      F([
        ['Há meses de pico?', 'Sim/Não', 'Não', '—'],
        ['Meses e valor no pico', 'Meses + moeda', 'Se Sim', 'Usado para o prêmio mínimo mensal e para o LMG de acúmulo'],
      ]),
    )],
    ['ope-tipo-operacao', 'OPE', 'Tipo de operação do transportador', 'R', D(
      F([
        ['Tipo de carga', 'Lista múltipla', 'Sim', 'Carga fechada (lotação) · Fracionada · Distribuição urbana · Mudanças · Cargas especiais/excepcionais · Contêiner · Granel'],
        ['% de cada tipo', '% (soma 100)', 'Sim', '—'],
        ['Subcontrata outros transportadores?', 'Sim/Não + %', 'Sim', 'CT-e subcontratado exige cláusula própria'],
        ['Trabalha para quantos embarcadores?', 'Inteiro', 'Sim', 'Principais clientes (até 5) com % do faturamento'],
        ['Algum embarcador exige DDR ou medidas extras de PGR?', 'Sim/Não', 'Sim', 'Medidas extras do contratante são custeadas por ele (Lei 14.599/2023)'],
      ]),
    )],
    ['ope-armazenagem', 'OPE', 'Armazenagem, transbordo e pernoite', 'RNX', D(
      F([
        ['Há permanência em depósito/terminal?', 'Sim/Não', 'Sim', '—'],
        ['Locais (CEP, tipo: próprio/terceiro, porto, aeroporto, CD)', 'Lista', 'Se Sim', 'Cada local tem limite de acúmulo'],
        ['Prazo máximo de permanência', 'Dias', 'Se Sim', 'Acima do prazo da CG (parâmetro, ex.: 15 dias) exige cobertura adicional'],
        ['Valor máximo acumulado no local', 'Moeda', 'Se Sim', 'Define o limite de acúmulo'],
      ]),
    )],

    /* ================= Mercadoria e embalagem ================= */
    ['mer-classe-cot', 'MER', 'Mercadorias transportadas e classe de risco', 'RVNX', D(
      P('A mercadoria é o principal fator de taxa e de aceitação. A lista segue a tabela de mercadorias da subscrição, com classe de risco.'),
      F([
        ['Mercadoria / grupo', 'Lista com busca (tabela de mercadorias)', 'Sim', 'Até 10 mercadorias (parâmetro)'],
        ['% de participação no valor embarcado', '% (soma 100)', 'Sim no anual', '—'],
        ['Classe de risco', 'Automático', 'Sim', 'Gerais · Específicas · Restritas (sujeitas a consulta) · Excluídas'],
        ['Valor máximo por veículo desta mercadoria', 'Moeda', 'Só restritas', 'Define sublimite'],
      ]),
      UL('Excluída: bloqueia a cotação (ex.: dinheiro, cheques, títulos, joias, pedras e metais preciosos, bilhetes de loteria, documentos — padrão das CGs).', 'Restrita (ex.: eletrônicos, medicamentos, cigarros, celulares, autopeças, combustíveis, agrotóxicos — lista da subscrição): envia para subscrição e exige PGR reforçado.', 'Condições próprias: obras de arte, mudanças, animais vivos, contêineres, veículos por meios próprios — abrem cláusula específica.'),
    )],
    ['mer-ncm-cot', 'MER', 'NCM e descrição da mercadoria no internacional', 'X', D(
      F([
        ['NCM / HS code', 'Código (8)', 'Sim', 'Mapeia para a classe de risco da tabela'],
        ['Descrição comercial', 'Texto (200)', 'Sim', '—'],
        ['Mercadoria nova ou usada', 'Lista', 'Sim', 'Usada: cobertura restrita (cláusula)'],
      ]),
    )],
    ['mer-embalagem-cot', 'MER', 'Embalagem e acondicionamento', 'VNX', D(
      F([
        ['Tipo de embalagem', 'Lista', 'Sim', 'Caixa de papelão · Engradado · Palete · Big bag · Tambor · Contêiner (dry/reefer/flat) · Granel · Sem embalagem'],
        ['Unitização', 'Lista', 'Não', 'Paletizado · Contêiner FCL/LCL · Solto'],
      ]),
      P('Embalagem inadequada é risco excluído; algumas combinações mercadoria × embalagem pedem cobertura restrita ou agravo de taxa (parâmetro).'),
    )],
    ['mer-especiais-cot', 'MER', 'Cargas perigosas, refrigeradas, granel e excepcionais', 'RVNX', D(
      F([
        ['Produtos perigosos?', 'Sim/Não', 'Sim', 'Se Sim: número ONU, classe de risco e % do volume; exige cobertura de contenção/limpeza de poluentes (oferecer)'],
        ['Carga refrigerada/congelada?', 'Sim/Não', 'Sim', 'Se Sim: oferecer paralisação de máquinas frigoríficas / deterioração em ambiente frigorificado'],
        ['Granel?', 'Sim/Não', 'Sim', 'Se Sim: cláusula de granéis, quebra natural (% de tolerância)'],
        ['Carga excepcional/especial (dimensão, peso)?', 'Sim/Não', 'Sim', 'Se Sim: cobertura adicional de cargas excepcionais e subscrição'],
      ]),
    )],
    ['mer-is-embarque', 'MER', 'Valor da mercadoria e composição da importância segurada', 'VX', D(
      F([
        ['Valor da mercadoria (NF/fatura)', 'Moeda', 'Sim', '> 0'],
        ['Frete', 'Moeda', 'Não', 'Incluído na IS se marcado'],
        ['Despesas e impostos', 'Moeda', 'Não', 'Impostos suspensos/recolhidos exigem cobertura adicional'],
        ['Lucros esperados', '% (padrão 10%)', 'Não', 'Internacional: IS = CIF + lucro esperado'],
        ['IS total', 'Moeda (calculada)', 'Sim', 'Acima da alçada → subscrição'],
      ]),
    )],

    /* ================= Viagem e embarque ================= */
    ['via-modal-cot', 'VIA', 'Modal de transporte', 'RVNX', D(
      F([
        ['Modal principal', 'Lista', 'Sim', 'Rodoviário · Aéreo · Aquaviário (cabotagem/fluvial/marítimo) · Ferroviário · Multimodal'],
        ['% por modal', '% (soma 100)', 'Sim no anual', '—'],
        ['Percurso complementar fluvial (balsa)?', 'Sim/Não', 'Não', 'Travessia sem ponte já está na básica; percurso fluvial regular exige adicional'],
      ]),
      UL('O modal define o produto de RC: rodoviário (RCTR-C/RC-DC/RC-V), aéreo (RCTA-C), aquaviário (RCA-C), ferroviário (RCTF-C), multimodal (RC-OTM-C).'),
    )],
    ['via-percursos-cot', 'VIA', 'Percursos: UFs de origem e destino', 'RVN', D(
      P('Matriz de percursos usada no fator de taxa e no PGR. No anual, o segurado informa a distribuição % da movimentação; na avulsa, origem e destino do embarque.'),
      F([
        ['UF/município de origem', 'Lista IBGE', 'Sim', '—'],
        ['UF/município de destino', 'Lista IBGE', 'Sim', '—'],
        ['% da movimentação no percurso', '% (soma 100)', 'Sim no anual', 'Até 20 percursos (parâmetro); "demais percursos" agrupa o resto'],
        ['Distância média (km)', 'Inteiro', 'Não', 'Calculada pelo par origem/destino quando possível'],
        ['Percursos com trecho urbano de alto risco', 'Indicador', 'Sim (automático)', 'Regiões de maior roubo de carga (tabela da subscrição) agravam a taxa do RC-DC e exigem PGR'],
      ]),
    )],
    ['via-internacional-cot', 'VIA', 'Viagem internacional: países, portos e Incoterm', 'X', D(
      F([
        ['Operação', 'Lista', 'Sim', 'Importação · Exportação'],
        ['País/cidade de origem e destino', 'Lista ISO', 'Sim', 'Países sancionados ou em guerra → bloqueio/subscrição'],
        ['Porto/aeroporto de embarque e descarga', 'Lista', 'Sim', '—'],
        ['Incoterm', 'Lista (Incoterms 2020)', 'Sim', 'Define quem tem interesse segurável: ex.: em EXW/FCA/FOB o comprador; em CIF/CIP o vendedor'],
        ['Trecho coberto', 'Lista', 'Sim', 'Porto a porto · Porta a porta · Armazém a armazém; incluir trecho terrestre interno'],
        ['Transbordo previsto?', 'Sim/Não', 'Sim', '—'],
        ['Navio / companhia aérea', 'Texto', 'Não na cotação', 'Navio com mais de 25 anos ou bandeira restrita → agravo (parâmetro)'],
      ]),
      REG('Cláusula de sanções e embargos; verificação de listas ONU/OFAC/UE.'),
    )],
    ['via-rctrvi', 'VIA', 'Países e frequência no RCTR-VI', 'R', D(
      F([
        ['Países atendidos', 'Lista (Mercosul + Chile, Bolívia…)', 'Sim', '—'],
        ['Viagens internacionais por mês', 'Inteiro', 'Sim', '—'],
        ['Modalidades', 'Lista', 'Sim', 'RCTR-VI-C (carga) · Carta Azul (danos a terceiros)'],
      ]),
    )],

    /* ================= Veículos e frota ================= */
    ['vei-frota', 'VEI', 'Composição da frota: própria, agregada e terceiros', 'R', D(
      F([
        ['Quantidade de veículos próprios', 'Inteiro', 'Sim', '—'],
        ['Agregados (TAC com contrato)', 'Inteiro', 'Sim', '—'],
        ['Terceiros / subcontratados', '% das viagens', 'Sim', 'Alta participação de terceiros agrava RC-DC'],
        ['Tipos de veículo', 'Lista múltipla', 'Sim', 'VUC · Toco · Truck · Carreta · Bitrem · Rodotrem · Utilitário · Moto'],
        ['Idade média da frota', 'Anos', 'Sim', '—'],
        ['Veículos com rastreador', '% da frota', 'Sim', 'Liga ao PGR'],
      ]),
    )],
    ['vei-rcv', 'VEI', 'Relação de veículos para o RC-V', 'R', D(
      P('O RC-V cobre danos a terceiros causados pelo veículo, inclusive sem carga; o prêmio depende de cada veículo.'),
      F([
        ['Placa', 'Texto (7) Mercosul/antiga', 'Sim', 'Consultar base de veículos; não duplicar em outra apólice de RC-V vigente'],
        ['RENAVAM e chassi', 'Numérico / texto (17)', 'Sim', '—'],
        ['Tipo / categoria', 'Lista', 'Sim', 'Cavalo, reboque e semirreboque: reboque sem tração tem regra própria (parâmetro)'],
        ['Ano de fabricação', 'Ano', 'Sim', '—'],
        ['Proprietário', 'CPF/CNPJ', 'Sim', 'Próprio, arrendado ou do agregado'],
        ['Importação por planilha', 'Arquivo .xlsx/.csv', 'Não', 'Para frotas grandes; validar linha a linha e mostrar erros'],
      ]),
      UL('TAC subcontratado: na apólice por viagem, um veículo e uma viagem por certificado.'),
      REG('Res. CNSP 478/2024: proibidas franquia e participação obrigatória do segurado nas coberturas obrigatórias do RC-V.'),
    )],

    /* ================= Gerenciamento de risco (PGR) ================= */
    ['pgr-gerenciadora-cot', 'PGR', 'Gerenciadora de risco e rastreamento', 'RN', D(
      F([
        ['Usa gerenciadora de risco?', 'Sim/Não', 'Sim', 'Obrigatório no RC-DC acima de valor mínimo (parâmetro)'],
        ['Gerenciadora', 'Lista de homologadas', 'Se Sim', 'Fora da lista → subscrição. A Yelum publica a lista de GRs homologadas no site'],
        ['Tecnologia de rastreamento principal', 'Lista de homologadas', 'Sim', 'Lista Yelum de tecnologias de rastreamento principal homologadas; "Sem rastreamento" como opção'],
        ['Equipamentos complementares', 'Lista múltipla de homologados', 'Não', 'Isca eletrônica · Etiqueta adesiva eletrônica de localização · Equipamento de contingência fixo de localização · Imobilizador inteligente (listas Yelum)'],
        ['Consulta de motoristas (cadastro)', 'Sim/Não', 'Sim', 'Pergunta usada pelo mercado na cotação'],
      ]),
    )],
    ['pgr-faixas-cot', 'PGR', 'Regras do PGR por faixa de valor', 'RN', D(
      P('O sistema monta a proposta de PGR pela faixa de valor por veículo, mercadoria e percurso. Tabela parametrizável (valores ilustrativos):'),
      T(['Valor por veículo', 'Medidas exigidas (exemplo)'], [
        ['Até R$ 150 mil', 'Consulta de motorista'],
        ['R$ 150 mil a R$ 500 mil', 'Consulta + rastreamento ativo + isca (mercadoria restrita)'],
        ['R$ 500 mil a R$ 1,5 mi', 'Rastreamento + isca + gerenciadora 24h + rotas e paradas autorizadas'],
        ['Acima de R$ 1,5 mi', 'Tudo acima + escolta armada ou velada (ou 2 veículos) — subscrição'],
      ]),
      UL('O segurado confirma que cumpre cada medida; o que não cumpre reduz limite ou agrava taxa.', 'O PGR vira documento à parte, anexo à proposta/apólice.', 'Medidas exigidas a mais pelo contratante do frete ficam registradas como custeadas por ele.'),
      REG('Lei 14.599/2023 §1º e Res. CNSP 472/2024 art. 37: PGR obrigatório para RCTR-C e RC-DC, acordado entre transportador e sua seguradora.'),
    )],
    ['pgr-medidas-emb', 'PGR', 'Medidas de prevenção do embarcador', 'VNX', D(
      F([
        ['Escolhe e homologa transportadoras?', 'Sim/Não', 'Sim', '—'],
        ['Exige rastreamento dos transportadores?', 'Sim/Não', 'Sim', 'Desconto (parâmetro)'],
        ['Armazém com vigilância/CFTV?', 'Sim/Não', 'Só com armazenagem', '—'],
      ]),
    )],

    /* ================= Coberturas ================= */
    ['cob-basica-rctrc', 'COB', 'Cobertura básica e adicionais do RCTR-C na cotação', 'R', D(
      P('Básica obrigatória: danos materiais à carga de terceiros por colisão, capotagem, abalroamento, tombamento, incêndio ou explosão do veículo transportador (e incêndio em depósitos de início, pernoite, transbordo e destino, conforme a CG). Adicionais só junto com a básica.'),
      T(['Cobertura adicional', 'Pergunta/gatilho na cotação'], [
        ['Operações de carga, descarga e içamento (com e sem aparelhagem)', 'Faz carga/descarga? Usa guindaste/munck?'],
        ['Percurso complementar fluvial', 'Modal fluvial complementar'],
        ['Impostos suspensos e/ou benefícios internos', 'Transporta mercadoria com impostos suspensos?'],
        ['Cargas excepcionais/especiais', 'Carga excepcional = Sim'],
        ['Avarias particulares (não ligadas a acidente)', 'Mercadoria frágil'],
        ['Paralisação de máquinas frigoríficas / deterioração', 'Carga refrigerada = Sim'],
        ['Limpeza, contenção e destinação de poluentes', 'Produtos perigosos = Sim'],
        ['Frete / perda de frete', 'Opcional'],
        ['Custos de defesa', 'Opcional'],
        ['Despesas de contenção e salvamento', 'Incluída (ex.: Tokio limita a 1% do LMG, até R$ 5 mil por evento)'],
        ['RC por veículos trafegando por meios próprios', 'Transporta veículos rodando'],
      ]),
      P('**Na Yelum (CG 15414.002909/2011-79, dez/2025):** adicionais nº 01 carga/descarga/içamento · 02 percurso fluvial · 03 impostos suspensos · 04 cargas excepcionais · 05 quebra, queda, derrame, vazamento, má arrumação, chuva, oxidação, contaminação etc. · 06 liberação de pista · 07 paralisação de máquinas frigoríficas · 08 danos a veículos terrestres em viagem a serviço do segurado; cláusulas 101–105.'),
      UL('Cada adicional tem limite (≤ LMG), franquia/POS e taxa próprios.', 'Contratada a primeiro risco absoluto.'),
    )],
    ['cob-basica-rcdc', 'COB', 'Cobertura básica e adicionais do RC-DC na cotação', 'R', D(
      P('Básica obrigatória: desaparecimento da carga por roubo (total ou parcial), furto simples ou qualificado, apropriação indébita, estelionato e extorsão simples ou mediante sequestro, durante o transporte.'),
      T(['Adicional / opção', 'Regra'], [
        ['Roubo em depósito do transportador', 'Só com armazenagem informada; limite próprio'],
        ['Roubo parcial', 'Pode ter POS maior'],
        ['Pirataria em percurso fluvial', 'Só com percurso fluvial'],
      ]),
      P('**Na Yelum (CG 15414.004158/2011-25, dez/2025):** única adicional é a nº 01 roubo no depósito do transportador; a CG tem participação obrigatória do segurado e regra de **embarque esporádico eventual** (perguntar na cotação se há embarques fora do perfil declarado).'),
      UL('Taxa e limite dependem diretamente do PGR, da mercadoria e do percurso.', 'Não pode ser cotado sem PGR.'),
    )],
    ['cob-rcv-cot', 'COB', 'Coberturas do RC-V na cotação', 'R', D(
      F([
        ['Danos materiais a terceiros', 'Limite (R$)', 'Sim', 'Cobertura obrigatória; limite ≥ mínimo regulatório/contratual (parâmetro)'],
        ['Danos corporais a terceiros', 'Limite (R$)', 'Sim', 'Cobertura obrigatória'],
        ['Danos morais e estéticos', 'Limite (R$)', 'Não', 'Facultativa'],
        ['APP passageiros / ocupantes', 'Limite', 'Não', 'Facultativa'],
      ]),
      REG('Res. CNSP 478/2024: cobre o veículo mesmo sem carga; sem franquia nas coberturas obrigatórias.'),
    )],
    ['cob-embarcador-cot', 'COB', 'Coberturas do Transporte Nacional (embarcador)', 'VN', D(
      F([
        ['Cobertura básica', 'Lista', 'Sim', 'Ampla (A) · Restrita (B) · Restrita (C) — conteúdo conforme as CGs do produto'],
        ['Básicas especiais (Yelum nº 4 a 23)', 'Lista', 'Conforme mercadoria', 'Refrigerados e congelados (restrita/ampla), bovinos, animais vivos, aves vivas (aéreo), batata e bulbos, granel, óleo a granel, carvão, madeiras, borracha natural, juta, operações isoladas, bagagem, portadores, mostruários, títulos em malotes — a mercadoria escolhida sugere a básica'],
        ['Roubo (Yelum nº 217) e extravio (nº 218)', 'Adicional', 'Não', '**Só com a Restrita (B)**; exige PGR mínimo'],
        ['Quebra (Yelum nº 219)', 'Adicional', 'Não', '**Só com a Ampla (A)**'],
        ['Demais adicionais Yelum', 'Lista', 'Não', '200 frete/seguro · 201 despesas · 204 lucros esperados · 205 devolução/redespacho · 206 aéreo sem valor declarado · 207 navio a avisar · 209 transbordo e desvio de rota · 210 greves · 212 prorrogação do prazo · 213 extensão e abertura de volumes · 214 benefícios internos · 215 destruição · 216 veículos do segurado · liberação de pista'],
        ['Cláusulas específicas Yelum', 'Lista', 'Conforme dados', '301 bens usados · 302 aéreo sem valor declarado · 304 convés · 308/309 averbações · 310/311 franquia/POS · 312 máquinas e equipamentos · 313 quebra em granel · 314 contêiner padrão ISO · 315 estipulação · 316 beneficiário · 317 DDR'],
        ['Carga e descarga / içamento', 'Adicional', 'Não', '—'],
        ['Avarias', 'Adicional', 'Não', 'Mercadoria frágil'],
        ['Lucros esperados / impostos', 'Adicional', 'Não', '—'],
        ['Armazenagem em trânsito além do prazo', 'Adicional', 'Não', 'Ligada a Perfil da operação'],
        ['DDR — dispensa de direito de regresso', 'Sim/Não + transportadoras', 'Não', 'Desconto menor (a seguradora perde o regresso); listar transportadoras beneficiadas'],
      ]),
    )],
    ['cob-internacional-cot', 'COB', 'Coberturas do Transporte Internacional', 'X', D(
      F([
        ['Cláusula básica', 'Lista', 'Sim', 'ICC (A) · ICC (B) · ICC (C) (Air cargo clauses no aéreo)'],
        ['Guerra', 'Adicional', 'Não', 'Institute War Clauses'],
        ['Greves', 'Adicional', 'Não', 'Institute Strikes Clauses'],
        ['Trecho terrestre complementar no Brasil', 'Adicional', 'Não', 'Porta a porta'],
        ['Lucros esperados', '%', 'Não', 'Padrão 10%'],
        ['Despesas de nacionalização / impostos', 'Adicional', 'Não', '—'],
      ]),
      UL('Mercadoria usada, granel ou sem embalagem: só ICC (C) ou restrita (parâmetro).', 'Na Yelum (CG 15414.901725/2013-55) as básicas são as mesmas do nacional (C, B, A e especiais nº 4–23) e há adicionais próprios: 202/203 tributos de importação/exportação, 208 classificação de navios, 211 guerra (aquaviário e aéreo); cláusulas 305–309 de averbação (inclui averbação provisória única na importação).'),
    )],
    ['cob-combinacao', 'COB', 'Regras de combinação e dependência de coberturas', 'RVNX', D(
      UL('Adicional sem básica: bloqueado.', 'Coberturas mutuamente exclusivas (ex.: Ampla × Restrita) não podem ser marcadas juntas.', 'Adicional que depende de dado (ex.: frigorífica sem carga refrigerada): esconde ou alerta.', 'RC-DC só com RCTR-C ativo ou cotado junto (prática de mercado; parâmetro).', 'A tela mostra, para cada cobertura: limite, franquia/POS, taxa e prêmio.'),
    )],

    /* ================= Limites, franquias e POS ================= */
    ['lim-lmg-cot', 'LIM', 'LMG por veículo e por acúmulo', 'RN', D(
      F([
        ['LMG por veículo/viagem', 'Moeda (R$)', 'Sim', '≥ valor máximo por veículo informado; sugerido pelo sistema'],
        ['LMG por acúmulo (depósito/terminal)', 'Moeda (R$)', 'Se houver armazenagem', '—'],
        ['LMG por mercadoria restrita', 'Moeda (R$)', 'Só restritas', 'Sublimite'],
        ['LMG do RC-DC', 'Moeda (R$)', 'Sim', 'Pode ser menor que o do RCTR-C; condicionado ao PGR'],
      ]),
      UL('Acima da alçada da tabela → subscrição; acima da capacidade automática → resseguro facultativo.', 'Embarque acima do LMG na vigência exige pedido de aceitação com 3 dias úteis de antecedência (regra das CGs) — informar no PDF.', 'O LMG é a base do prêmio inicial (ver Cálculo do prêmio).'),
    )],
    ['lim-is-cot', 'LIM', 'Importância segurada do embarque e limite por cobertura', 'VX', D(
      P('Na avulsa e no internacional, a IS do embarque é o limite da básica. Cada adicional tem limite ≤ IS, definido em valor ou em % da IS.'),
    )],
    ['lim-franquia-cot', 'LIM', 'Franquia e POS por cobertura', 'RVNX', D(
      F([
        ['Tipo', 'Lista', 'Sim', 'Sem franquia · Franquia fixa (R$) · POS (% do prejuízo com mínimo em R$)'],
        ['Valor / percentual', 'Moeda / %', 'Sim', 'Padrão do produto; opções alternativas com fator de desconto (parâmetro)'],
      ]),
      UL('RC-V: proibido franquia/POS nas coberturas obrigatórias.', 'RC-DC: POS mais alta para mercadoria restrita ou sem PGR completo (parâmetro).'),
    )],

    /* ================= Histórico e sinistralidade ================= */
    ['his-sinistros', 'HIS', 'Relação de sinistros dos últimos anos', 'RNX', D(
      F([
        ['Teve sinistros nos últimos 3 anos?', 'Sim/Não', 'Sim', '5 anos para LMG alto (parâmetro)'],
        ['Data, cobertura, causa e valor', 'Lista', 'Se Sim', 'Causa: acidente · roubo · furto · avaria · outros'],
        ['Prêmios pagos no período', 'Moeda', 'Sim na congênere', 'Para calcular sinistralidade'],
        ['Documento da seguradora anterior', 'Anexo', 'Sim na congênere', 'Relação de sinistros emitida pela anterior'],
      ]),
      UL('Renovação própria: preencher com os dados do core e mostrar a sinistralidade da vigência.'),
    )],
    ['his-fator', 'HIS', 'Fator de experiência (bônus/agravo por sinistralidade)', 'RNX', D(
      T(['Sinistralidade (sinistros ÷ prêmios)', 'Fator (exemplo, parâmetro)'], [
        ['Até 20%', '0,85'], ['20% a 40%', '0,95'], ['40% a 60%', '1,00'], ['60% a 80%', '1,15'], ['Acima de 80%', 'Subscrição'],
      ]),
      P('Seguro novo sem histórico: fator 1,00 e, acima de certa exposição, obrigatória a relação de sinistros da seguradora anterior.'),
    )],

    /* ================= Cálculo do prêmio ================= */
    ['cal-taxa-base', 'CAL', 'Taxa base por modalidade, mercadoria e percurso', 'RVNX', D(
      P('Taxa básica (‰ ou % sobre o valor embarcado) vinda da tabela do produto. No anual com várias mercadorias e percursos, a taxa é a média ponderada pelos % informados.'),
      OL('Taxa da mercadoria (classe) × fator do percurso (UF/região) × fator do modal.', 'Média ponderada pela participação de cada mercadoria e percurso.', 'Taxa de cada cobertura adicional somada à básica.'),
      H('RCTR-C na Yelum: matriz de taxas por UF'),
      P('A Cláusula nº 107 da Yelum (vigente desde 08/2018) define a taxa do RCTR-C por **UF de origem × UF de destino** (matriz 27 × 27, em %, de cerca de 0,03% a 0,32%). Viagens dentro do perímetro urbano/suburbano e das **regiões metropolitanas** listadas na cláusula têm taxa única de **0,015%**. O cotador precisa: tabela UF × UF versionada; tabela de municípios por região metropolitana; taxa média ponderada pela matriz de percursos informada.'),
      UL('Tabelas versionadas com data de vigência; a cotação guarda a versão usada.', 'Confirmar com a subscrição se a tabela de 2018 continua valendo.'),
    )],
    ['cal-fatores', 'CAL', 'Fatores de agravo e desconto', 'RVNX', D(
      T(['Fator', 'Origem'], [
        ['PGR / gerenciadora / rastreamento', 'Gerenciamento de risco'],
        ['Experiência (sinistralidade)', 'Histórico e sinistralidade'],
        ['Franquia/POS escolhida', 'Limites, franquias e POS'],
        ['Volume (desconto por faixa de movimentação)', 'Perfil da operação'],
        ['Frota (idade, rastreador, terceiros)', 'Veículos e frota'],
        ['DDR', 'Coberturas'],
        ['Comercial (campanha, flex de comissão)', 'Dados de comissão'],
        ['Técnico da subscrição', 'Subscrição e alçadas (desconto/agravo manual com justificativa)'],
      ]),
      UL('Limite total de desconto acumulado (parâmetro, ex.: 30%).', 'Toda mudança de fator manual fica no histórico da versão.'),
    )],
    ['cal-premio-anual', 'CAL', 'Prêmio da apólice anual: inicial, estimado e mínimo', 'RN', D(
      F([
        ['Prêmio inicial (depósito)', 'Moeda', 'Sim (calculado)', 'Cobrado na emissão sobre o LMG por veículo/acúmulo; compensado na última fatura'],
        ['Taxa final por embarque', '% (4 casas)', 'Sim (calculado)', 'Aplicada a cada averbação'],
        ['Prêmio mensal estimado', 'Moeda', 'Sim (calculado)', 'Valor mensal embarcado × taxa final'],
        ['Prêmio mínimo mensal', 'Moeda (parâmetro)', 'Sim', 'Se o estimado for menor, vale o mínimo'],
        ['Prêmio anual estimado', 'Moeda', 'Sim (calculado)', 'Mensal × 12 (ou pela sazonalidade)'],
      ]),
    )],
    ['cal-premio-avulsa', 'CAL', 'Prêmio do embarque avulso e do internacional', 'VX', D(
      P('Prêmio líquido = IS × taxa final de cada cobertura; respeita o prêmio mínimo por embarque (parâmetro). No internacional, calcular na moeda da IS e converter pela taxa de câmbio da cotação.'),
    )],
    ['cal-premio-rcv', 'CAL', 'Prêmio do RC-V por veículo', 'R', D(
      P('Prêmio por veículo = tarifa da categoria × fatores (limite contratado, região, idade). Apólice por viagem do TAC: tarifa por viagem/dia. Somar os veículos para o prêmio da apólice.'),
    )],
    ['cal-demonstrativo', 'CAL', 'Demonstrativo do prêmio', 'RVNX', D(
      F([
        ['Prêmio líquido (por cobertura e total)', 'Moeda', 'Sim', '—'],
        ['Custo de apólice', 'Moeda (parâmetro)', 'Sim', 'Só na emissão/avulsa, conforme produto'],
        ['Adicional de fracionamento', 'Moeda', 'Se parcelado', 'Juros conforme plano escolhido'],
        ['IOF', 'Moeda (7,38%)', 'Sim', 'Sobre prêmio líquido + custo + adicional'],
        ['Prêmio total', 'Moeda', 'Sim', '—'],
        ['Comissão estimada (R$)', 'Moeda', 'Sim (só para o corretor)', 'Não sai no PDF do cliente'],
      ]),
      REG('IOF de 7,38% sobre seguros de danos (Decreto 6.306/2007).'),
    )],

    /* ================= Prêmio, IOF e pagamento ================= */
    ['pag-forma-cot', 'PAG', 'Forma de pagamento e parcelamento na cotação', 'RVNX', D(
      F([
        ['Forma', 'Lista', 'Sim', 'Boleto · PIX · Débito em conta · Cartão (avulsa)'],
        ['Parcelas do prêmio inicial', 'Lista', 'Sim no anual', 'Planos com e sem juros (parâmetro); parcela mínima (parâmetro)'],
        ['Dia de vencimento da fatura mensal', 'Lista', 'Sim no anual', 'Até 30 dias da emissão da fatura (regra das CGs)'],
        ['Avulsa', '—', '—', 'Pagamento à vista antes do início do embarque; PIX com confirmação imediata'],
      ]),
    )],

    /* ================= Subscrição e alçadas ================= */
    ['sub-aceitacao', 'SUB', 'Aceitação automática e motivos de encaminhamento', 'RVNX', D(
      P('Ao calcular, o sistema decide: **aprovada automática**, **encaminhar para subscrição** (com motivos) ou **recusada**.'),
      T(['Motivo de encaminhamento (exemplos)', 'Bloco de origem'], [
        ['LMG/IS acima da alçada', 'Limites'], ['Mercadoria restrita', 'Mercadoria'], ['Sinistralidade alta', 'Histórico'],
        ['CNPJ novo / CNAE fora da lista', 'Segurado'], ['Percurso de alto risco sem PGR', 'PGR / Viagem'],
        ['Desconto manual acima do limite', 'Cálculo'], ['País/navio restrito', 'Viagem'],
      ]),
      UL('Motivos de recusa automática: mercadoria excluída, sanções, CNPJ inapto, apólice obrigatória duplicada no mesmo ramo e RNTRC.'),
    )],
    ['sub-alcadas', 'SUB', 'Alçadas por usuário e valor', 'RVNX', D(
      T(['Alçada (exemplo, parâmetro)', 'Pode aprovar'], [
        ['Corretor / automático', 'LMG até R$ 500 mil e mercadorias gerais'],
        ['Subscritor', 'Até R$ 2 mi'], ['Gerente técnico', 'Até R$ 5 mi'], ['Diretoria + resseguro', 'Acima de R$ 5 mi'],
      ]),
    )],
    ['sub-analise', 'SUB', 'Análise da subscrição: pendências, contraproposta e prazo', 'RVNX', D(
      UL('Fila de cotações em análise com SLA (parâmetro, ex.: 2 dias úteis).', 'Pendência para o corretor (documento, questionário, PGR) com texto e anexo; a cotação fica "Aguardando corretor".', 'Contraproposta: o subscritor muda taxa, limite, franquia ou cobertura e devolve uma nova versão.', 'Recusa com motivo padronizado.', 'Lembrar que a proposta formal tem prazo de análise próprio nas CGs (ex.: 15 a 25 dias) e que pedido de cotação não é proposta.'),
    )],
    ['sub-questionario', 'SUB', 'Questionário de avaliação de risco', 'RN', D(
      P('Questionário por produto (RC do transportador, embarcador anual) com as perguntas dos blocos de operação, frota, mercadoria, PGR e histórico. Respondido na cotação e assinado na proposta, de que passa a fazer parte.'),
    )],

    /* ================= Resultado e saída da cotação ================= */
    ['res-opcoes', 'RES', 'Opções de cotação lado a lado', 'RVNX', D(
      P('Permitir até 3 opções na mesma versão (ex.: básica; básica + roubo; completa), com prêmio de cada uma e diferenças destacadas. O corretor escolhe a opção para converter em proposta.'),
    )],
    ['res-pdf', 'RES', 'PDF da cotação para o corretor e o cliente', 'RVNX', D(
      OL('Cabeçalho: seguradora, produto, ramo SUSEP, nº e versão, validade.', 'Proponente e corretor.', 'Modalidade, tipo de apólice e vigência.', 'Mercadorias, percursos e LMG.', 'Coberturas com limites, franquias/POS.', 'PGR exigido.', 'Demonstrativo do prêmio e formas de pagamento.', 'Observações e condições para aceite (ex.: aceitação depende de proposta assinada e análise).', 'Link para as condições gerais e processo SUSEP.'),
    )],
    ['res-conversao', 'RES', 'Conversão da cotação em proposta', 'RVNX', D(
      UL('Só cotação aprovada e dentro da validade.', 'Todos os dados vão para a proposta, sem redigitar; a proposta pede o que falta (documentos, assinatura, questionário).', 'Avulsa: cotação, proposta e emissão podem ser uma tela só, com pagamento imediato.'),
    )],
    ['res-api', 'RES', 'Cotação por API para corretoras digitais e TMS', 'RVNX', D(
      P('Os mesmos dados e regras disponíveis em API (REST/JSON) para corretoras digitais, multicálculo e TMS (avulsa e RC-V por viagem), com autenticação do corretor e retorno de prêmio, validade e motivos de encaminhamento.'),
    )],

    /* ================= Regulatório e controles ================= */
    ['reg-unica', 'REG', 'Apólice única por ramo e RNTRC', 'R', D(
      P('Antes de calcular RCTR-C, RC-DC ou RC-V, verificar no core e (quando disponível) na ANTT se o RNTRC já tem apólice vigente do mesmo ramo. Se tiver: só substituição ou renovação; bloquear segunda apólice.'),
      REG('Lei 14.599/2023, art. 13 §5º; Res. CNSP 472/2024.'),
    )],
    ['reg-cg-versao', 'REG', 'Condições gerais vigentes e informações ao proponente', 'RVNX', D(
      UL('A cotação mostra a versão das CGs e o processo SUSEP do produto.', 'Avisos obrigatórios de informação ao proponente previstos na Lei 15.040/2024 (riscos excluídos principais, prazos, franquias).', 'Consulta do produto e do corretor no site da SUSEP.'),
    )],
    ['reg-lgpd-cot', 'REG', 'LGPD e trilha de auditoria da cotação', 'RVNX', D(
      UL('Registrar quem criou, alterou, calculou, aprovou ou recusou, com data/hora e valores antes × depois.', 'Mascarar CPF de TAC e de sócios em telas de consulta.', 'Guardar a cotação pelo prazo definido pela política de retenção (parâmetro).'),
    )],
  ];

  const PROJETO = {
    name: 'Cotador de Transporte — Módulo de Cotação',
    description: 'Tese do Transporte: todos os campos, regras e cálculos necessários para cotar os seguros de transporte (embarcador nacional e internacional, RCTR-C, RC-DC, RC-V, RCTR-VI e demais modais), organizados por bloco. Base para levantar o que existe no core atual e no cotador e o que precisa ser desenvolvido.',
  };
  /* Produtos afetados por bloco: código = ramo SUSEP (conferir na Circular 682/2022 consolidada) */
  const PRODUTOS = [['0621', 'Transporte Nacional'], ['0622', 'Transporte Internacional'], ['0654', 'RCTR-C'], ['0655', 'RC-DC'], ['0659', 'RC-V'], ['0632', 'RCTR-VI']];
  const PROD_ONLY = {
    VEI: ['0654', '0655', '0659', '0632'], PGR: ['0621', '0654', '0655'], HIS: ['0621', '0622', '0654', '0655', '0659', '0632'],
    OPE: ['0621', '0654', '0655', '0632'], MER: ['0621', '0622', '0654', '0655', '0632'], VIA: ['0621', '0622', '0654', '0655', '0632'],
  };

  function run() {
    const st = Store.state, key = s => UI.normalizeText(s);
    if (st.projects.some(p => key(p.name) === key(PROJETO.name))) return { created: null, newReqs: 0 };
    const R = {}, B = {};
    Object.entries(RAMOS).forEach(([k, n]) => { R[k] = (st.ramos.find(x => key(x.name) === key(n)) || Store.createRamo(n)).id; });
    Object.entries(BLOCOS).forEach(([k, n]) => { B[k] = (st.blocos.find(x => key(x.name) === key(n)) || Store.createBloco(n)).id; });
    const REQ = {};
    let newReqs = 0;
    REQS.forEach(([k, bl, name, ramos, desc]) => {
      const c = Store.findNameConflict(name, ['cotacao'], null, B[bl]);
      if (c) { REQ[k] = c.req; return; }
      REQ[k] = Store.createRequirement({ name, sections: ['cotacao'], description: desc, ramos: [...ramos].map(x => R[x]), bloco: B[bl], core: null, cotador: null });
      newReqs++;
    });
    const p = Store.createProject({ name: PROJETO.name, description: PROJETO.description, ramos: Object.values(R) });
    REQS.forEach(([k]) => { if (REQ[k]) Store.setAllocation(p.id, REQ[k].id, ['cotacao'], { silent: true }); });
    const all = PRODUTOS.map(([code, name]) => ({ code, name }));
    Object.entries(B).forEach(([bk, id]) => {
      const only = PROD_ONLY[bk];
      Store.setBlocoProdutos(p.id, id, only ? all.filter(x => only.includes(x.code)) : all);
    });
    return { created: p, newReqs };
  }

  window.SeedCotacaoTransporte = { run, PROJECT_NAME: PROJETO.name, COUNT: REQS.length, BLOCOS: Object.values(BLOCOS) };
})();
