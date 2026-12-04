/* ==========================================================================
   Exemplo de Transporte — dados de demonstração (RC do transportador,
   apólice avulsa, transporte nacional anual e internacional).
   Cria ramos, blocos, requisitos, projetos, alocações e produtos afetados.
   Os códigos de produto são fictícios; as referências regulatórias servem
   de ponto de partida e devem ser validadas pelo jurídico/compliance.
   ========================================================================== */
(function () {
  'use strict';

  /* ----- Mini-construtor de descrições (HTML aceito pelo editor) ----- */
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
  const D = (...parts) => parts.join('');

  /* ----- Ramos e blocos ----- */
  const RAMOS = { R: 'RC do Transportador', V: 'Transporte Nacional Avulso', N: 'Transporte Nacional Anual', X: 'Transporte Internacional' };
  const BLOCOS = {
    SEG: 'Dados do segurado', COR: 'Dados do corretor', GER: 'Dados gerais da apólice', ITE: 'Dados do item',
    MER: 'Mercadoria e embalagem', VIA: 'Viagem e embarque', COB: 'Coberturas', LIM: 'Limites, franquias e POS',
    PGR: 'Gerenciamento de risco (PGR)', AVE: 'Averbação', PRE: 'Prêmio, IOF e pagamento', CLA: 'Cláusulas',
    REN: 'Dados da renovação', END: 'Dados do endosso', IMP: 'Impressão e documentos', REG: 'Regulatório e controles',
  };
  const SEC = { C: 'cotacao', P: 'proposta', A: 'apolice', E: 'endosso', R: 'renovacao', I: 'impressao', O: 'outros' };

  /* ----- Requisitos: [chave, bloco, nome, seções, ramos, descrição] -----
     Seções: C cotação · P proposta · A apólice · E endosso · R renovação · I impressão · O outros
     Ramos:  R RC do transportador · V nacional avulso · N nacional anual · X internacional */
  const REQS = [
    /* ================= Dados do segurado ================= */
    ['seg-doc', 'SEG', 'CPF/CNPJ do segurado (transportes)', 'CPAEI', 'RVNX', D(
      P('Documento do segurado com máscara dinâmica: **CPF** (11 dígitos) para pessoa física e **CNPJ** (14 dígitos) para pessoa jurídica. Em transportes, o segurado é quase sempre pessoa jurídica — o CPF só é aceito para transportador autônomo (TAC) no RC e para embarcador pessoa física na apólice avulsa.'),
      F([
        ['Tipo de pessoa', 'Lista (PF / PJ)', 'Sim', 'Definido pelo tamanho do documento; RC exige PJ ou TAC com RNTRC'],
        ['CPF / CNPJ', 'Numérico 11 ou 14', 'Sim', 'Validar dígitos verificadores; bloquear sequências repetidas (000…, 111…)'],
        ['Situação cadastral', 'Retorno da consulta', 'Sim', 'Consultar base da Receita: bloquear CNPJ baixado, inapto ou suspenso'],
        ['Data de abertura', 'Data', 'Não', 'Empresas com menos de 6 meses vão para análise da subscrição'],
      ]),
      UL('O documento não pode ser alterado por endosso: troca de segurado exige nova apólice.', 'Na renovação, o documento vem da apólice anterior e é revalidado na Receita.'),
    )],
    ['seg-nome', 'SEG', 'Razão social e nome fantasia do segurado', 'CPAEI', 'RVNX', D(
      P('Nome do segurado como consta na Receita Federal. A razão social vem preenchida pela consulta ao CNPJ e só pode ser editada quando a consulta estiver indisponível (com registro em log).'),
      F([
        ['Razão social / nome', 'Texto (150)', 'Sim', 'Mínimo de 2 palavras para PF; caracteres especiais só acentuação, ponto, hífen, & e apóstrofo'],
        ['Nome fantasia', 'Texto (80)', 'Não', 'Exibido entre parênteses na impressão'],
        ['Nome social (PF)', 'Texto (120)', 'Não', 'Quando informado, é o nome usado em comunicações e impressos'],
      ]),
      P('Na impressão, a razão social sai em **caixa alta**; alteração da razão social (mesmo CNPJ) é feita por endosso cadastral sem prêmio.'),
    )],
    ['seg-end', 'SEG', 'Endereço de cobrança e correspondência', 'CPAEI', 'RVNX', D(
      P('Endereço completo do segurado, preenchido a partir do CEP e editável no número e complemento.'),
      F([
        ['CEP', 'Numérico 8', 'Sim', 'Consultar serviço de CEP; CEP genérico de cidade exige logradouro digitado'],
        ['Logradouro, número, complemento', 'Texto', 'Sim (exceto complemento)', 'Número aceita "S/N"'],
        ['Bairro, cidade, UF', 'Texto / lista', 'Sim', 'UF limita a lista de cidades (código IBGE)'],
        ['Endereço de correspondência', 'Indicador', 'Não', 'Se diferente da cobrança, abrir o mesmo grupo de campos'],
      ]),
    )],
    ['seg-contato', 'SEG', 'Contatos do segurado (e-mail e telefone)', 'CPAE', 'RVNX', D(
      P('Canais usados para envio de apólice, boletos, avisos de averbação pendente e de renovação.'),
      F([
        ['E-mail principal', 'E-mail (120)', 'Sim', 'Formato válido; enviar código de confirmação na proposta'],
        ['E-mail financeiro', 'E-mail (120)', 'Não', 'Recebe boletos e faturas de averbação'],
        ['Celular', 'DDD + 9 dígitos', 'Sim', 'Usado para SMS/WhatsApp com opt-in'],
        ['Responsável pelo seguro', 'Texto (80)', 'Não', 'Pessoa de contato na empresa'],
      ]),
      P('Consentimentos de comunicação ficam registrados com data/hora e canal (ver bloco Regulatório — LGPD).'),
    )],
    ['seg-cnae', 'SEG', 'Atividade econômica (CNAE) do segurado', 'CPA', 'RVNX', D(
      P('CNAE principal retornado pela Receita. Usado na aceitação e na taxa:'),
      UL('**RC do transportador:** CNAE da divisão 49 (transporte terrestre) ou 50/51 (aquaviário/aéreo). Fora disso, só com autorização da subscrição.', '**Transporte de mercadorias (embarcador):** qualquer CNAE; atividades de comércio exterior pedem o número do Radar/Siscomex no internacional.', 'CNAE de atividade vedada pela política de aceitação bloqueia a cotação com mensagem ao corretor.'),
    )],
    ['seg-rntrc', 'SEG', 'RNTRC do transportador (ANTT)', 'CPAEIR', 'R', D(
      P('Registro Nacional de Transportadores Rodoviários de Cargas, emitido pela ANTT. ==Obrigatório para RCTR-C, RC-DC e RC-V== e impresso na apólice.'),
      F([
        ['Número do RNTRC', 'Numérico (9)', 'Sim', 'Consultar a situação na ANTT: só "Ativo" segue'],
        ['Categoria', 'Lista (TAC / ETC / CTC)', 'Sim', 'Autônomo, Empresa ou Cooperativa de Transporte de Cargas'],
        ['Validade do registro', 'Data', 'Sim', 'Vencimento durante a vigência gera alerta ao corretor'],
      ]),
      P('Regra: o RNTRC deve pertencer ao mesmo CPF/CNPJ do segurado. O seguro obrigatório do transportador é **vinculado ao RNTRC** — não pode haver duas apólices vigentes do mesmo produto obrigatório para o mesmo registro na mesma seguradora.'),
      REG('Lei 11.442/2007 alterada pela Lei 14.599/2023 (seguros obrigatórios do transportador rodoviário de cargas).'),
    )],
    ['seg-tipo', 'SEG', 'Perfil do segurado na operação de transporte', 'CPA', 'VNX', D(
      P('Indica em que condição o segurado contrata o seguro da carga, o que muda as coberturas e a cláusula de beneficiário:'),
      T(['Perfil', 'Quando usar', 'Efeito'], [
        ['Embarcador / remetente', 'Dono da mercadoria que despacha', 'Padrão; é o segurado e beneficiário'],
        ['Destinatário / comprador', 'Compra com frete por conta própria (ex.: FOB)', 'Cobertura começa na retirada'],
        ['Importador', 'Internacional — compra no exterior', 'Exige Incoterm e moeda'],
        ['Exportador', 'Internacional — venda ao exterior', 'Beneficiário pode ser o comprador'],
        ['Trading / comercial exportadora', 'Opera por conta e ordem de terceiros', 'Exige identificar o adquirente'],
      ]),
    )],
    ['seg-pep', 'SEG', 'Pessoa politicamente exposta e beneficiário final', 'PA', 'RVNX', D(
      P('Coleta de informações para prevenção à lavagem de dinheiro e ao financiamento do terrorismo.'),
      F([
        ['Segurado é PEP?', 'Sim / Não', 'Sim', 'Sim = diligência reforçada e aprovação da área de PLD'],
        ['Beneficiário final', 'Lista de pessoas (nome, CPF, % participação)', 'Sim para PJ', 'Informar quem detém 25% ou mais do capital'],
        ['Faturamento / porte', 'Faixa', 'Sim', 'Usado na matriz de risco PLD'],
      ]),
      REG('Circular SUSEP 612/2020 (PLD/FT).'),
    )],
    ['seg-benef', 'SEG', 'Beneficiário da indenização', 'PAEI', 'VNX', D(
      P('Por padrão o beneficiário é o próprio segurado. Pode ser indicado outro beneficiário (ex.: comprador da mercadoria, banco financiador da importação) por cláusula específica.'),
      F([
        ['Beneficiário', 'Segurado / outro', 'Sim', 'Outro = abre CPF/CNPJ e nome'],
        ['Documento e nome do beneficiário', 'CPF/CNPJ + texto', 'Condicional', 'Mesmas validações do segurado'],
        ['Cláusula vinculada', 'Lista', 'Condicional', 'Liga automaticamente a cláusula de beneficiário'],
      ]),
    )],
    ['seg-fin', 'SEG', 'Situação financeira e restrições do segurado', 'CP', 'RVNX', D(
      P('Na cotação, consultar a base interna de inadimplência e a lista de restrições:'),
      UL('Prêmio em atraso em outra apólice: alerta ao corretor; acima de 60 dias, bloqueia a emissão.', 'Sinistro com suspeita de fraude nos últimos 5 anos: envia para a subscrição.', 'Segurado em lista de sanções: bloqueio (ver bloco Regulatório).'),
    )],

    /* ================= Dados do corretor ================= */
    ['cor-reg', 'COR', 'Registro SUSEP e situação do corretor', 'CPAERI', 'RVNX', D(
      P('Corretor responsável pela apólice. Preenchido a partir do usuário logado (corretor) ou pesquisado pelo código interno (usuário da seguradora).'),
      F([
        ['Código interno do corretor', 'Numérico', 'Sim', 'Pesquisa por código, nome ou CNPJ'],
        ['Registro SUSEP', 'Alfanumérico', 'Sim', 'Consultar situação no cadastro da SUSEP: só "Ativo" emite'],
        ['Nome / razão social do corretor', 'Texto', 'Sim', 'Somente leitura (vem do cadastro)'],
        ['Sucursal / filial', 'Lista', 'Sim', 'Define a carteira e a alçada de aceitação'],
      ]),
      P('Corretor com registro suspenso: cotação permitida, proposta bloqueada com mensagem "Registro SUSEP do corretor não está ativo".'),
      REG('O nome e o registro do corretor devem constar na proposta e na apólice.'),
    )],
    ['cor-doc', 'COR', 'Dados de contato do corretor para o segurado', 'PAI', 'RVNX', D(
      P('Telefone e e-mail do corretor que saem na apólice e nos e-mails ao segurado. Vêm do cadastro e podem ser trocados por um contato do escritório do corretor.'),
    )],
    ['cor-com', 'COR', 'Comissão de corretagem em transportes', 'CPER', 'RVNX', D(
      P('Percentual de comissão sobre o prêmio líquido.'),
      T(['Produto', 'Faixa permitida', 'Padrão'], [
        ['RCTR-C / RC-DC / RC-V', '5% a 20%', '15%'],
        ['Transporte nacional avulso', '5% a 25%', '20%'],
        ['Transporte nacional anual', '5% a 25%', '20%'],
        ['Transporte internacional', '5% a 20%', '15%'],
      ]),
      UL('Fora da faixa: exige alçada do gerente comercial.', 'A comissão entra no cálculo do prêmio comercial (carregamento).', 'Em endosso, a comissão segue a da apólice, salvo troca de corretor.'),
      REG('A remuneração do intermediário deve ser informada ao cliente quando solicitada (normas de conduta CNSP/SUSEP).'),
    )],
    ['cor-cocor', 'COR', 'Cocorretagem e divisão de comissão', 'PAE', 'RVNX', D(
      P('Permitir até 3 corretores na mesma apólice, com divisão da comissão total.'),
      F([
        ['Corretor líder', 'Corretor', 'Sim', 'Recebe as comunicações'],
        ['Cocorretores', 'Lista (até 2)', 'Não', 'Mesmas validações de registro'],
        ['Participação', '% por corretor', 'Sim', 'Soma das participações = 100%'],
      ]),
    )],
    ['cor-troca', 'COR', 'Troca de corretor por carta de nomeação', 'E', 'RVNX', D(
      P('Endosso de transferência de corretagem a pedido do segurado, com anexo da carta de nomeação assinada. A nova comissão vale a partir da data do endosso; as averbações anteriores mantêm o corretor original.'),
    )],

    /* ================= Dados gerais da apólice ================= */
    ['ger-produto', 'GER', 'Produto, ramo SUSEP e modalidade da apólice', 'CPAERI', 'RVNX', D(
      P('Na abertura da cotação o usuário escolhe o **produto**; o ramo SUSEP e a modalidade vêm do cadastro do produto.'),
      T(['Produto', 'Ramo SUSEP (referência)', 'Modalidade'], [
        ['RCTR-C — Resp. Civil do Transportador Rodoviário de Carga', '0654', 'Apólice anual com averbação'],
        ['RC-DC — Resp. Civil por Desaparecimento de Carga', '0655', 'Apólice anual com averbação'],
        ['RC-V — Resp. Civil de Veículo', 'conforme tabela SUSEP vigente', 'Apólice anual por veículo'],
        ['RCTA-C — Resp. Civil do Transportador Aéreo de Carga', 'conforme tabela SUSEP vigente', 'Apólice anual com averbação'],
        ['RCTR-VI — Viagem internacional (Carta Azul / Mercosul)', 'conforme tabela SUSEP vigente', 'Apólice anual'],
        ['Transporte nacional (embarcador)', '0621', 'Avulsa (1 embarque) ou anual'],
        ['Transporte internacional (importação/exportação)', '0622', 'Avulsa ou anual (aberta)'],
      ]),
      P('==Validar a tabela de ramos com o atuarial==: o ramo sai na apólice e no registro de operações.'),
    )],
    ['ger-vig', 'GER', 'Vigência da apólice anual de transporte', 'CPAERI', 'RNX', D(
      F([
        ['Início de vigência', 'Data', 'Sim', 'Padrão: dia seguinte à emissão; retroatividade máxima 0 dias no RC (embarques passados não são cobertos)'],
        ['Fim de vigência', 'Data', 'Sim', 'Padrão: início + 12 meses; mínimo 1 mês e máximo 18 meses (alçada)'],
        ['Horário', 'Fixo 24h', '—', 'Início e fim às 24h de Brasília'],
      ]),
      P('A data de embarque das averbações deve estar dentro da vigência.'),
    )],
    ['ger-vig-avulsa', 'GER', 'Vigência da apólice avulsa por embarque', 'CPAI', 'VX', D(
      P('Na apólice avulsa a vigência **acompanha a viagem**: começa com a saída da mercadoria do local de origem e termina com a entrega no destino, limitada a um prazo máximo.'),
      F([
        ['Data prevista de embarque', 'Data', 'Sim', 'Não pode ser anterior à data da proposta (sem embarque em curso)'],
        ['Prazo máximo da viagem', 'Dias', 'Sim', 'Rodoviário 30 dias; aéreo 15; aquaviário/internacional 60 (configurável)'],
        ['Fim de vigência', 'Data calculada', '—', 'Embarque + prazo; prorrogação só por endosso'],
      ]),
      P('A vigência impressa é a do embarque; atrasos no início do transporte exigem endosso de alteração de data.'),
    )],
    ['ger-moeda', 'GER', 'Moeda da importância segurada e câmbio', 'CPAEI', 'X', D(
      P('No transporte internacional a importância segurada pode ser em moeda estrangeira.'),
      F([
        ['Moeda', 'Lista (BRL, USD, EUR)', 'Sim', 'Outras moedas sob consulta'],
        ['Taxa de câmbio', 'Decimal (4 casas)', 'Sim', 'PTAX de venda do dia útil anterior à emissão'],
        ['Valor em reais', 'Calculado', '—', 'Usado para prêmio, IOF e limites'],
      ]),
      P('O prêmio é cobrado em reais; a moeda original é impressa na apólice junto com a taxa usada.'),
    )],
    ['ger-num', 'GER', 'Numeração da cotação, proposta e apólice de transporte', 'CPAEI', 'RVNX', D(
      P('Formatos dos identificadores:'),
      T(['Documento', 'Formato', 'Exemplo'], [
        ['Cotação', 'COT + ano + sequencial (8)', 'COT2026-00012345'],
        ['Proposta', 'Ramo + sucursal + sequencial', '0654.01.0004567'],
        ['Apólice', 'Ramo + sucursal + sequencial + dígito', '0654.01.0001234-7'],
        ['Endosso', 'Nº da apólice + sequencial (3)', '0654.01.0001234-7/002'],
      ]),
      P('O número da apólice é gerado só na emissão e nunca é reaproveitado, mesmo em caso de cancelamento.'),
    )],
    ['ger-validade', 'GER', 'Validade da cotação de transporte', 'C', 'RVNX', D(
      P('A cotação vale por **15 dias** (avulsa: até a data prevista de embarque, o que vier primeiro). Vencida, pode ser recalculada com as tarifas vigentes, mantendo os dados informados.'),
    )],
    ['ger-cosseg', 'GER', 'Cosseguro cedido e aceito', 'PAER', 'RNX', D(
      P('Grandes riscos podem ser divididos com outras seguradoras.'),
      F([
        ['Tipo', 'Sem / cedido / aceito', 'Sim', 'Aceito = apólice emitida pela líder congênere'],
        ['Congêneres', 'Lista (código SUSEP + %)', 'Condicional', 'Soma das cotas = 100%'],
        ['Nº da apólice na líder', 'Texto', 'Condicional', 'Obrigatório no cosseguro aceito'],
      ]),
    )],
    ['ger-aceite', 'GER', 'Aceitação da proposta e prazo de resposta', 'PO', 'RVNX', D(
      P('A proposta passa pelas regras de aceitação automática; o que não passa vai para a fila da subscrição com prazo controlado.'),
      UL('Prazo de manifestação da seguradora: **15 dias** a partir do protocolo da proposta; sem manifestação, considera-se aceita.', 'Pedido de documentos ou informações suspende o prazo uma vez (pessoa física) ou mais vezes (pessoa jurídica), com registro.', 'Recusa: comunicar por escrito ao proponente e ao corretor, com a justificativa.'),
      REG('Prazos de aceitação de propostas previstos na regulamentação SUSEP de seguros de danos.'),
    )],

    /* ================= Dados do item ================= */
    ['ite-multi', 'ITE', 'Apólice com vários itens', 'CPAERI', 'RVNX', D(
      P('Uma apólice pode ter **um ou mais itens**. Cada item tem número sequencial (001, 002…) e suas próprias coberturas, limites e prêmio.'),
      T(['Produto', 'O que é um item'], [
        ['RCTR-C / RC-DC', 'Cada filial/CNPJ operador ou cada tipo de mercadoria com taxa própria'],
        ['RC-V', 'Cada veículo (cavalo, carreta, truck) segurado'],
        ['Nacional avulso', 'Cada lote/nota fiscal do embarque'],
        ['Nacional anual / internacional', 'Cada grupo de mercadoria ou percurso com taxa própria'],
      ]),
      UL('Incluir, copiar, editar e excluir item antes da emissão; após a emissão, só por endosso.', 'O número do item nunca é reaproveitado depois de excluído por endosso.', 'Limite técnico: 999 itens por apólice; acima de 50, oferecer importação por planilha.', 'O prêmio total da apólice é a soma dos itens.'),
    )],
    ['ite-import', 'ITE', 'Importação de itens por planilha', 'CPE', 'RNX', D(
      P('Para frotas e grandes embarcadores, permitir carregar os itens por planilha modelo (.xlsx/.csv).'),
      OL('Baixar o modelo com as colunas do produto.', 'Enviar o arquivo; o sistema valida linha a linha.', 'Mostrar as linhas com erro e permitir corrigir na tela ou reenviar.', 'Confirmar: os itens válidos entram na cotação.'),
    )],
    ['ite-veic', 'ITE', 'Dados do veículo transportador', 'CPAEIR', 'R', D(
      P('Para RC-V (obrigatório) e para RCTR-C/RC-DC quando a taxa ou o PGR depende da frota.'),
      F([
        ['Placa', 'Mercosul ou antiga', 'Sim', 'Consultar base veicular; placa duplicada na apólice é bloqueada'],
        ['RENAVAM', 'Numérico 11', 'Sim', 'Validar dígito'],
        ['Chassi', 'Alfanumérico 17', 'Sim', 'Sem I, O e Q'],
        ['Marca / modelo / ano', 'Lista (FIPE)', 'Sim', 'Ano modelo até 25 anos de uso (acima: subscrição)'],
        ['Tipo de veículo', 'Lista', 'Sim', 'Cavalo mecânico, carreta, bitrem, truck, toco, VUC, utilitário'],
        ['Proprietário / arrendatário', 'CPF/CNPJ', 'Sim', 'Agregado/terceiro exige vínculo com o segurado'],
        ['Rastreador', 'Sim / Não + empresa', 'Condicional', 'Obrigatório conforme PGR'],
      ]),
    )],
    ['ite-local', 'ITE', 'Filial ou base operacional do item', 'CPA', 'RN', D(
      P('Para transportadores e embarcadores com várias unidades: CNPJ da filial, endereço e UF de operação. A UF de base influencia a taxa (região de risco de roubo).'),
    )],

    /* ================= Mercadoria e embalagem ================= */
    ['mer-tipo', 'MER', 'Classificação da mercadoria transportada', 'CPAEIR', 'RVNX', D(
      P('Seleção da mercadoria a partir da tabela de grupos de risco do produto.'),
      F([
        ['Grupo de mercadoria', 'Lista', 'Sim', 'Ex.: alimentos, eletroeletrônicos, medicamentos, cigarros, autopeças, grãos'],
        ['Descrição complementar', 'Texto (200)', 'Sim', 'Texto livre sai na apólice'],
        ['Mercadoria visada', 'Calculado', '—', 'Grupos com alto índice de roubo exigem PGR reforçado'],
        ['Mercadoria excluída', 'Bloqueio', '—', 'Joias, valores, documentos, animais vivos (sem cláusula), mudanças sem relação de bens'],
      ]),
      P('A taxa e as cláusulas obrigatórias dependem do grupo (ex.: refrigerada ⇒ cláusula de avaria de refrigeração).'),
    )],
    ['mer-ncm', 'MER', 'NCM e descrição aduaneira', 'CPAI', 'X', D(
      P('No internacional, informar o código **NCM** (8 dígitos) da mercadoria, validado na tabela da Receita. A descrição aduaneira deve coincidir com a fatura comercial (commercial invoice).'),
    )],
    ['mer-emb', 'MER', 'Tipo de embalagem e acondicionamento', 'CPAI', 'VNX', D(
      F([
        ['Embalagem', 'Lista', 'Sim', 'Caixa de papelão, engradado, palete, big bag, tambor, granel, contêiner'],
        ['Contêiner', 'Sim / Não + tipo', 'Condicional', "20', 40', 40' HC, reefer, open top, flat rack"],
        ['Unitização', 'Indicador', 'Não', 'Mercadoria paletizada e filmada reduz a taxa de avaria'],
      ]),
      P('Granel e mercadoria sem embalagem exigem cláusula específica e franquia diferenciada.'),
    )],
    ['mer-usada', 'MER', 'Mercadoria nova, usada ou em mudança', 'CPA', 'VNX', D(
      P('Mercadoria usada ou bens de mudança: cobertura restrita (sem avaria particular), relação de bens obrigatória com valor de cada item e cláusula de bens usados.'),
    )],
    ['mer-valor', 'MER', 'Valor da mercadoria e base da importância segurada', 'CPAEI', 'VNX', D(
      P('A importância segurada (IS) é composta a partir do valor da mercadoria:'),
      T(['Componente', 'Regra'], [
        ['Valor da nota fiscal / fatura', 'Base obrigatória'],
        ['Frete', 'Inclui quando o segurado paga o frete'],
        ['Impostos (ICMS/IPI/II)', 'Somente com a cláusula de impostos'],
        ['Lucros esperados', 'Até 10% sobre o valor, com cláusula de lucros esperados'],
        ['Despesas', 'Despesas de importação/exportação, quando contratadas'],
      ]),
      P('Fórmula exibida ao usuário: **IS = NF + frete + impostos + lucros esperados + despesas**.'),
    )],
    ['mer-perigosa', 'MER', 'Produtos perigosos (ONU)', 'CPAI', 'RVNX', D(
      P('Indicar se a carga é perigosa e o número ONU. Carga perigosa exige: transportador habilitado (MOPP), ficha de emergência, aceitação da subscrição e, no RC, cobertura de danos ambientais apenas como adicional.'),
    )],
    ['mer-refrig', 'MER', 'Carga refrigerada ou congelada', 'CPA', 'RVNX', D(
      P('Para cargas com controle de temperatura: faixa de temperatura, equipamento (baú frigorífico/reefer) e registro de temperatura (termógrafo). A cobertura de quebra de refrigeração só vale com o termógrafo informado na averbação.'),
    )],

    /* ================= Viagem e embarque ================= */
    ['via-orig', 'VIA', 'Origem e destino do embarque', 'CPAEI', 'VNX', D(
      F([
        ['Origem', 'Cidade/UF ou país/cidade', 'Sim', 'Internacional: país, cidade e porto/aeroporto'],
        ['Destino', 'Cidade/UF ou país/cidade', 'Sim', 'Mesma regra'],
        ['Locais intermediários', 'Lista', 'Não', 'Armazéns e pontos de transbordo'],
        ['Distância estimada', 'Km (calculado)', '—', 'Entra na taxa do rodoviário'],
      ]),
      P('Percursos que passam por regiões de risco agravado (tabela da subscrição) exigem PGR e podem ter franquia maior.'),
    )],
    ['via-modal', 'VIA', 'Meio de transporte (modal)', 'CPAEI', 'RVNX', D(
      T(['Modal', 'Observação'], [
        ['Rodoviário', 'Exige transportador com RNTRC'],
        ['Ferroviário', '—'],
        ['Aéreo', 'Exige AWB/conhecimento aéreo'],
        ['Aquaviário (cabotagem, fluvial, marítimo)', 'Exige nome do navio/embarcação no internacional'],
        ['Multimodal', 'Exige OTM e lista dos trechos'],
      ]),
      P('O modal define taxa, franquia e cláusulas obrigatórias.'),
    )],
    ['via-data', 'VIA', 'Datas de embarque e previsão de chegada', 'CPAEI', 'VX', D(
      P('Data prevista do embarque e data prevista de chegada. A chegada não pode ser anterior ao embarque; diferença acima do prazo máximo do modal exige justificativa.'),
    )],
    ['via-doc', 'VIA', 'Documentos fiscais e de transporte do embarque', 'PAEI', 'VNX', D(
      F([
        ['NF-e', 'Chave de 44 dígitos', 'Sim (nacional)', 'Validar dígito e consultar na SEFAZ'],
        ['CT-e', 'Chave de 44 dígitos', 'Condicional', 'Obrigatório quando houver transportador contratado'],
        ['MDF-e', 'Chave de 44 dígitos', 'Não', 'Usado no RC e no PGR'],
        ['B/L, AWB ou CRT', 'Texto', 'Sim (internacional)', 'Conforme o modal'],
        ['Fatura comercial (invoice)', 'Número + arquivo', 'Sim (internacional)', 'PDF até 10 MB'],
      ]),
    )],
    ['via-incoterm', 'VIA', 'Incoterm da operação internacional', 'CPAI', 'X', D(
      P('O Incoterm (ICC 2020) define a partir de onde o risco é do segurado e, portanto, o início e o fim da cobertura.'),
      T(['Incoterm', 'Quem contrata o seguro (regra do produto)', 'Início do risco do comprador'], [
        ['EXW, FCA, FAS, FOB', 'Importador', 'Na entrega ao transportador/embarque'],
        ['CFR, CPT', 'Importador', 'No embarque (frete pago pelo vendedor)'],
        ['CIF, CIP', 'Exportador (obrigado a segurar)', 'Seguro em favor do comprador'],
        ['DAP, DPU, DDP', 'Exportador', 'No destino'],
      ]),
      P('Se o Incoterm indicar que o risco não é do segurado no trecho informado, mostrar alerta e não permitir incluir esse trecho.'),
    )],
    ['via-transb', 'VIA', 'Transbordo, armazenagem e permanência', 'CPA', 'VNX', D(
      P('Informar transbordos e armazenagens intermediárias. Cobertura de permanência em armazém limitada a **30 dias** (nacional) e **60 dias** (internacional, no porto/aeroporto de destino); acima disso, só por cláusula.'),
    )],
    ['via-percursos', 'VIA', 'Percursos e UFs de operação do transportador', 'CPAER', 'R', D(
      P('No RC do transportador, informar as UFs ou rotas atendidas e o percentual do faturamento por rota. Rotas com alto índice de roubo de cargas (ex.: eixo SP–RJ) recebem agravo e exigências de PGR.'),
    )],
    ['via-transportadora', 'VIA', 'Transportadora contratada pelo embarcador', 'PAI', 'VNX', D(
      P('CNPJ, nome e RNTRC da transportadora. Transportadora sem RNTRC ativo gera alerta. A informação é usada para regresso em caso de sinistro e para checar se o transportador tem seu próprio RCTR-C.'),
    )],

    /* ================= Coberturas ================= */
    ['cob-rctr', 'COB', 'Cobertura básica RCTR-C', 'CPAERI', 'R', D(
      P('Garante o reembolso das reparações pecuniárias pelas quais o transportador for responsável por **perdas ou danos à carga** de terceiros durante o transporte rodoviário, decorrentes de:'),
      UL('Colisão, capotagem, abalroamento, tombamento do veículo transportador.', 'Incêndio ou explosão no veículo.', 'Incêndio ou explosão nos depósitos/armazéns do transportador durante a viagem (cláusula).'),
      P('==Seguro obrigatório== para o transportador rodoviário de cargas; a apólice é única por transportador e deve observar o PGR acordado.'),
      REG('Lei 14.599/2023; regras do CNSP/SUSEP para RCTR-C (ex.: Res. CNSP 472/2024).'),
    )],
    ['cob-rcdc', 'COB', 'Cobertura básica RC-DC', 'CPAERI', 'R', D(
      P('Garante a responsabilidade do transportador pelo **desaparecimento da carga** em consequência de roubo, furto qualificado, apropriação indébita, estelionato e extorsão, durante o transporte e nas paradas previstas.'),
      UL('Condicionada ao cumprimento do **Plano de Gerenciamento de Risco (PGR)**.', 'Tornou-se obrigatória com a Lei 14.599/2023 (antes era facultativa — RCF-DC).'),
      REG('Lei 14.599/2023; normas CNSP/SUSEP para RC-DC.'),
    )],
    ['cob-rcv', 'COB', 'Cobertura básica RC-V', 'CPAERI', 'R', D(
      P('Responsabilidade civil do transportador por **danos corporais e materiais causados a terceiros** pelo veículo transportador (cavalo e implemento) em acidentes de trânsito.'),
      F([
        ['Danos materiais', 'Valor', 'Sim', 'Limite mínimo conforme regulamentação'],
        ['Danos corporais', 'Valor', 'Sim', 'Idem'],
        ['Danos morais', 'Valor', 'Não', 'Adicional, até 20% dos corporais'],
      ]),
    )],
    ['cob-rcta', 'COB', 'Cobertura básica RCTA-C', 'CPAERI', 'R', D(
      P('Responsabilidade civil do transportador aéreo por perdas e danos à carga transportada, conforme o conhecimento aéreo, limitada aos valores declarados.'),
    )],
    ['cob-rctrvi', 'COB', 'Cobertura RCTR-VI (Carta Azul)', 'CPAERI', 'R', D(
      P('Responsabilidade civil do transportador rodoviário em **viagem internacional** (Mercosul) por danos à carga. Emissão do certificado conhecido como **Carta Azul**, exigido na fronteira.'),
      UL('Informar os países do percurso (Argentina, Paraguai, Uruguai, Chile, Bolívia…).', 'Certificado impresso em português e espanhol.'),
    )],
    ['cob-adic-rc', 'COB', 'Coberturas adicionais do RC do transportador', 'CPAEI', 'R', D(
      T(['Adicional', 'Produto', 'Observação'], [
        ['Avaria/quebra da carga por causas externas', 'RCTR-C', 'Com franquia'],
        ['Carga e descarga, içamento', 'RCTR-C', 'Operações com equipamento do transportador'],
        ['Danos ambientais por carga perigosa', 'RCTR-C / RC-V', 'Exige subscrição'],
        ['Despesas de contenção e salvamento', 'RCTR-C / RC-DC', 'Até 10% da IS'],
        ['Roubo em depósito', 'RC-DC', 'Depósito com vigilância 24h'],
      ]),
    )],
    ['cob-basica-carga', 'COB', 'Cobertura básica de carga (ampla ou restrita)', 'CPAERI', 'VNX', D(
      P('Para o embarcador/dono da carga (ramos de transporte nacional e internacional):'),
      T(['Cobertura', 'O que garante', 'Equivalente internacional'], [
        ['**Ampla (A)**', 'Todos os riscos de perda ou dano material, salvo exclusões', 'ICC (A)'],
        ['**Restrita (B)**', 'Riscos nomeados: acidente com o veículo, incêndio, explosão, alijamento, entrada de água', 'ICC (B)'],
        ['**Restrita (C)**', 'Riscos nomeados mais restritos: acidente com o veículo, incêndio, explosão', 'ICC (C)'],
      ]),
      P('Somente uma cobertura básica por item. Mercadoria usada só aceita Restrita.'),
    )],
    ['cob-roubo', 'COB', 'Adicional de roubo e furto de carga', 'CPAEI', 'VNX', D(
      P('Roubo/furto qualificado da carga durante a viagem. Disponível como adicional à básica restrita e já incluso na ampla para alguns grupos (configurável).'),
      UL('Exige PGR quando o valor por embarque ultrapassar o limite sem gerenciamento.', 'Franquia mínima de 10% do prejuízo para mercadoria visada.'),
    )],
    ['cob-adic-carga', 'COB', 'Coberturas adicionais da carga', 'CPAEI', 'VNX', D(
      T(['Adicional', 'Regra'], [
        ['Avaria particular', 'Só com cobertura restrita'],
        ['Água doce e chuva', '—'],
        ['Quebra de refrigeração', 'Exige termógrafo'],
        ['Greves, tumultos e comoções civis', 'Internacional: Institute Strikes Clauses'],
        ['Guerra', 'Somente aquaviário e aéreo internacional'],
        ['Contêiner', 'Danos ao contêiner do segurado'],
      ]),
    )],
    ['cob-icc', 'COB', 'Cláusulas do Institute (ICC) no internacional', 'CPAI', 'X', D(
      P('No internacional, as coberturas podem ser contratadas pelas cláusulas do Institute of London Underwriters (ICC A, B, C; Air Cargo; War; Strikes). A apólice imprime a cláusula em português e o nome original.'),
    )],
    ['cob-despesas', 'COB', 'Despesas de salvamento e de remoção', 'CPAE', 'RVNX', D(
      P('Despesas razoáveis para evitar ou minimizar o sinistro e para remover a carga. Limite: até **10% da importância segurada** do item, sem franquia, acima do limite da cobertura básica.'),
    )],
    ['cob-elegib', 'COB', 'Regras de combinação de coberturas', 'CPER', 'RVNX', D(
      P('Validações ao escolher as coberturas:'),
      UL('RCTR-C e RC-DC exigem RNTRC ativo e, no RC-DC, PGR informado.', 'RC-V exige ao menos um veículo como item.', 'Ampla e Restrita são exclusivas entre si.', 'Guerra só com modal aéreo ou aquaviário.', 'Na renovação, manter as coberturas da apólice anterior e destacar as que foram retiradas do produto.'),
    )],

    /* ================= Limites, franquias e POS ================= */
    ['lim-lmg', 'LIM', 'LMG — limite máximo de garantia por veículo/embarque', 'CPAERI', 'RN', D(
      P('Limite máximo que a seguradora responde **por evento** (um veículo ou um embarque).'),
      F([
        ['LMG por veículo', 'Valor', 'Sim', 'RCTR-C e RC-DC; acima de R$ 1,5 mi exige escolta (PGR)'],
        ['LMG por tipo de mercadoria', 'Tabela', 'Não', 'Pode ser menor para mercadoria visada'],
        ['LMG por depósito', 'Valor', 'Condicional', 'Quando houver cobertura em armazém'],
      ]),
      P('Averbação com valor acima do LMG: aceita até o LMG e gera alerta de embarque descoberto ao segurado.'),
    )],
    ['lim-is-emb', 'LIM', 'Importância segurada do embarque avulso', 'CPAEI', 'VX', D(
      P('Na avulsa, a IS é o valor do embarque calculado em Mercadoria e embalagem. Limites:'),
      UL('Mínimo de R$ 5.000,00.', 'Máximo sem consulta: R$ 3.000.000,00 (rodoviário) e R$ 10.000.000,00 (aquaviário/aéreo).', 'Acima, a proposta vai para a subscrição.'),
    )],
    ['lim-acum', 'LIM', 'Limite de acúmulo em armazém, porto ou aeroporto', 'CPA', 'NX', D(
      P('Limite para a soma dos embarques parados no mesmo local ao mesmo tempo (acúmulo). Excesso deve ser comunicado e pode ter prêmio adicional.'),
    )],
    ['lim-pos', 'LIM', 'Franquia e POS por cobertura', 'CPAEI', 'RVNX', D(
      P('Franquia em valor ou participação obrigatória do segurado (**POS**) em percentual do prejuízo, o que for maior.'),
      T(['Cobertura', 'POS', 'Franquia mínima'], [
        ['Básica ampla / RCTR-C', '—', 'R$ 1.000,00'],
        ['Roubo / RC-DC', '10% do prejuízo', 'R$ 5.000,00'],
        ['Avaria / quebra', '10% do prejuízo', 'R$ 2.000,00'],
        ['Quebra de refrigeração', '20% do prejuízo', 'R$ 3.000,00'],
      ]),
      P('A franquia pode ser reduzida por alçada, com aumento de taxa.'),
    )],
    ['lim-alcada', 'LIM', 'Alçadas de aceitação por valor', 'CPO', 'RVNX', D(
      T(['Faixa de IS / LMG', 'Quem aprova'], [
        ['Até R$ 500 mil', 'Automático'],
        ['R$ 500 mil a R$ 3 mi', 'Subscritor da sucursal'],
        ['R$ 3 mi a R$ 10 mi', 'Gerente técnico de transportes'],
        ['Acima de R$ 10 mi', 'Diretoria + resseguro facultativo'],
      ]),
    )],

    /* ================= Gerenciamento de risco ================= */
    ['pgr-plano', 'PGR', 'Plano de gerenciamento de risco (PGR)', 'CPAERI', 'RN', D(
      P('Regras de gerenciamento de risco que o segurado se obriga a cumprir, por faixa de valor da carga por veículo:'),
      T(['Valor por veículo', 'Exigência mínima'], [
        ['Até R$ 100 mil', 'Consulta do motorista em gerenciadora'],
        ['R$ 100 mil a R$ 500 mil', 'Consulta + rastreamento com monitoramento 24h'],
        ['R$ 500 mil a R$ 1,5 mi', 'Rastreamento + isca eletrônica + rota pré-definida'],
        ['Acima de R$ 1,5 mi', 'Tudo acima + escolta armada'],
      ]),
      P('O PGR é anexo da apólice e é impresso junto com ela. ==No RCTR-C e RC-DC, o PGR é condição da cobertura.=='),
    )],
    ['pgr-rastreio', 'PGR', 'Rastreamento e gerenciadora de risco', 'CPAE', 'RN', D(
      F([
        ['Gerenciadora', 'Lista', 'Sim', 'Empresas homologadas pela seguradora'],
        ['Tecnologia', 'Lista', 'Sim', 'Satelital, GPRS, híbrido'],
        ['Isca eletrônica', 'Sim / Não', 'Condicional', 'Exigida acima da faixa do PGR'],
      ]),
    )],
    ['pgr-motorista', 'PGR', 'Consulta e cadastro de motoristas', 'PA', 'RN', D(
      P('Motorista deve ter cadastro válido na gerenciadora (validade de 90 dias para agregados e terceiros; 12 meses para funcionários). A apólice registra a exigência; a seguradora pode consultar o histórico em sinistro.'),
    )],
    ['pgr-descumpr', 'PGR', 'Tratamento do descumprimento do PGR', 'AO', 'RN', D(
      P('Descumprimento do PGR comprovado no sinistro pode levar à perda de direito à indenização ou à aplicação de POS agravada, conforme as condições gerais. O sistema de sinistros deve receber o PGR vigente na data do embarque.'),
    )],

    /* ================= Averbação ================= */
    ['ave-elet', 'AVE', 'Averbação eletrônica de embarques', 'AEO', 'RNX', D(
      P('Na apólice anual, cada embarque é informado à seguradora por **averbação**. Canais:'),
      UL('Envio automático do XML de **CT-e/MDF-e** (RC) ou **NF-e** (embarcador) via webservice ou empresa de averbação.', 'Upload de arquivo em lote.', 'Digitação no portal (exceção).'),
      P('Cada averbação gera um número de protocolo e é validada: vigência, LMG, mercadoria aceita, PGR por faixa de valor.'),
    )],
    ['ave-prazo', 'AVE', 'Prazo de averbação e embarques não averbados', 'AO', 'RNX', D(
      P('A averbação deve ser feita **antes do início da viagem** (ou no máximo até o prazo previsto nas condições). Embarques não averbados não estão cobertos; averbação após o sinistro é recusada. O segurado recebe alerta diário de documentos emitidos sem averbação.'),
    )],
    ['ave-fatura', 'AVE', 'Faturamento mensal das averbações', 'AEO', 'RNX', D(
      P('O prêmio da apólice anual é cobrado por **fatura mensal** com base nas averbações do mês (valor × taxa), respeitando o prêmio mínimo mensal. A fatura lista as averbações e pode ser contestada em até 10 dias.'),
    )],
    ['ave-ddr', 'AVE', 'Dispensa de direito de regresso (DDR)', 'PAE', 'N', D(
      P('Registro de DDR concedida ao transportador, quando prevista em contrato e aceita pela seguradora. ==Validar com o jurídico o tratamento após a Lei 14.599/2023==, que mudou a contratação do seguro do transportador.'),
    )],

    /* ================= Prêmio, IOF e pagamento ================= */
    ['pre-taxa', 'PRE', 'Cálculo do prêmio de transporte', 'CPAER', 'RVNX', D(
      P('Prêmio líquido = **IS (ou valor averbado) × taxa** do item, com agravos e descontos:'),
      UL('Taxa base por produto × modal × grupo de mercadoria.', 'Agravo por região/rota, mercadoria visada e idade do veículo.', 'Desconto por PGR reforçado e boa experiência (renovação).', 'Carregamento de comissão.'),
      P('Exibir na cotação a memória de cálculo por item.'),
    )],
    ['pre-iof', 'PRE', 'IOF sobre o prêmio de transporte', 'CPAEIR', 'RVNX', D(
      T(['Operação', 'Alíquota IOF'], [
        ['Seguros de danos — transporte nacional e RC', '7,38%'],
        ['Transporte internacional de mercadorias', '0% (alíquota zero)'],
      ]),
      P('O IOF incide sobre o prêmio líquido + adicional de fracionamento. Na fatura de averbação, o IOF é calculado por fatura.'),
      REG('Decreto 6.306/2007 (Regulamento do IOF) — validar alíquotas vigentes com o fiscal.'),
    )],
    ['pre-min', 'PRE', 'Prêmio mínimo e custo de apólice', 'CPAE', 'RVNX', D(
      P('Prêmio mínimo por apólice avulsa (R$ 150,00), por apólice anual (mensal mínimo de R$ 300,00) e por endosso com cobrança (R$ 50,00). Custo de emissão não cobrado (configurável).'),
    )],
    ['pre-pag', 'PRE', 'Forma e parcelamento do pagamento', 'PAER', 'RVNX', D(
      F([
        ['Forma', 'Lista', 'Sim', 'Boleto, débito em conta, cartão (avulsa), PIX'],
        ['Parcelas', 'Numérico', 'Sim', 'Avulsa: à vista; RC anual: até 10x; anual com averbação: fatura mensal'],
        ['Vencimento da 1ª parcela', 'Data', 'Sim', 'Até 30 dias da emissão'],
        ['Juros de fracionamento', 'Calculado', '—', 'Tabela de fracionamento do produto'],
      ]),
    )],
    ['pre-pix', 'PRE', 'Pagamento por PIX na apólice avulsa', 'PAI', 'V', D(
      P('Na avulsa, gerar QR Code PIX com validade de 24 horas. A apólice só é emitida após a confirmação do pagamento — ou emitida com vigência condicionada, conforme a parametrização do produto.'),
    )],
    ['pre-inad', 'PRE', 'Inadimplência e cancelamento por falta de pagamento', 'AEO', 'RN', D(
      P('Parcela vencida: aviso ao segurado e ao corretor no 1º e no 10º dia. Após o prazo das condições gerais, ajustar a vigência à tabela de prazo curto ou cancelar, com comunicação formal.'),
    )],

    /* ================= Cláusulas ================= */
    ['cla-lista', 'CLA', 'Seleção de cláusulas da apólice', 'CPAERI', 'RVNX', D(
      P('Cláusulas vinculadas ao produto: **obrigatórias** (entram sempre), **automáticas** (entram por regra — ex.: mercadoria refrigerada) e **opcionais** (marcadas pelo usuário).'),
      UL('Cada cláusula tem código, título, texto e versão.', 'A apólice imprime a versão vigente na emissão.', 'Na renovação, indicar as cláusulas que mudaram de versão.'),
    )],
    ['cla-lucros', 'CLA', 'Cláusula de lucros esperados', 'CPA', 'VNX', D(
      P('Permite incluir até 10% do valor da mercadoria na IS a título de lucros esperados. Só com a mercadoria nova e para embarcador/importador.'),
    )],
    ['cla-impostos', 'CLA', 'Cláusula de impostos suspensos e tributos', 'CPA', 'VNX', D(
      P('Inclui na IS os impostos (ICMS, IPI, II) incidentes sobre a mercadoria e não recuperáveis em caso de sinistro.'),
    )],
    ['cla-usada', 'CLA', 'Cláusula de mercadoria usada e bens de mudança', 'CPA', 'VNX', D(
      P('Restringe a cobertura (sem avaria particular, sem desgaste) e exige relação de bens. Entra automaticamente quando a mercadoria é usada.'),
    )],
    ['cla-granel', 'CLA', 'Cláusula de granéis e quebra natural', 'CPA', 'NX', D(
      P('Para granéis sólidos e líquidos: estabelece a tolerância de quebra natural (ex.: 0,5% em grãos) que não é indenizável.'),
    )],
    ['cla-refrig', 'CLA', 'Cláusula de mercadoria refrigerada', 'CPA', 'RVNX', D(
      P('Cobre deterioração por quebra do equipamento de refrigeração por mais de 24 horas consecutivas, desde que comprovada pelo termógrafo.'),
    )],
    ['cla-pgr', 'CLA', 'Cláusula de gerenciamento de risco', 'CPAE', 'RN', D(
      P('Texto que vincula o PGR à apólice e descreve as consequências do descumprimento. Obrigatória no RCTR-C e no RC-DC.'),
    )],
    ['cla-benef', 'CLA', 'Cláusula de beneficiário', 'PAE', 'VNX', D(
      P('Entra automaticamente quando o beneficiário é diferente do segurado (ver Dados do segurado).'),
    )],

    /* ================= Dados da renovação ================= */
    ['ren-anterior', 'REN', 'Apólice anterior', 'CPR', 'RNX', D(
      P('Identificação da apólice que está sendo renovada.'),
      F([
        ['Tipo de renovação', 'Lista', 'Sim', 'Renovação própria (mesma seguradora) ou de congênere'],
        ['Nº da apólice anterior', 'Texto', 'Sim', 'Própria: pesquisar e carregar os dados; congênere: digitado'],
        ['Seguradora anterior', 'Lista (código SUSEP)', 'Condicional', 'Obrigatória na renovação de congênere'],
        ['Fim da vigência anterior', 'Data', 'Sim', 'O início da nova vigência deve ser o dia seguinte (sem lacuna)'],
      ]),
      P('Renovação com lacuna de cobertura (mais de 1 dia) é tratada como seguro novo: sem desconto de renovação e sujeita a nova análise.'),
    )],
    ['ren-item-ant', 'REN', 'Número do item na apólice anterior', 'CPR', 'RNX', D(
      P('Para cada item da nova apólice, informar o **item correspondente na apólice anterior** (vínculo item a item).'),
      F([
        ['Item anterior', 'Numérico (3)', 'Condicional', 'Obrigatório para itens que já existiam; vazio = item novo'],
        ['Situação', 'Calculado', '—', 'Renovado / novo / não renovado'],
      ]),
      UL('O vínculo leva o histórico de sinistros do item para o cálculo do desconto.', 'Itens da apólice anterior sem correspondência aparecem como "não renovados" para confirmação.', 'Na impressão, mostrar "Item 002 (antes item 005)".'),
    )],
    ['ren-sinistr', 'REN', 'Sinistralidade da vigência anterior', 'CR', 'RNX', D(
      P('Mostrar prêmio pago, sinistros pagos e pendentes e a sinistralidade (sinistros ÷ prêmio) da vigência anterior por item e no total. Sinistralidade acima de 70% bloqueia a renovação automática e vai para a subscrição.'),
    )],
    ['ren-auto', 'REN', 'Renovação automática e aviso prévio', 'RO', 'RNX', D(
      P('Gerar a proposta de renovação **60 dias** antes do fim da vigência para apólices elegíveis (sem sinistralidade alta, sem pendência financeira). Avisar segurado e corretor com 60 e 30 dias de antecedência.'),
    )],
    ['ren-cond', 'REN', 'Mudanças de condições na renovação', 'CPR', 'RNX', D(
      P('Comparativo "vigência anterior × nova" com: coberturas, LMG, franquias, taxa, cláusulas e PGR. Destacar o que mudou e exigir ciência do corretor quando houver redução de cobertura.'),
    )],
    ['ren-congenere', 'REN', 'Documentos da renovação de congênere', 'PR', 'RNX', D(
      P('Na renovação de outra seguradora, anexar a cópia da apólice anterior e a declaração de sinistralidade (loss record) dos últimos 3 anos.'),
    )],

    /* ================= Dados do endosso ================= */
    ['end-tipos', 'END', 'Tipos de endosso de transporte', 'E', 'RVNX', D(
      T(['Tipo', 'Prêmio', 'Observação'], [
        ['Alteração cadastral', 'Sem prêmio', 'Endereço, razão social, contatos'],
        ['Inclusão de item', 'Cobrança', 'Pro rata da vigência restante'],
        ['Exclusão de item', 'Restituição', 'Pro rata ou prazo curto'],
        ['Alteração de LMG / IS', 'Cobrança ou restituição', 'Recalcula o item'],
        ['Inclusão/exclusão de cobertura ou cláusula', 'Conforme o caso', '—'],
        ['Alteração de PGR', 'Sem prêmio ou com desconto', 'Exige aprovação da subscrição'],
        ['Transferência de corretagem', 'Sem prêmio', 'Ver Dados do corretor'],
        ['Cancelamento', 'Restituição', 'Ver regra de cancelamento'],
      ]),
    )],
    ['end-calc', 'END', 'Cálculo do prêmio do endosso', 'E', 'RVNX', D(
      P('Prêmio do endosso = diferença entre o prêmio anual novo e o anterior × (dias restantes ÷ dias da vigência). IOF sobre a diferença. Restituições abaixo de R$ 10,00 não são pagas.'),
    )],
    ['end-vig', 'END', 'Data de início do endosso', 'E', 'RVNX', D(
      P('O endosso vale a partir da data informada, que não pode ser anterior à data do pedido (exceto alteração cadastral) nem posterior ao fim da vigência. Endosso retroativo com sinistro no período é bloqueado.'),
    )],
    ['end-cancel', 'END', 'Endosso de cancelamento', 'EO', 'RVNX', D(
      P('Cancelamento a pedido do segurado ou da seguradora:'),
      UL('A pedido do segurado: restituição pela **tabela de prazo curto**.', 'Pela seguradora: restituição **pro rata** e comunicação prévia.', 'Apólice com averbação: cancelamento só após faturar as averbações até a data.', 'Seguros obrigatórios do transportador: alerta de que o cancelamento deixa o RNTRC sem o seguro exigido.'),
    )],
    ['end-avulsa', 'END', 'Endosso na apólice avulsa', 'E', 'VX', D(
      P('Na avulsa, endossos permitidos apenas **antes do início da viagem**, exceto prorrogação de prazo de viagem e correção de dados do documento fiscal. Após a viagem, só endosso de correção cadastral.'),
    )],
    ['end-item', 'END', 'Endosso de itens: inclusão, exclusão e alteração', 'E', 'RN', D(
      P('Tela do endosso mostra os itens da apólice com a situação (vigente, excluído). Item incluído por endosso recebe o próximo número livre; item alterado mantém o número e registra a versão anterior para consulta.'),
    )],

    /* ================= Impressão e documentos ================= */
    ['imp-apolice', 'IMP', 'Impressão da apólice de transporte', 'AI', 'RVNX', D(
      P('Documento PDF com:'),
      OL('Cabeçalho com logo, produto, ramo SUSEP, nº da apólice e da proposta.', 'Dados do segurado, corretor e vigência.', 'Itens com coberturas, IS/LMG, franquias e prêmio.', 'Cláusulas e PGR (anexos).', 'Demonstrativo de prêmio e IOF.', 'Ouvidoria, SAC e site da SUSEP para consulta.', 'QR Code para autenticação do documento.'),
    )],
    ['imp-cert', 'IMP', 'Certificado de seguro do embarque', 'AI', 'VX', D(
      P('Na avulsa e no internacional, emitir o **certificado de seguro** do embarque (exigido por bancos e compradores), bilíngue (português/inglês) quando internacional, com número do certificado, viagem, mercadoria, IS e coberturas.'),
    )],
    ['imp-proposta', 'IMP', 'Impressão da proposta', 'PI', 'RVNX', D(
      P('PDF da proposta com todos os dados informados, declaração do proponente, campo de assinatura (ou registro da assinatura eletrônica) e protocolo com data/hora de recebimento.'),
    )],
    ['imp-endosso', 'IMP', 'Impressão do endosso', 'EI', 'RVNX', D(
      P('PDF do endosso com o tipo, o que mudou (antes × depois), a data de início e o demonstrativo de prêmio ou restituição.'),
    )],
    ['imp-boleto', 'IMP', 'Boletos, faturas e QR Code PIX', 'AEI', 'RVNX', D(
      P('Boletos das parcelas e fatura mensal de averbações. Linha digitável e QR Code PIX no mesmo documento.'),
    )],
    ['imp-cg', 'IMP', 'Condições gerais e especiais anexas', 'AI', 'RVNX', D(
      P('Anexar as condições gerais, especiais e particulares da versão vigente, com o número do processo SUSEP do produto no rodapé de cada página.'),
    )],
    ['imp-envio', 'IMP', 'Envio dos documentos por e-mail e portal', 'AEIO', 'RVNX', D(
      P('Após a emissão, enviar apólice, boletos e certificados ao segurado e ao corretor por e-mail e disponibilizar no portal. Registrar o envio (data/hora, destinatário, status de entrega).'),
    )],
    ['imp-averb', 'IMP', 'Extrato de averbações', 'IO', 'RNX', D(
      P('Relatório por período com todas as averbações: documento, data, origem/destino, valor, prêmio e situação. Exportável em PDF e planilha.'),
    )],

    /* ================= Regulatório e controles ================= */
    ['reg-sro', 'REG', 'Registro das operações no SRO', 'AEO', 'RVNX', D(
      P('Registrar as apólices, endossos e averbações no **Sistema de Registro de Operações (SRO)**, nos prazos definidos pela SUSEP, por meio da registradora contratada. Tratar retornos de erro e reenvio.'),
      REG('Res. CNSP 383/2020 e normas SUSEP do SRO.'),
    )],
    ['reg-pld', 'REG', 'Prevenção à lavagem de dinheiro (PLD/FT)', 'PAEO', 'RVNX', D(
      P('Regras de monitoramento: pagamento por terceiros, IS incompatível com o porte do segurado, PEP e beneficiário final. Ocorrências suspeitas vão para a área de compliance, que comunica ao COAF quando aplicável.'),
      REG('Circular SUSEP 612/2020.'),
    )],
    ['reg-sancoes', 'REG', 'Listas de sanções e países embargados', 'CPAEO', 'X', D(
      P('No internacional, verificar segurado, beneficiário, transportador, navio e países de origem/destino/trânsito nas listas de sanções (ONU, OFAC, UE). Resultado positivo bloqueia a cotação.'),
    )],
    ['reg-lgpd', 'REG', 'Proteção de dados pessoais (LGPD)', 'CPAO', 'RVNX', D(
      P('Coletar só os dados necessários, informar a finalidade e a base legal, registrar consentimentos de comunicação e permitir atender pedidos do titular (acesso, correção, eliminação quando cabível). Mascarar CPF em telas de consulta.'),
    )],
    ['reg-ouvid', 'REG', 'SAC, ouvidoria e informações ao consumidor', 'AIO', 'RVNX', D(
      P('Os documentos devem trazer os canais de SAC, ouvidoria e o link de consulta de produtos e corretores na SUSEP.'),
    )],
    ['reg-audit', 'REG', 'Trilha de auditoria da emissão', 'O', 'RVNX', D(
      P('Registrar quem, quando e o quê em cada cotação, proposta, emissão, endosso e averbação, com guarda mínima de 5 anos após o fim da vigência.'),
    )],
    ['reg-antt', 'REG', 'Comunicação à ANTT e consulta de seguro do RNTRC', 'AEO', 'R', D(
      P('Disponibilizar as informações exigidas para comprovação dos seguros obrigatórios vinculados ao RNTRC (apólice, vigência, coberturas). Cancelamentos devem ser comunicados conforme a regulamentação.'),
      REG('Lei 14.599/2023 e regulamentação da ANTT.'),
    )],
  ];

  /* ----- Projetos ----- */
  const PROJETOS = [
    {
      name: 'Produtos de RC de Transporte',
      description: 'Novo fluxo de cotação, emissão, endosso e renovação dos seguros obrigatórios e facultativos do transportador (RCTR-C, RC-DC, RC-V, RCTA-C e RCTR-VI), adequado à Lei 14.599/2023.',
      ramos: ['R'],
      skip: ['seg-pep', 'ite-import', 'reg-antt', 'ren-congenere'],
      backlog: ['cob-rctrvi', 'via-percursos', 'pgr-motorista'],
      partial: { 'pgr-motorista': ['proposta'], 'imp-envio': ['apolice', 'impressao'], 'cor-cocor': ['proposta', 'apolice'], 'ren-auto': ['renovacao'] },
      produtos: {
        all: [['953', 'RCTR-C Rodoviário de Carga'], ['954', 'RC-DC Desaparecimento de Carga'], ['955', 'RC-V Veículo'], ['956', 'RCTA-C Aéreo de Carga'], ['957', 'RCTR-VI Carta Azul']],
        only: { PGR: ['953', '954'], ITE: ['953', '954', '955'], AVE: ['953', '954', '956'], MER: ['953', '954', '956', '957'], VIA: ['953', '954', '957'], LIM: ['953', '954', '956', '957'], CLA: ['953', '954', '957'] },
      },
    },
    {
      name: 'Cotador de Apólice Avulsa — Transporte Nacional',
      description: 'Cotador rápido para o embarcador contratar o seguro de um único embarque (apólice avulsa), com emissão e certificado na hora e pagamento por PIX.',
      ramos: ['V'],
      drop: ['renovacao'],
      skip: ['seg-pep', 'cor-cocor', 'via-transb', 'reg-ouvid'],
      backlog: ['ave-ddr', 'cla-granel'],
      partial: { 'imp-cert': ['apolice'], 'cob-adic-carga': ['cotacao', 'proposta'], 'pre-pag': ['proposta'] },
      produtos: {
        all: [['961', 'Avulso Rodoviário'], ['962', 'Avulso Aéreo'], ['963', 'Avulso Cabotagem']],
        only: { CLA: ['961', '963'], MER: ['961', '962', '963'], PRE: ['961', '962', '963'] },
      },
    },
    {
      name: 'Transporte Internacional — Importação e Exportação',
      description: 'Cotação e emissão de apólices avulsas e abertas de transporte internacional (marítimo, aéreo e rodoviário), com Incoterms, moeda estrangeira e certificado bilíngue.',
      ramos: ['X'],
      skip: ['ren-congenere', 'lim-acum', 'reg-lgpd', 'ave-fatura'],
      partial: { 'reg-sancoes': ['cotacao', 'proposta'], 'cla-granel': ['cotacao'], 'ren-cond': ['renovacao'] },
      produtos: {
        all: [['971', 'Importação Avulsa'], ['972', 'Exportação Avulsa'], ['973', 'Embarque Aéreo Internacional'], ['974', 'Importação Apólice Aberta']],
        only: { AVE: ['974'], REN: ['974'], VIA: ['971', '972', '973', '974'], MER: ['971', '972', '974'] },
      },
    },
    {
      name: 'Transporte Nacional Anual — Averbação',
      description: 'Apólice anual do embarcador com averbação eletrônica de NF-e, faturamento mensal e PGR. Projeto em fase inicial: ainda faltam vários blocos.',
      ramos: ['N'],
      skip: ['ave-ddr', 'cla-granel', 'cla-lucros', 'cla-impostos', 'imp-averb', 'pgr-descumpr', 'ren-congenere', 'ren-sinistr', 'end-item', 'reg-pld', 'cob-adic-carga', 'mer-refrig', 'lim-acum', 'via-transb'],
      partial: { 'ave-elet': ['apolice'], 'pre-taxa': ['cotacao', 'proposta'], 'ite-multi': ['cotacao', 'proposta', 'apolice'], 'ren-auto': ['renovacao'] },
      produtos: {
        all: [['964', 'Nacional Anual Embarcador'], ['965', 'Nacional Anual Vendas CIF']],
        only: { AVE: ['964', '965'], PGR: ['964'] },
      },
    },
  ];

  /** Cria (ou reaproveita) tudo. Retorna { created, existing, reqs } para a mensagem ao usuário. */
  function run() {
    const st = Store.state, key = s => UI.normalizeText(s);
    const R = {}, B = {};
    Object.entries(RAMOS).forEach(([k, n]) => { R[k] = (st.ramos.find(x => key(x.name) === key(n)) || Store.createRamo(n)).id; });
    Object.entries(BLOCOS).forEach(([k, n]) => { B[k] = (st.blocos.find(x => key(x.name) === key(n)) || Store.createBloco(n)).id; });
    const REQ = {};
    let newReqs = 0;
    // Marcação “Existe no sistema core”: o que é comum a qualquer ramo (cadastro, corretor, numeração,
    // IOF, parcelamento, endossos, renovação, impressão, regulatório) já está desenvolvido no core;
    // o que é próprio de transporte (coberturas RC, averbação, PGR, mercadoria, viagem…) precisa ser desenvolvido.
    // Alguns itens ficam sem avaliação, para mostrar esse caso no painel Desenvolvimento.
    const CORE_SIM = new Set(('seg-doc seg-nome seg-end seg-contato seg-cnae seg-pep seg-benef seg-fin ' +
      'cor-reg cor-doc cor-com cor-cocor cor-troca ger-produto ger-vig ger-moeda ger-num ger-validade ger-cosseg ger-aceite ' +
      'ite-multi ite-import ite-local lim-pos lim-alcada pre-iof pre-min pre-pag pre-pix pre-inad cla-lista cla-benef ' +
      'ren-anterior ren-item-ant ren-sinistr ren-auto ren-cond end-tipos end-calc end-vig end-cancel end-item ' +
      'imp-apolice imp-proposta imp-endosso imp-boleto imp-cg imp-envio reg-sro reg-pld reg-sancoes reg-lgpd reg-ouvid reg-audit').split(' '));
    const CORE_NI = new Set('ren-congenere end-avulsa ger-vig-avulsa mer-usada cla-usada via-transportadora imp-cert cob-despesas'.split(' '));
    const coreOf = k => CORE_SIM.has(k) ? true : CORE_NI.has(k) ? null : false;
    // Existe no cotador: o que é de cotação/cálculo comum já está no cotador; o específico de transporte, não
    const COT_AREA = /^(seg|cor|ger|ite|pre|lim|cob)-/;
    const cotOf = k => CORE_NI.has(k) ? null : COT_AREA.test(k) ? CORE_SIM.has(k) : k.startsWith('imp-') ? false : null;
    // Status do requisito: os comuns (já no core) estão completos; os de transporte variam — dá para ver o painel por status
    const CYCLE = ['definicao', 'aprovacao', 'completo', 'revisao', 'definicao', 'completo', 'aprovacao'];
    const statusOf = (k, i) => CORE_SIM.has(k) ? (i % 6 === 0 ? 'aprovacao' : 'completo') : CYCLE[i % CYCLE.length];
    REQS.forEach(([k, bl, name, secs, ramos, desc], i) => {
      const sections = [...secs].map(c => SEC[c]);
      const bloco = B[bl];
      const c = Store.findNameConflict(name, sections, null, bloco);
      // Requisito do exemplo que já existe: só preenche a marcação se ainda não foi avaliada (não sobrescreve a sua)
      if (c) { REQ[k] = c.req;
        if (Store.coreValue(c.req.core) === null && coreOf(k) !== null) Store.setCore(c.req.id, coreOf(k));
        if (Store.coreValue(c.req.cotador) === null && cotOf(k) !== null) Store.setCotador(c.req.id, cotOf(k));
        return; }
      REQ[k] = Store.createRequirement({ name, sections, description: desc, ramos: [...ramos].map(c2 => R[c2]), bloco, core: coreOf(k), cotador: cotOf(k) });
      newReqs++;
    });
    const created = [], existing = [];
    PROJETOS.forEach((def, pi) => {
      if (st.projects.some(p => key(p.name) === key(def.name))) { existing.push(def.name); return; }
      const p = Store.createProject({ name: def.name, description: def.description, ramos: def.ramos.map(c => R[c]) });
      const ramoIds = def.ramos.map(c => R[c]);
      REQS.forEach(([k], i) => {
        const r = REQ[k];
        if (!r || (def.skip || []).includes(k)) return;
        if (r.ramos.length && !r.ramos.some(id => ramoIds.includes(id))) return; // fora do escopo do projeto
        let secs = def.partial && def.partial[k] ? def.partial[k] : r.sections;
        secs = secs.filter(s => r.sections.includes(s) && !(def.drop || []).includes(s));
        if (secs.length) {
          Store.setAllocation(p.id, r.id, secs, { silent: true });
          // status é por projeto: cada projeto está num ponto diferente da validação
          const a = Store.allocOf(p, r.id); if (a) a.status = statusOf(k, i + pi * 2);
        }
      });
      // Backlog (fica para uma segunda fase) e pauta da próxima reunião: os primeiros pendentes fora do core
      (def.backlog || []).forEach(k => REQ[k] && Store.setBacklog(p.id, REQ[k].id, true));
      p.allocations.filter(a => !a.backlog).map(a => Store.getReq(a.reqId)).filter(r => r && Store.statusOf(p, r.id) !== 'completo' && r.core !== true)
        .slice(0, 4).forEach(r => Store.togglePauta(p.id, r.id, true));
      // Produtos afetados por bloco (só nos blocos que o projeto usa)
      const used = new Set(p.allocations.map(a => Store.getReq(a.reqId)?.bloco).filter(Boolean));
      const all = def.produtos.all.map(([code, name]) => ({ code, name }));
      Object.entries(B).forEach(([bk, id]) => {
        if (!used.has(id)) return;
        const only = def.produtos.only && def.produtos.only[bk];
        Store.setBlocoProdutos(p.id, id, only ? all.filter(x => only.includes(x.code)) : all);
      });
      created.push(p);
    });
    return { created, existing, newReqs };
  }

  window.SeedTransporte = { run, PROJECT_NAMES: PROJETOS.map(p => p.name) };
})();
