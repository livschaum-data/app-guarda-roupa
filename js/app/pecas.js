/* ==================== MODULO: PECAS ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

/* ==================== NAVEGAÇÃO: MOSTRAR/ESCONDER PÁGINAS ====================
   Sistema de single-page-app: uma página HTML, múltiplas visualizações */

function mostrarPagina(nome) {
    salvarEstadoFiltros();

    // Esconde TODAS as páginas
    // querySelectorAll() = busca todos os elementos com essa classe
    document.querySelectorAll('.pagina').forEach(pagina => {
        pagina.style.display = 'none';
    });

    // Mostra apenas a selecionada
    const pagina = document.getElementById(nome);
    if (pagina) {
        pagina.style.display = '';
    }

    if (nome === 'historico') {
        inicializarHistorico();
    }

    if (nome === 'pecas') {
        renderGaleriaFiltrada();
        aplicarPesquisaPecasSalva();
    }

    if (nome === 'usar-hoje') {
        preencherFiltrosHoje();
        renderCalendarioRegistro();
    }

    if (nome === 'looks') {
        renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
    }

    if (nome === 'ocasioes') {
        inicializarPaginaOcasioes();
    }

    console.log(`📄 Mostrando página: ${nome}`);
}

/* Mudar botão ativo da navbar */
function ativarNavBtn(index) {
    // Desativa todos
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Ativa o selecionado
    document.querySelectorAll('.nav-btn')[index].classList.add('active');
}

/* ==================== PÁGINA HOME: GALERIA DE PEÇAS ====================
   Renderiza (desenha) a galeria com todas as peças */

function renderGaleria() {
    const galeria = document.getElementById('galeria');
    // innerHTML = "limpa" o conteúdo anterior
    galeria.innerHTML = '';

    // Object.values() = pega só os valores (não as chaves)
    // forEach() = repete para cada item
    Object.values(app.pecas).forEach((peca, indice) => {
        galeria.appendChild(criarCardPeca(peca, indice));
    });

    console.log('🖼️ Galeria renderizada!');
}

/* ==================== FILTROS DA PÁGINA HOME ====================
   Preencher filtros dinamicamente com valores únicos do JSON */

function ordenarOpcoesDimensao(valores) {
    return [...new Set((valores || []).map(valor => String(valor ?? '').trim()).filter(valor => valor && normalizarTexto(valor) !== 'na'))];
}

function obterCodigoDimensaoPorValor(campo, valor) {
    const [nomeDimensao, propriedade] = DIMENSAO_POR_CAMPO_PECA[campo] || [];
    const itens = nomeDimensao ? app.dimensoes?.[nomeDimensao] || [] : [];
    const item = itens.find(opcao => normalizarTexto(opcao?.[propriedade]) === normalizarTexto(valor));
    return item?.codigo || '';
}

function ordenarOpcoesDimensaoPorCodigo(valores, campo) {
    const unicos = ordenarOpcoesDimensao(valores);
    return unicos.sort((a, b) => {
        const codigoA = obterCodigoDimensaoPorValor(campo, a);
        const codigoB = obterCodigoDimensaoPorValor(campo, b);
        if (codigoA && codigoB) return String(codigoA).localeCompare(String(codigoB), 'pt-BR', { numeric: true, sensitivity: 'base' });
        if (codigoA !== codigoB) return codigoA ? -1 : 1;
        return a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
    });
}

function obterValoresDimensaoPeca(campo, opcoes = {}) {
    const [nomeDimensao, propriedade] = DIMENSAO_POR_CAMPO_PECA[campo] || [];
    let valoresDimensao = nomeDimensao
        ? (app.dimensoes?.[nomeDimensao] || []).map(item => item?.[propriedade])
        : [];
    if (campo === 'subtipo' && opcoes.tipo) {
        valoresDimensao = (app.dimensoes?.tipos_subtipos_peca || [])
            .filter(item => normalizarTexto(item.tipo) === normalizarTexto(opcoes.tipo))
            .map(item => item.subtipo);
    }
    const pecasAtuais = campo === 'subtipo' && opcoes.tipo
        ? Object.values(app.pecas || {}).filter(peca => normalizarTexto(peca.tipo) === normalizarTexto(opcoes.tipo))
        : Object.values(app.pecas || {});
    const valoresAtuais = pecasAtuais.map(peca => obterValorFiltroPeca(peca, campo));
    return ordenarOpcoesDimensaoPorCodigo([...valoresDimensao, ...valoresAtuais, opcoes.valorAtual], campo);
}

function obterValorFiltroPeca(peca, campo) {
    if (campo === 'modelagem') return obterValorCampoFichaPeca(peca, { label: 'Modelagem', aliases: ['Modelagem'] });
    if (campo === 'info_fotos') return obterInfoFotosPeca(peca);
    if (campo === 'combinacoes') return obterCombinacoesPeca(peca);
    return obterValorCampoPeca(peca, campo);
}

function preencherFiltrosHome() {
    // Extrair valores únicos para cada campo
    const campos = CAMPOS_FILTROS_PECAS;
    
    const container = document.getElementById('filtros-home');
    container.querySelectorAll('.filtro-multiplo').forEach(filtro => filtro.remove());
    
    campos.forEach(campo => {
        const valores = obterValoresDimensaoPeca(campo);
        
        if (valores.length > 0) {
            criarFiltroMultiplo(container, campo, valores, app.filtrosHome[campo], novosValores => {
                filtrarHome(campo, novosValores);
                renderGaleriaFiltrada();
            });
        }
    });
    
    console.log('📋 Filtros da Home criados!');
}

/* Atualizar filtro da Home */
function filtrarHome(campo, valor) {
    app.filtrosHome[campo] = valor;
    salvarEstadoFiltros();
}

/* Resetar todos os filtros da Home */
function resetarFiltrosHome() {
    for (let campo in app.filtrosHome) {
        app.filtrosHome[campo] = [];
    }
    app.filtroDataUsoPecas = { inicio: '', fim: '' };
    app.filtroPesquisaPecas = '';

    const pesquisa = document.getElementById('filtro-pesquisa');
    if (pesquisa) pesquisa.value = '';
    clearTimeout(timerFiltroPecas);
    timerFiltroPecas = null;
    atualizarBotaoLimparPesquisa();
    
    // Resetar visualmente as caixas de selecao
    document.querySelectorAll('#filtros-home input[type="checkbox"]').forEach(checkbox => {
        checkbox.checked = false;
        checkbox.closest('.filtro-chip')?.classList.remove('selecionado');
    });

    document.querySelectorAll('#filtros-home .filtro-multiplo').forEach(filtro => {
        filtro.classList.remove('tem-selecao', 'aberto');
        filtro.querySelector('.filtro-multiplo-contador').textContent = '';
    });
    const dataInicio = document.getElementById('pecas-data-uso-inicio');
    const dataFim = document.getElementById('pecas-data-uso-fim');
    if (dataInicio) dataInicio.value = '';
    if (dataFim) dataFim.value = '';
    atualizarResumoDataUsoPecas();
    
    renderGaleriaFiltrada();
    salvarEstadoFiltros();
}

/* Renderizar galeria com filtros aplicados */
function renderGaleriaFiltrada() {
    const galeria = document.getElementById('galeria');
    galeria.innerHTML = '';
    const pecasFiltradas = obterPecasFiltradasHome();
    renderTabelaPecasFiltradas(pecasFiltradas);

    if (pecasFiltradas.length === 0) {
        galeria.innerHTML = '<p style="grid-column: 1 / -1; text-align: center; color: var(--cor-texto-cinza);">Nenhuma peça encontrada para esses filtros.</p>';
        return;
    }

    pecasFiltradas.forEach((peca, indice) => {
        galeria.appendChild(criarCardPeca(peca, indice));
    });

    console.log('Galeria filtrada renderizada!');
}

function obterPecasFiltradasHome() {
    const termo = normalizarTexto(document.getElementById('filtro-pesquisa')?.value || app.filtroPesquisaPecas || '');
    const idsPecasPorDataUso = obterIdsPecasPorDataUsoSelecionada();

    return Object.values(app.pecas).filter(peca => {
        // Verificar cada filtro
        let passouNosFiltros = true;
        
        for (let campo in app.filtrosHome) {
            const filtro = app.filtrosHome[campo];
            // Se o filtro não está vazio, tem que bater
            if (Array.isArray(filtro) && filtro.length > 0) {
                if (!filtro.includes(obterValorFiltroPeca(peca, campo))) {
                    passouNosFiltros = false;
                    break;
                }
            }
        }

        if (!passouNosFiltros) return false;
        if (idsPecasPorDataUso && !idsPecasPorDataUso.has(peca.id)) return false;
        if (!termo) return true;

        return normalizarTexto(obterTextoBuscaPeca(peca)).includes(termo);
    });
}

function renderTabelaPecasFiltradas(pecas) {
    const container = document.getElementById('tabela-pecas-filtradas');
    const contagem = document.getElementById('tabela-pecas-contagem');
    if (!container) return;

    if (contagem) {
        contagem.textContent = `${pecas.length} peça${pecas.length === 1 ? '' : 's'}`;
    }

    if (pecas.length === 0) {
        container.innerHTML = '<p class="texto-ajuda">Nenhuma peça encontrada para esses filtros.</p>';
        return;
    }

    const ultimoUso = obterUltimoUsoPorPeca();
    const pecasOrdenadas = ordenarPecasTabela(pecas, ultimoUso);
    container.innerHTML = `
        <div class="tabela-pecas-cabecalho">
            ${COLUNAS_TABELA_PECAS.map(criarCelulaCabecalhoTabelaPecas).join('')}
        </div>
        ${pecasOrdenadas.map(peca => criarLinhaTabelaPecaFiltrada(peca, ultimoUso)).join('')}
    `;
}

const COLUNAS_TABELA_PECAS = [
    { campo: 'foto', titulo: 'Foto', classe: 'tabela-pecas-foto' },
    { campo: 'id', titulo: 'ID', classe: 'tabela-pecas-id' },
    { campo: 'ultimoUso', titulo: 'Ultimo uso' },
    { campo: 'tipo', titulo: 'Tipo' },
    { campo: 'funcao', titulo: 'Função' },
    { campo: 'subtipo', titulo: 'Subtipo' },
    { campo: 'nivel_aquecimento', titulo: 'nivel_aquecimento' },
    { campo: 'utilizacao', titulo: 'Utilização' },
    { campo: 'formalidade', titulo: 'Formalidade' },
    { campo: 'tendencia', titulo: 'Tendência' },
    { campo: 'local', titulo: 'Local' },
    { campo: 'alocacao', titulo: 'Alocação' },
    { campo: 'situacao', titulo: 'Situação' },
    { campo: 'conservacao', titulo: 'Conservação' },
    { campo: 'reposicao', titulo: 'Repor' },
    { campo: 'infoFotos', titulo: 'Info e fotos' },
    { campo: 'combinacao', titulo: 'Combinação' },
    { campo: 'dataRevisao', titulo: 'Data revisão' },
    { campo: 'dataAtualizacao', titulo: 'Data atualização' },
];

function criarCelulaCabecalhoTabelaPecas(coluna) {
    const ordenacao = app.ordenacaoTabelaPecas || {};
    const ativo = ordenacao.campo === coluna.campo;
    const direcao = ativo ? ordenacao.direcao : '';
    const classe = [
        'tabela-pecas-ordenar',
        coluna.classe || '',
        ativo ? 'ativo' : '',
    ].filter(Boolean).join(' ');
    const indicador = ativo ? (direcao === 'desc' ? '↓' : '↑') : '';

    return `
        <button type="button" class="${classe}" onclick="ordenarTabelaPecas('${coluna.campo}')">
            <span>${escapeHtml(coluna.titulo)}</span>
            <small aria-hidden="true">${indicador}</small>
        </button>
    `;
}

function ordenarTabelaPecas(campo) {
    const atual = app.ordenacaoTabelaPecas || {};
    const direcao = atual.campo === campo && atual.direcao === 'asc' ? 'desc' : 'asc';
    app.ordenacaoTabelaPecas = { campo, direcao };
    renderGaleriaFiltrada();
}

function ordenarPecasTabela(pecas, ultimoUso) {
    const { campo = 'id', direcao = 'asc' } = app.ordenacaoTabelaPecas || {};
    const multiplicador = direcao === 'desc' ? -1 : 1;

    return [...pecas].sort((a, b) => {
        const valorA = obterValorOrdenacaoTabelaPeca(a, campo, ultimoUso);
        const valorB = obterValorOrdenacaoTabelaPeca(b, campo, ultimoUso);
        const vazioA = !valorVisivel(valorA);
        const vazioB = !valorVisivel(valorB);

        if (vazioA && vazioB) return String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true });
        if (vazioA) return 1;
        if (vazioB) return -1;

        return compararValoresTabelaPecas(valorA, valorB) * multiplicador
            || String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true });
    });
}

function compararValoresTabelaPecas(valorA, valorB) {
    const dataA = normalizarDataHistorico(valorA);
    const dataB = normalizarDataHistorico(valorB);
    if (dataA && dataB) return dataA.localeCompare(dataB);

    const numeroA = Number(String(valorA).replace(',', '.'));
    const numeroB = Number(String(valorB).replace(',', '.'));
    if (Number.isFinite(numeroA) && Number.isFinite(numeroB)) return numeroA - numeroB;

    return String(valorA).localeCompare(String(valorB), 'pt-BR', { numeric: true, sensitivity: 'base' });
}

function obterValorOrdenacaoTabelaPeca(peca, campo, ultimoUso) {
    if (campo === 'foto' || campo === 'id') return peca.id;
    if (campo === 'ultimoUso') return ultimoUso[peca.id] || '';
    if (campo === 'reposicao') return obterValorCampoPeca(peca, 'reposicao') || obterDetalhePeca(peca, 'Repor') || '';
    if (campo === 'infoFotos') return obterInfoFotosPeca(peca);
    if (campo === 'combinacao') return obterCombinacoesPeca(peca);
    if (campo === 'dataRevisao') return obterDataRevisaoPeca(peca) || '';
    if (campo === 'dataAtualizacao') return obterDataAtualizacaoTabelaPeca(peca) || '';
    return obterValorCampoPeca(peca, campo) || '';
}

function obterInfoFotosPeca(peca) {
    return peca.info_fotos
        || peca.infoFotos
        || peca.info_foto
        || peca.fotos_info
        || obterCampoPorNomes(peca, ['Info e fotos', 'Info/fotos', 'Info fotos', 'Fotos'])
        || obterCampoPorNomes(Object.fromEntries((peca?.detalhes || []).map(item => [item.campo, item.valor])), ['Info e fotos', 'Info/fotos', 'Info fotos', 'Fotos'])
        || '';
}

function obterCombinacoesPeca(peca) {
    const combinacoes = peca.combinacoes
        || peca.combinacao
        || obterCampoPorNomes(peca, ['Combinação', 'Combinacao', 'Combinações', 'Combinacoes'])
        || obterCampoPorNomes(Object.fromEntries((peca?.detalhes || []).map(item => [item.campo, item.valor])), ['Combinação', 'Combinacao', 'Combinações', 'Combinacoes'])
        || '';

    return valorVisivel(combinacoes) ? combinacoes : '';
}

function criarLinhaTabelaPecaFiltrada(peca, ultimoUso) {
    const dataUltimoUso = ultimoUso[peca.id];
    const ultimoUsoTexto = dataUltimoUso ? formatarDataBR(formatarDataInput(dataUltimoUso)) : '-';
    const dataRevisao = obterDataRevisaoPeca(peca);
    const dataAtualizacao = obterDataAtualizacaoTabelaPeca(peca);
    const infoFotos = obterInfoFotosPeca(peca);
    const combinacoes = obterCombinacoesPeca(peca);
    const valorCampo = campo => valorTabelaPeca(obterValorCampoPeca(peca, campo));

    return `
        <button type="button" class="tabela-pecas-linha" onclick="mostrarDetalhesPeca('${escapeJsString(peca.id)}')">
            <span class="tabela-pecas-foto">
                <img src="${escapeHtml(getCaminhoFoto(peca.id))}" alt="${escapeHtml(peca.id)}" loading="lazy" decoding="async" data-img-fallback="auto">
            </span>
            <span class="tabela-pecas-id"><strong>${escapeHtml(peca.id)}</strong></span>
            <span>${escapeHtml(ultimoUsoTexto)}</span>
            <span>${escapeHtml(valorCampo('tipo'))}</span>
            <span>${escapeHtml(valorCampo('funcao'))}</span>
            <span>${escapeHtml(valorCampo('subtipo'))}</span>
            <span>${escapeHtml(valorCampo('nivel_aquecimento'))}</span>
            <span>${escapeHtml(valorCampo('utilizacao'))}</span>
            <span>${escapeHtml(valorCampo('formalidade'))}</span>
            <span>${escapeHtml(valorCampo('tendencia'))}</span>
            <span>${escapeHtml(valorCampo('local'))}</span>
            <span>${escapeHtml(valorCampo('alocacao'))}</span>
            <span>${escapeHtml(valorCampo('situacao'))}</span>
            <span>${escapeHtml(valorCampo('conservacao'))}</span>
            <span>${escapeHtml(valorTabelaPeca(obterValorCampoPeca(peca, 'reposicao') || obterDetalhePeca(peca, 'Repor')))}</span>
            <span class="tabela-pecas-info">${escapeHtml(valorTabelaPeca(infoFotos))}</span>
            <span>${escapeHtml(valorTabelaPeca(combinacoes))}</span>
            <span>${escapeHtml(dataRevisao ? formatarDataBR(dataRevisao) : '-')}</span>
            <span>${escapeHtml(dataAtualizacao ? formatarDataHoraFicha(dataAtualizacao) : '-')}</span>
        </button>
    `;
}

function valorTabelaPeca(valor) {
    return valorVisivel(valor) ? String(valor) : '-';
}

/* Filtrar peças por texto na barra de pesquisa */
let timerFiltroPecas = null;

function agendarFiltroPecas() {
    atualizarBotaoLimparPesquisa();
    clearTimeout(timerFiltroPecas);
    timerFiltroPecas = setTimeout(() => {
        timerFiltroPecas = null;
        filtrarPecas();
    }, 180);
}

function limparFiltroPesquisa() {
    const input = document.getElementById('filtro-pesquisa');
    if (input) {
        input.value = '';
        input.focus();
    }

    clearTimeout(timerFiltroPecas);
    timerFiltroPecas = null;
    atualizarBotaoLimparPesquisa();
    filtrarPecas();
}

function atualizarBotaoLimparPesquisa() {
    const input = document.getElementById('filtro-pesquisa');
    const botao = document.getElementById('limpar-filtro-pesquisa');
    if (!input || !botao) return;

    botao.style.display = input.value ? '' : 'none';
}

function filtrarPecas() {
    const termoOriginal = document.getElementById('filtro-pesquisa')?.value || '';
    app.filtroPesquisaPecas = termoOriginal;
    atualizarBotaoLimparPesquisa();
    salvarEstadoFiltros();
    renderGaleriaFiltrada();
}

function consultarPecasPorDataUso() {
    const inicio = document.getElementById('pecas-data-uso-inicio')?.value || '';
    const fim = document.getElementById('pecas-data-uso-fim')?.value || inicio;

    if (!inicio) {
        avisar('Informe a data inicial para consultar os usos.');
        return;
    }
    if (fim && fim < inicio) {
        avisar('A data final nao pode ser anterior a data inicial.');
        return;
    }

    app.filtroDataUsoPecas = { inicio, fim };
    const campoFim = document.getElementById('pecas-data-uso-fim');
    if (campoFim) campoFim.value = fim;
    atualizarResumoDataUsoPecas();
    salvarEstadoFiltros();
    renderGaleriaFiltrada();
}

function obterIdsPecasPorDataUsoSelecionada() {
    const { inicio, fim } = app.filtroDataUsoPecas || {};
    if (!inicio) return null;

    const ids = new Set();
    obterRegistrosUso(obterRegistrosHistoricoEntre(inicio, fim || inicio)).forEach(registro => {
        (registro.pecas || []).forEach(id => {
            if (app.pecas[id]) ids.add(id);
        });
    });
    return ids;
}

function atualizarResumoDataUsoPecas() {
    const resumo = document.getElementById('resumo-data-uso-pecas');
    if (!resumo) return;

    const { inicio, fim } = app.filtroDataUsoPecas || {};
    if (!inicio) {
        resumo.textContent = 'Nenhum periodo selecionado.';
        return;
    }

    const ids = obterIdsPecasPorDataUsoSelecionada();
    const periodo = fim && fim !== inicio
        ? `${formatarDataBR(inicio)} ate ${formatarDataBR(fim)}`
        : formatarDataBR(inicio);
    resumo.textContent = `${ids.size} peça${ids.size === 1 ? '' : 's'} usada${ids.size === 1 ? '' : 's'} em ${periodo}.`;
}

function reconstruirFiltrosHome() {
    preencherFiltrosHome();
    renderGaleriaFiltrada();
    filtrarPecas();
}

/* ==================== MODAL: DETALHES DA PEÇA ====================
   Mostra informações completas de uma peça */

function abrirDetalhsPeca(id) {
    const peca = app.pecas[id];
    if (!peca) return;
    const dataAtualizacao = obterDataAtualizacaoPeca(peca);
    const modalPeca = document.getElementById('modal-peca');

    // Guardar referência para usar depois
    app.pecaEmDetalhes = id;

    // Preencher modal com dados
    document.querySelector('#modal-peca .ficha-peca').innerHTML = `
        <div class="campos-modal-peca">
            ${criarCamposPecaHtml(peca, false, dataAtualizacao)}
        </div>
        ${criarAcessoriosHtml(peca)}
        ${criarRestricoesHtml(peca)}
    `;
    document.getElementById('titulo-modal').textContent = `${peca.tipo || peca.id}`;
    atualizarFotoModalPeca(getCaminhoFoto(peca.id));
    document.getElementById('editar-peca-modal').style.display = '';
    document.getElementById('looks-existentes-peca-modal').style.display = '';
    document.getElementById('looks-sugeridos-peca-modal').style.display = pecaPodeAparecerComoSugestaoLook(peca) ? '' : 'none';
    document.getElementById('cancelar-edicao-peca-modal').style.display = 'none';
    document.getElementById('salvar-peca-modal').style.display = 'none';
    document.getElementById('registrar-peca-modal').style.display = '';

    // Mostrar modal
    abrirModalEmpilhado(modalPeca);
}

function mostrarDetalhesPeca(id) {
    abrirDetalhsPeca(id);
}

function abrirLooksExistentesPeca() {
    abrirFichaLooksPeca('existentes');
}

function abrirLooksSugeridosPeca() {
    abrirFichaLooksPeca('sugeridos');
}

function abrirFichaLooksPeca(modo = 'existentes') {
    const pecaId = app.pecaEmDetalhes;
    const peca = app.pecas[pecaId];
    if (!peca) return;
    if (modo === 'sugeridos' && !pecaPodeAparecerComoSugestaoLook(peca)) return;

    app.filtrosLooksPeca = { htt: 'todos', utilizacao: '', categoria: '', peca1: '', peca2: '', peca3: '' };
    app.looksPecaSelecionados = [];

    const modal = document.getElementById('modal-looks-peca');
    modal.dataset.pecaId = pecaId;
    modal.dataset.modo = modo;
    document.getElementById('looks-peca-foto').src = getCaminhoFoto(pecaId);
    document.getElementById('looks-peca-id').textContent = pecaId;
    fecharFiltrosPecaAbertos();
    renderLooksExistentesPeca();
    abrirModalEmpilhado(modal);
}

function fecharModalLooksPeca() {
    const modal = document.getElementById('modal-looks-peca');
    app.looksPecaSelecionados = [];
    fecharFiltrosPecaAbertos();
    fecharModalEspecifico(modal);
}

function fecharModalLookDetalhes() {
    const modal = document.getElementById('modal-look-detalhes');
    const temModalPorBaixo = [...document.querySelectorAll('.modal')]
        .some(item => item !== modal && modalEstaAberto(item));

    if (!temModalPorBaixo) {
        fecharModal();
        return;
    }

    fecharModalEspecifico(modal);
}

function abrirDatasUsoLook(lookId) {
    const look = obterLookPorId(lookId);
    if (!look) return;

    const modal = document.getElementById('modal-datas-uso-look');
    const usos = obterDatasUsoLook(lookId);
    if (!modal) return;

    document.getElementById('titulo-datas-uso-look').textContent = `Datas de uso - ${look.id}`;
    document.getElementById('resumo-datas-uso-look').textContent = `${usos.registradas.length} registrada${usos.registradas.length === 1 ? '' : 's'} e ${usos.inferidas.length} inferida${usos.inferidas.length === 1 ? '' : 's'} pelas peças.`;
    document.getElementById('datas-uso-look-registradas').innerHTML = criarListaDatasUsoLook(usos.registradas, 'registrada');
    document.getElementById('datas-uso-look-inferidas').innerHTML = criarListaDatasUsoLook(usos.inferidas, 'inferida');

    abrirModalEmpilhado(modal);
}

function fecharModalDatasUsoLook() {
    const modal = document.getElementById('modal-datas-uso-look');
    fecharModalEspecifico(modal);
}

function obterDatasUsoLook(lookId) {
    const alvo = normalizarTexto(lookId);
    const registradas = [];
    const inferidas = [];

    obterUsosLooksAgrupadosPorDia(obterRegistrosUso(app.historico)).forEach(({ dia, registrados, inferidos }) => {
        if (registrados.some(id => normalizarTexto(id) === alvo)) registradas.push(dia);
        if (inferidos.some(id => normalizarTexto(id) === alvo)) inferidas.push(dia);
    });

    return {
        registradas: registradas.sort((a, b) => b.localeCompare(a)),
        inferidas: inferidas.sort((a, b) => b.localeCompare(a)),
    };
}

function criarListaDatasUsoLook(datas, origem) {
    if (!datas.length) return `<p class="texto-ajuda">Nenhuma data ${origem}.</p>`;

    return datas.map(dia => `
        <button type="button" class="data-uso-look-item" onclick="abrirHistoricoNaData('${escapeHtml(dia)}')">
            <strong>${escapeHtml(formatarDataBR(dia))}</strong>
            <span>${escapeHtml(origem)}</span>
        </button>
    `).join('');
}

function abrirHistoricoNaData(dia) {
    app.filtroHistoricoAtivo = { tipo: 'intervalo', inicio: dia, fim: dia };
    salvarEstadoFiltros();
    preencherDatasHistorico(dia, dia);
    renderHistorico(obterRegistrosHistoricoEntre(dia, dia), dia, dia);
    marcarFiltroPeriodoHistorico(null);
    fecharModalDatasUsoLook();
}

function pecaPodeAparecerComoSugestaoLook(peca) {
    return ['calcado', 'bolsa', 'cinto'].includes(normalizarGrupoSugestaoLook(peca?.tipo));
}

function lookTemPecaSugerida(look, pecaId) {
    const alvo = String(pecaId || '').trim().toUpperCase();
    if (!alvo) return false;

    return (look?.pecas_sugeridas || []).some(item =>
        String(item?.id || item || '').trim().toUpperCase() === alvo
    );
}

function obterLooksDaPeca(pecaId) {
    return obterTodosLooks()
        .filter(look => look?.id && Array.isArray(look.pecas))
        .filter(look => look.pecas.includes(pecaId))
        .map(look => ({ ...look, vinculoPeca: 'peca' }))
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
}

function obterLooksSugeridosDaPeca(pecaId) {
    return obterTodosLooks()
        .filter(look => look?.id)
        .filter(look => lookTemPecaSugerida(look, pecaId))
        .map(look => ({ ...look, vinculoPeca: 'sugerida' }))
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
}

function renderLooksExistentesPeca(opcoes = {}) {
    const modal = document.getElementById('modal-looks-peca');
    const pecaId = modal?.dataset.pecaId || app.pecaEmDetalhes;
    const modo = modal?.dataset.modo || 'existentes';
    const ehModoSugeridos = modo === 'sugeridos';
    const todosLooks = ehModoSugeridos ? obterLooksSugeridosDaPeca(pecaId) : obterLooksDaPeca(pecaId);
    const looksFiltrados = filtrarLooksExistentesPeca(todosLooks);
    app.looksPecaSelecionados = obterIdsLooksPecaSelecionadosValidos(todosLooks);

    const lista = document.getElementById('looks-peca-lista');
    const rolagemAnterior = opcoes.preservarRolagem && lista ? lista.scrollTop : 0;
    const campoFiltroAberto = obterCampoFiltroPecaAberto();

    document.getElementById('looks-peca-titulo').textContent = ehModoSugeridos ? 'Looks é acessório' : 'Looks existentes';
    document.getElementById('looks-peca-resumo').textContent = `${looksFiltrados.length} de ${todosLooks.length} look${todosLooks.length === 1 ? '' : 's'} encontrado${todosLooks.length === 1 ? '' : 's'}.`;
    document.getElementById('looks-peca-filtros').innerHTML = criarFiltrosLooksPeca(todosLooks);
    document.getElementById('looks-peca-acoes-lote').innerHTML = criarAcoesLoteLooksPeca(looksFiltrados, modo);
    document.getElementById('looks-peca-lista').innerHTML = criarGruposLooksPeca(looksFiltrados);

    if (campoFiltroAberto) {
        const detalheAberto = document.querySelector(`#looks-peca-filtros .looks-peca-filtro[data-campo="${campoFiltroAberto}"]`);
        if (detalheAberto) {
            detalheAberto.open = true;
            rolarOpcoesFiltroPeca(detalheAberto);
        }
    }

    if (rolagemAnterior && lista) lista.scrollTop = rolagemAnterior;
}

function obterIdsLooksPecaSelecionadosValidos(looks) {
    const idsValidos = new Set((looks || []).map(look => look.id));
    return [...new Set(app.looksPecaSelecionados || [])].filter(id => idsValidos.has(id));
}

function criarAcoesLoteLooksPeca(looksFiltrados, modo = 'existentes') {
    const totalSelecionados = (app.looksPecaSelecionados || []).length;
    const idsFiltrados = (looksFiltrados || []).map(look => look.id);
    const totalFiltrados = idsFiltrados.length;
    const todosFiltradosSelecionados = totalFiltrados > 0 && idsFiltrados.every(id => app.looksPecaSelecionados.includes(id));
    const ehModoSugeridos = modo === 'sugeridos';

    return `
        <div class="looks-peca-lote-info">
            <strong>${totalSelecionados} selecionado${totalSelecionados === 1 ? '' : 's'}</strong>
            <span>${totalFiltrados} look${totalFiltrados === 1 ? '' : 's'} na lista atual</span>
        </div>
        <div class="looks-peca-lote-botoes">
            <button type="button" class="btn-secundario" onclick="selecionarLooksPecaFiltrados()" ${totalFiltrados ? '' : 'disabled'}>
                ${todosFiltradosSelecionados ? 'Desmarcar lista' : 'Selecionar lista'}
            </button>
            <button type="button" class="btn-secundario" onclick="limparSelecaoLooksPeca()" ${totalSelecionados ? '' : 'disabled'}>Limpar</button>
            ${ehModoSugeridos ? `<button type="button" class="btn-secundario" onclick="removerPecaDasSugestoesLooksSelecionados()" ${totalSelecionados ? '' : 'disabled'}>Remover das sugestões</button>` : ''}
            <button type="button" class="btn-principal" data-editar-lote-looks>Editar selecionados</button>
        </div>
    `;
}

function alternarSelecaoLookPeca(lookId) {
    const selecionados = new Set(app.looksPecaSelecionados || []);
    if (selecionados.has(lookId)) {
        selecionados.delete(lookId);
    } else {
        selecionados.add(lookId);
    }
    app.looksPecaSelecionados = [...selecionados];
    renderLooksExistentesPeca({ preservarRolagem: true });
}

function selecionarLooksPecaFiltrados() {
    const modal = document.getElementById('modal-looks-peca');
    const pecaId = modal?.dataset.pecaId || app.pecaEmDetalhes;
    const looksBase = modal?.dataset.modo === 'sugeridos' ? obterLooksSugeridosDaPeca(pecaId) : obterLooksDaPeca(pecaId);
    const looksFiltrados = filtrarLooksExistentesPeca(looksBase);
    const idsFiltrados = looksFiltrados.map(look => look.id);
    const selecionados = new Set(app.looksPecaSelecionados || []);
    const todosSelecionados = idsFiltrados.length > 0 && idsFiltrados.every(id => selecionados.has(id));

    idsFiltrados.forEach(id => {
        if (todosSelecionados) {
            selecionados.delete(id);
        } else {
            selecionados.add(id);
        }
    });

    app.looksPecaSelecionados = [...selecionados];
    renderLooksExistentesPeca({ preservarRolagem: true });
}

function limparSelecaoLooksPeca() {
    app.looksPecaSelecionados = [];
    renderLooksExistentesPeca({ preservarRolagem: true });
}

async function removerPecaDasSugestoesLooksSelecionados() {
    const modal = document.getElementById('modal-looks-peca');
    const pecaId = String(modal?.dataset.pecaId || app.pecaEmDetalhes || '').trim().toUpperCase();
    const idsSelecionados = obterIdsLooksSelecionadosParaEdicaoLote();
    if (!pecaId || !idsSelecionados.length) return;

    const looksComSugestao = idsSelecionados
        .map(id => obterLookPorId(id))
        .filter(look => lookTemPecaSugerida(look, pecaId));

    if (!looksComSugestao.length) {
        avisar('Nenhum look selecionado tem essa peça como sugestão.');
        return;
    }

    const confirmado = await confirmar(`Remover ${pecaId} das sugestões de ${looksComSugestao.length} look${looksComSugestao.length === 1 ? '' : 's'} selecionado${looksComSugestao.length === 1 ? '' : 's'}?`);
    if (!confirmado) return;

    const editadoEm = new Date().toISOString();
    looksComSugestao.forEach(look => {
        const pecasSugeridas = (look.pecas_sugeridas || [])
            .filter(item => String(item?.id || item || '').trim().toUpperCase() !== pecaId)
            .map(item => typeof item === 'string'
                ? { id: item.toUpperCase(), grupo: app.pecas?.[item]?.tipo || '' }
                : item);

        app.looksFavoritos[look.id] = {
            ...look,
            pecas_sugeridas: pecasSugeridas,
            editadoLocalmente: true,
            editadoEm,
            substituiLookBase: Boolean(app.looks[look.id] || look.substituiLookBase) || undefined,
            id_original: undefined,
        };
    });

    salvarDados();
    preencherSelectLooks();
    preencherFiltrosOcasiao();
    if (document.getElementById('looks')?.style.display !== 'none') {
        renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
    }
    app.looksPecaSelecionados = app.looksPecaSelecionados.filter(id => !looksComSugestao.some(look => look.id === id));
    renderLooksExistentesPeca({ preservarRolagem: true });
    avisar(`${pecaId} removida das sugestões de ${looksComSugestao.length} look${looksComSugestao.length === 1 ? '' : 's'}.`, 'sucesso');
}

function filtrarLooksExistentesPeca(looks) {
    const filtros = app.filtrosLooksPeca || {};
    return looks.filter(look => {
        if (filtros.htt !== 'todos' && String(lookEhHTT(look)) !== filtros.htt) return false;
        if (filtros.utilizacao && normalizarTexto(obterUtilizacaoLook(look)) !== normalizarTexto(filtros.utilizacao)) return false;
        if (filtros.categoria && normalizarTexto(obterCategoriaLook(look)) !== normalizarTexto(filtros.categoria)) return false;
        if (filtros.peca1 && look.pecas?.[0] !== filtros.peca1) return false;
        if (filtros.peca2 && look.pecas?.[1] !== filtros.peca2) return false;
        if (filtros.peca3 && look.pecas?.[2] !== filtros.peca3) return false;
        return true;
    });
}

function criarFiltrosLooksPeca(looks) {
    const filtros = app.filtrosLooksPeca || {};
    return `
        <label class="looks-peca-filtro-htt">
            <span>HTT</span>
            <select onchange="alterarFiltroLooksPeca('htt', this.value)">
                <option value="todos" ${filtros.htt === 'todos' ? 'selected' : ''}>Todos</option>
                <option value="true" ${filtros.htt === 'true' ? 'selected' : ''}>HTT</option>
                <option value="false" ${filtros.htt === 'false' ? 'selected' : ''}>Não HTT</option>
            </select>
        </label>
        ${criarFiltroValorLookExistente(looks, 'utilizacao', 'Utilização', obterUtilizacaoLook)}
        ${criarFiltroValorLookExistente(looks, 'categoria', 'Categoria', obterCategoriaLook)}
        ${[0, 1, 2].map(indice => criarFiltroPecaLookExistente(looks, indice)).join('')}
    `;
}

function obterUtilizacaoLook(look) {
    const calculados = obterCalculadosAtuaisLook(look);
    return calculados?.utilizacao_calc || look?.utilizacao_calc || look?.utilizacao || look?.basicos?.['Utilização'] || look?.basicos?.utilizacao || '';
}

function obterCalculadosAtuaisLook(look) {
    const pecas = [0, 1, 2]
        .map(indice => obterPecaLookPorIndice(look, indice))
        .map(id => String(id || '').trim().toUpperCase())
        .filter(Boolean);

    if (pecas.length === 0 || !pecas.some(id => app.pecas?.[id])) return null;
    return calcularDadosLookPorPecas(pecas, obterIndicadorLook(look, look?.id));
}

function obterCategoriaLook(look) {
    return look?.categoria || obterCategoriaIndicadorLook(obterIndicadorLook(look, look?.id)) || look?.basicos?.Categoria || '';
}

function criarFiltroValorLookExistente(looks, campo, rotulo, obterValor) {
    const filtros = app.filtrosLooksPeca || {};
    const selecionado = filtros[campo] || '';
    const opcoes = [...new Set((looks || []).map(obterValor).filter(valorVisivel))]
        .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' }));

    return `
        <label class="looks-peca-filtro-htt">
            <span>${escapeHtml(rotulo)}</span>
            <select onchange="alterarFiltroLooksPeca('${campo}', this.value)">
                <option value="" ${selecionado ? '' : 'selected'}>Todas</option>
                ${opcoes.map(valor => `<option value="${escapeHtml(valor)}" ${String(valor) === String(selecionado) ? 'selected' : ''}>${escapeHtml(valor)}</option>`).join('')}
            </select>
        </label>
    `;
}

function criarFiltroPecaLookExistente(looks, indice) {
    const campo = `peca${indice + 1}`;
    const selecionado = app.filtrosLooksPeca?.[campo] || '';
    const opcoes = obterOpcoesPecaPorPosicaoLooks(looks, indice);
    const rotulo = `Peça ${indice + 1}`;
    const textoSelecionado = selecionado || 'Todas';

    return `
        <details class="looks-peca-filtro" data-campo="${campo}" ontoggle="rolarOpcoesFiltroPeca(this)">
            <summary>
                <span>${rotulo}</span>
                <strong>${escapeHtml(textoSelecionado)}</strong>
            </summary>
            <div class="looks-peca-opcoes">
                <button type="button" class="${selecionado ? '' : 'ativo'}" onclick="alterarFiltroLooksPeca('${campo}', '')">
                    <span class="looks-peca-opcao-vazia">Todas</span>
                </button>
                ${opcoes.map(id => criarOpcaoFiltroPecaLook(campo, id, selecionado)).join('')}
            </div>
        </details>
    `;
}

function obterDetalhesFiltrosPeca() {
    return [...document.querySelectorAll('#looks-peca-filtros .looks-peca-filtro')];
}

function obterCampoFiltroPecaAberto() {
    const aberto = document.querySelector('#looks-peca-filtros .looks-peca-filtro[open]');
    return aberto?.dataset.campo || '';
}

function fecharFiltrosPecaAbertos() {
    let fechou = false;
    obterDetalhesFiltrosPeca().forEach(details => {
        if (details.open) {
            details.open = false;
            fechou = true;
        }
    });
    return fechou;
}

function rolarOpcoesFiltroPeca(details) {
    if (!details?.open) return;

    obterDetalhesFiltrosPeca().forEach(outro => {
        if (outro !== details) outro.open = false;
    });

    const opcoes = details.querySelector('.looks-peca-opcoes');
    const ativo = opcoes?.querySelector('button.ativo');
    if (!opcoes || !ativo) return;

    const limite = opcoes.scrollHeight - opcoes.clientHeight;
    if (limite <= 0) return;

    const topoAtivo = ativo.getBoundingClientRect().top - opcoes.getBoundingClientRect().top + opcoes.scrollTop;
    const contextoAcima = ativo.offsetHeight;
    opcoes.scrollTop = Math.min(limite, Math.max(0, topoAtivo - contextoAcima));
}

function obterOpcoesPecaPorPosicaoLooks(looks, indice) {
    const ids = new Set();
    looks.forEach(look => {
        const id = look.pecas?.[indice];
        if (id && app.pecas[id]) ids.add(id);
    });
    return [...ids].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
}

function criarOpcaoFiltroPecaLook(campo, id, selecionado) {
    const peca = app.pecas[id] || {};
    return `
        <button type="button" class="${selecionado === id ? 'ativo' : ''}" onclick="alterarFiltroLooksPeca('${campo}', '${escapeJsString(id)}')">
            <img src="${escapeHtml(getCaminhoFoto(id))}" alt="${escapeHtml(id)}" loading="lazy" decoding="async" data-img-fallback="auto">
            <span>
                <strong>${escapeHtml(id)}</strong>
                <small>${escapeHtml([peca.tipo, peca.subtipo].filter(valorVisivel).join(' - ') || 'Peça')}</small>
            </span>
        </button>
    `;
}

function alterarFiltroLooksPeca(campo, valor) {
    app.filtrosLooksPeca = {
        ...(app.filtrosLooksPeca || {}),
        [campo]: valor,
    };
    renderLooksExistentesPeca();
}

function criarGruposLooksPeca(looks) {
    if (!looks.length) return '<p class="texto-ajuda">Nenhum look encontrado com esses filtros.</p>';

    const grupos = looks.reduce((mapa, look) => {
        const situacao = obterSituacaoLook(look) || 'Sem situação';
        mapa[situacao] = mapa[situacao] || [];
        mapa[situacao].push(look);
        return mapa;
    }, {});

    return Object.entries(grupos)
        .sort(([a], [b]) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' }))
        .map(([situacao, itens], indice) => {
            const idsGrupo = itens.map(look => look.id);
            const selecionados = new Set(app.looksPecaSelecionados || []);
            const todosSelecionados = idsGrupo.length > 0 && idsGrupo.every(id => selecionados.has(id));
            const algunsSelecionados = idsGrupo.some(id => selecionados.has(id));
            return `
            <section class="looks-peca-grupo looks-peca-grupo-cor-${indice % 6}">
                <div class="looks-peca-grupo-topo">
                    <label class="looks-peca-grupo-check">
                        <input type="checkbox"
                               ${todosSelecionados ? 'checked' : ''}
                               ${algunsSelecionados && !todosSelecionados ? 'data-parcial="true"' : ''}
                               onchange="alternarSelecaoGrupoLooksPeca('${escapeHtml(idsGrupo.join(','))}')">
                        <span>Selecionar grupo</span>
                    </label>
                    <h3>${escapeHtml(situacao)}</h3>
                    <span>${itens.length}</span>
                </div>
                <div class="looks-peca-grid">
                    ${itens.map(criarCardLookExistentePeca).join('')}
                </div>
            </section>
        `;
        })
        .join('');
}

function alternarSelecaoGrupoLooksPeca(idsTexto) {
    const idsGrupo = String(idsTexto || '').split(',').map(id => id.trim()).filter(Boolean);
    if (!idsGrupo.length) return;

    const selecionados = new Set(app.looksPecaSelecionados || []);
    const todosSelecionados = idsGrupo.every(id => selecionados.has(id));
    idsGrupo.forEach(id => {
        if (todosSelecionados) {
            selecionados.delete(id);
        } else {
            selecionados.add(id);
        }
    });

    app.looksPecaSelecionados = [...selecionados];
    renderLooksExistentesPeca({ preservarRolagem: true });
}

function obterSituacaoLook(look) {
    return look?.situacao || look?.basicos?.['situação'] || look?.basicos?.['situação'] || '';
}

function criarCardLookExistentePeca(look) {
    const pecasTexto = (look.pecas || []).join(' / ');
    const selecionado = (app.looksPecaSelecionados || []).includes(look.id);
    const utilizacao = obterUtilizacaoLook(look);
    return `
        <div class="looks-peca-card ${selecionado ? 'selecionado' : ''}" data-look-id="${escapeHtml(look.id)}">
            <label class="looks-peca-check">
                <input type="checkbox" value="${escapeHtml(look.id)}" ${selecionado ? 'checked' : ''} onchange="alternarSelecaoLookPeca('${escapeJsString(look.id)}')">
                <span>Selecionar</span>
            </label>
            <img src="${escapeHtml(getCaminhoFotoLook(look.id))}" alt="${escapeHtml(look.id)}" loading="lazy" decoding="async" data-img-fallback="auto">
            <strong>${escapeHtml(look.id)}${valorVisivel(utilizacao) ? ` <em>${escapeHtml(utilizacao)}</em>` : ''}</strong>
            <small>${escapeHtml(pecasTexto)}</small>
            ${lookEhHTT(look) ? '<div class="looks-peca-tags"><span>HTT</span></div>' : ''}
            <button type="button" class="btn-secundario looks-peca-ficha" onclick="mostrarDetalhesLook('${escapeHtml(look.id)}')">Ficha</button>
        </div>
    `;
}

function abrirEdicaoLoteLooksPeca() {
    const idsSelecionados = obterIdsLooksSelecionadosParaEdicaoLote();
    app.looksPecaSelecionados = idsSelecionados;
    if (!idsSelecionados.length) {
        avisar('Selecione pelo menos um look para editar.');
        return;
    }

    const modal = document.getElementById('modal-edicao-lote-looks');
    const resumo = document.getElementById('edicao-lote-looks-resumo');
    const form = document.getElementById('form-edicao-lote-looks');
    if (!modal || !form) return;

    resumo.textContent = `${idsSelecionados.length} look${idsSelecionados.length === 1 ? '' : 's'} selecionado${idsSelecionados.length === 1 ? '' : 's'}: ${idsSelecionados.join(', ')}`;
    try {
        form.innerHTML = criarFormularioEdicaoLoteLooks();
    } catch (erro) {
        console.error('Erro ao abrir edição em lote dos looks:', erro);
        avisar('Não consegui abrir a edição em lote. Veja o console para detalhes.');
        return;
    }

    setTimeout(() => {
        renderControleVisualMultiploEdicaoLook('edit-lote-look-ocasioes', 'Pesquisar ocasião');
        renderSugestoesLookComFotos('edit-lote-look-sugestoes');
    }, 0);

    abrirModalEmpilhado(modal);
}

function fecharModalEdicaoLoteLooks() {
    const modal = document.getElementById('modal-edicao-lote-looks');
    fecharModalEspecifico(modal);
}

function obterIdsLooksSelecionadosParaEdicaoLote() {
    const marcadosNoModal = [...document.querySelectorAll('#modal-looks-peca .looks-peca-check input:checked')]
        .map(input => input.value || input.closest('.looks-peca-card')?.dataset.lookId)
        .filter(Boolean);
    const ids = marcadosNoModal.length ? marcadosNoModal : (app.looksPecaSelecionados || []);
    return [...new Set(ids)]
        .filter(id => Boolean(obterLookPorId(id)));
}

function criarFormularioEdicaoLoteLooks() {
    const opcoesSituacao = criarOptionsSituacaoLook('');
    const opcoesHtt = criarOptionsHttLook('false');
    const opcoesPecas = criarOptionsPecasLook('');
    const opcoesOcasioes = criarOptionsOcasioesLook([]);
    const opcoesSugestoes = criarOptionsSugestoesLook([]);

    return `
        <div class="form-edicao-look form-edicao-lote-looks">
            <div class="edicao-lote-linha edicao-lote-linha-dupla">
                ${criarCampoAplicarEdicaoLote('situacao', `
                    <label class="campo-edicao-look">
                        <span>Situação</span>
                        <select id="edit-lote-look-situacao">${opcoesSituacao}</select>
                    </label>
                `)}
                ${criarCampoAplicarEdicaoLote('htt', `
                    <label class="campo-edicao-look">
                        <span>HTT</span>
                        <select id="edit-lote-look-htt">${opcoesHtt}</select>
                    </label>
                `)}
            </div>
            ${criarCampoAplicarEdicaoLote('dataRevisaoHtt', `
                <label class="campo-edicao-look">
                    <span>Data de edição do HTT</span>
                    <input type="date" id="edit-lote-look-data-revisao-htt">
                </label>
            `)}
            <div class="edicao-lote-pecas">
                ${[1, 2, 3].map(numero => criarCampoAplicarEdicaoLote(`peca${numero}`, `
                    <label class="campo-edicao-look">
                        <span>Peça ${numero}</span>
                        <select id="edit-lote-look-peca${numero}">
                            <option value="">Sem peça</option>
                            ${opcoesPecas}
                        </select>
                    </label>
                `)).join('')}
            </div>
            ${criarCampoAplicarEdicaoLote('ocasioes', `
                <label class="campo-edicao-look campo-edicao-look-largo">
                    <span>Ocasiões</span>
                    <select id="edit-lote-look-ocasioes" multiple size="8">${opcoesOcasioes}</select>
                </label>
            `)}
            ${criarCampoAplicarEdicaoLote('sugestoes', `
                <label class="campo-edicao-look campo-edicao-look-largo">
                    <span>Acessórios e calçados sugeridos</span>
                    <select id="edit-lote-look-sugestoes" multiple size="10">${opcoesSugestoes}</select>
                </label>
            `)}
        </div>
    `;
}

function criarCampoAplicarEdicaoLote(campo, conteudo) {
    return `
        <div class="campo-edicao-lote" data-campo-lote="${campo}">
            <label class="campo-edicao-lote-aplicar">
                <input type="checkbox" data-aplicar-lote="${campo}">
                <span>Aplicar este campo</span>
            </label>
            ${conteudo}
        </div>
    `;
}

function criarOptionsPecasLook(valorAtual) {
    const atualNormalizado = normalizarTexto(valorAtual);
    return Object.values(app.pecas || {})
        .filter(peca => peca?.id)
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }))
        .map(peca => {
            const label = `${peca.id} - ${[peca.tipo, peca.subtipo, peca.cor_detalhe].filter(valorVisivel).join(' / ') || 'Peça'}`;
            const selecionado = normalizarTexto(peca.id) === atualNormalizado ? 'selected' : '';
            return `<option value="${escapeHtml(peca.id)}" ${selecionado}>${escapeHtml(label)}</option>`;
        })
        .join('');
}

function campoLoteDeveAplicar(campo, raiz = document) {
    return Boolean(raiz.querySelector(`[data-aplicar-lote="${campo}"]`)?.checked);
}

function salvarEdicaoLoteLooks() {
    const idsSelecionados = obterIdsLooksSelecionadosParaEdicaoLote();
    if (!idsSelecionados.length) {
        avisar('Selecione pelo menos um look para editar.');
        return;
    }

    const aplicarSituacao = campoLoteDeveAplicar('situacao');
    const aplicarHtt = campoLoteDeveAplicar('htt');
    const aplicarDataRevisaoHtt = campoLoteDeveAplicar('dataRevisaoHtt');
    const aplicarPeca1 = campoLoteDeveAplicar('peca1');
    const aplicarPeca2 = campoLoteDeveAplicar('peca2');
    const aplicarPeca3 = campoLoteDeveAplicar('peca3');
    const aplicarOcasioes = campoLoteDeveAplicar('ocasioes');
    const aplicarSugestoes = campoLoteDeveAplicar('sugestoes');
    const aplicarPecas = aplicarPeca1 || aplicarPeca2 || aplicarPeca3;

    if (!aplicarSituacao && !aplicarHtt && !aplicarDataRevisaoHtt && !aplicarPecas && !aplicarOcasioes && !aplicarSugestoes) {
        avisar('Marque pelo menos um campo para aplicar aos looks selecionados.');
        return;
    }

    const situacao = document.getElementById('edit-lote-look-situacao')?.value.trim() || '';
    const htt = document.getElementById('edit-lote-look-htt')?.value.trim() || '';
    const dataRevisaoHtt = document.getElementById('edit-lote-look-data-revisao-htt')?.value || '';
    const pecasLote = [
        document.getElementById('edit-lote-look-peca1')?.value.trim().toUpperCase() || '',
        document.getElementById('edit-lote-look-peca2')?.value.trim().toUpperCase() || '',
        document.getElementById('edit-lote-look-peca3')?.value.trim().toUpperCase() || '',
    ];
    const ocasioes = parseOcasioesEdicaoLook(obterValoresSelectMultiplo('edit-lote-look-ocasioes'));
    const sugestoes = obterSugestoesSelectMultiplo('edit-lote-look-sugestoes');
    const editadoEm = new Date().toISOString();

    idsSelecionados.forEach(lookId => {
        const lookOriginal = obterLookPorId(lookId);
        if (!lookOriginal) return;

        const basicos = { ...(lookOriginal.basicos || {}) };
        if (aplicarSituacao) basicos['situação'] = situacao;
        if (aplicarSituacao) basicos.situacao = situacao;
        if (aplicarHtt) basicos.HTT = htt;
        if (aplicarDataRevisaoHtt) basicos['Data revisão HTT'] = dataRevisaoHtt;
        const pecasAtualizadas = [...(lookOriginal.pecas || [])];
        if (aplicarPeca1) pecasAtualizadas[0] = pecasLote[0];
        if (aplicarPeca2) pecasAtualizadas[1] = pecasLote[1];
        if (aplicarPeca3) pecasAtualizadas[2] = pecasLote[2];
        const pecasNormalizadas = pecasAtualizadas.map(id => String(id || '').trim().toUpperCase()).filter(Boolean);

        const lookBaseEditado = {
            ...lookOriginal,
            id: lookId,
            ...(aplicarSituacao ? { situacao } : {}),
            ...(aplicarHtt ? { HTT: htt, htt } : {}),
            ...(aplicarPecas ? { pecas: pecasNormalizadas } : {}),
            ...(aplicarOcasioes ? {
                ocasioes,
                ocasiao: ocasioes.map(item => item.descricao).join(', '),
            } : {}),
            ...(aplicarSugestoes ? { pecas_sugeridas: sugestoes } : {}),
            basicos: {
                ...basicos,
                ID: lookId,
            },
            editadoLocalmente: true,
            editadoEm,
            substituiLookBase: Boolean(app.looks[lookId] || lookOriginal.substituiLookBase) || undefined,
            id_original: undefined,
        };
        const lookEditado = aplicarPecas
            ? atualizarCalculadosLook(lookBaseEditado, pecasNormalizadas, editadoEm)
            : lookBaseEditado;

        app.looksFavoritos[lookId] = lookEditado;
    });

    salvarDados();
    preencherSelectLooks();
    preencherFiltrosOcasiao();
    renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
    renderLooksExistentesPeca({ preservarRolagem: true });
    fecharModalEdicaoLoteLooks();
    avisar(`${idsSelecionados.length} look${idsSelecionados.length === 1 ? '' : 's'} atualizado${idsSelecionados.length === 1 ? '' : 's'} com sucesso.`, 'sucesso');
}

function obterValoresSelectMultiplo(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return [];
    return [...select.selectedOptions].map(option => option.value);
}

function obterSugestoesSelectMultiplo(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return [];

    return [...select.selectedOptions].map(option => ({
        id: String(option.value || '').toUpperCase(),
        grupo: option.dataset.grupo || app.pecas[option.value]?.tipo || '',
    })).filter(item => item.id);
}

function modalEstaAberto(modal) {
    return Boolean(modal && modal.style.display !== 'none');
}

function abrirModalEmpilhado(modal) {
    if (!modal) return;

    const modaisAbertos = [...document.querySelectorAll('.modal')]
        .filter(item => item !== modal && modalEstaAberto(item));
    const zIndex = MODAL_Z_INDEX_BASE + (modaisAbertos.length * MODAL_Z_INDEX_STEP);

    modal.classList.toggle('modal-em-pilha', modaisAbertos.length > 0);
    modal.style.zIndex = String(zIndex);
    modal.style.display = 'flex';
    modal.scrollTop = 0;
}

function fecharModalEspecifico(modal) {
    if (!modal) return;
    modal.classList.remove('modal-em-pilha');
    modal.style.zIndex = '';
    modal.style.display = 'none';
}

function fecharModal() {
    // Esconde todos os modais
    document.querySelectorAll('.modal').forEach(modal => {
        fecharModalEspecifico(modal);
    });
}

