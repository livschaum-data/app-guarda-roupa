/* ==================== MODULO: OCASIOES ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

/* ==================== PÁGINA HISTÓRICO ====================
   Mostra estatísticas de uso */

/* ==================== PAGINA OCASIOES ==================== */

function inicializarPaginaOcasioes() {
    if (!document.getElementById('ocasioes')) return;

    preencherFiltrosPaginaOcasioes();
    renderPaginaOcasioes();
}

function obterOcasioesOrdenadas() {
    return Object.entries(app.mapaOcasioes || {})
        .map(([codigo, info]) => ({
            ...info,
            codigo,
            descricao: info.descricao || codigo,
            local: info.local || '',
            tipo: info.tipo || '',
            data_revisao: info.data_revisao || '',
        }))
        .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true }));
}

function obterOcasioesFiltradasPagina() {
    const tipos = app.filtrosOcasioes.tipo || [];
    return obterOcasioesOrdenadas().filter(ocasiao => tipos.length === 0 || tipos.includes(ocasiao.tipo));
}

function obterValoresSelectMultiplo(id) {
    const select = document.getElementById(id);
    if (!select) return [];
    const selecionados = [...select.selectedOptions].map(option => option.value);
    const valores = selecionados.filter(Boolean);
    return valores.length ? valores : [];
}

function marcarValoresSelectMultiplo(select, valores) {
    const selecionados = new Set(valores || []);
    [...select.options].forEach(option => {
        option.selected = option.value ? selecionados.has(option.value) : selecionados.size === 0;
    });
}

function renderControlesVisuaisOcasioes() {
    ['ocasioes-filtro-tipo', 'ocasioes-filtro-clima'].forEach(id => {
        const select = document.getElementById(id);
        if (select) renderDropdownMultiploOcasioes(select);
    });

    const selectOcasiao = document.getElementById('ocasioes-select');
    if (selectOcasiao) renderControleVisualOcasioes(selectOcasiao);
}

function renderDropdownMultiploOcasioes(select) {
    select.classList.add('select-nativo-oculto');
    select.parentElement.querySelector(`.ocasioes-chip-select[data-select-id="${select.id}"]`)?.remove();

    let container = select.parentElement.querySelector(`.ocasioes-dropdown-multiplo[data-select-id="${select.id}"]`);
    if (!container) {
        container = document.createElement('div');
        container.className = 'ocasioes-dropdown-multiplo';
        container.dataset.selectId = select.id;
        select.insertAdjacentElement('afterend', container);
    }

    const estavaAberto = container.classList.contains('aberto') || app.dropdownOcasioesAberto === select.id;
    const selecionados = obterValoresSelectMultiplo(select.id);
    const opcoes = [...select.options].filter(option => option.value);
    const todasSelecionadas = opcoes.length > 0 && selecionados.length === opcoes.length;
    const resumo = selecionados.length === 0 || todasSelecionadas
        ? 'Todos'
        : (selecionados.length === 1 ? opcoes.find(option => option.value === selecionados[0])?.textContent : `${selecionados.length} selecionados`);

    container.innerHTML = `
        <button type="button" class="ocasioes-dropdown-toggle" aria-expanded="${estavaAberto}">
            <span>${escapeHtml(resumo || 'Selecionar')}</span>
            <span class="ocasioes-dropdown-seta">⌄</span>
        </button>
        <div class="ocasioes-dropdown-painel">
            <div class="ocasioes-dropdown-acoes">
                <button type="button" data-acao="todos">Selecionar todos</button>
                <button type="button" data-acao="limpar">Limpar</button>
            </div>
            <div class="ocasioes-dropdown-lista">
                ${opcoes.map(option => `
                    <button type="button" class="ocasioes-dropdown-opcao ${selecionados.includes(option.value) ? 'ativo' : ''}" data-valor="${escapeHtml(option.value)}">
                        <span class="ocasioes-dropdown-check">${selecionados.includes(option.value) ? '✓' : ''}</span>
                        <span>${escapeHtml(option.textContent)}</span>
                    </button>
                `).join('')}
            </div>
        </div>
    `;
    container.classList.toggle('aberto', estavaAberto);

    const toggle = container.querySelector('.ocasioes-dropdown-toggle');
    toggle.addEventListener('click', evento => {
        evento.stopPropagation();
        const abrir = !container.classList.contains('aberto');
        document.querySelectorAll('.ocasioes-dropdown-multiplo.aberto').forEach(item => item.classList.remove('aberto'));
        app.dropdownOcasioesAberto = abrir ? select.id : null;
        container.classList.toggle('aberto', abrir);
        toggle.setAttribute('aria-expanded', String(abrir));
    });
    container.querySelector('[data-acao="todos"]').addEventListener('click', evento => {
        evento.stopPropagation();
        definirTodosControleVisualOcasioes(select.id, true);
    });
    container.querySelector('[data-acao="limpar"]').addEventListener('click', evento => {
        evento.stopPropagation();
        definirTodosControleVisualOcasioes(select.id, false);
    });
    container.querySelectorAll('.ocasioes-dropdown-opcao').forEach(botao => {
        botao.addEventListener('click', evento => {
            evento.stopPropagation();
            alternarControleVisualOcasioes(select.id, botao.dataset.valor);
        });
    });
}

function definirTodosControleVisualOcasioes(selectId, selecionar) {
    const select = document.getElementById(selectId);
    if (!select) return;
    [...select.options].forEach(option => {
        option.selected = option.value ? selecionar : !selecionar;
    });
    app.dropdownOcasioesAberto = selectId;
    filtrarPaginaOcasioes();
}

function renderControleVisualOcasioes(select) {
    select.classList.add('select-nativo-oculto');

    let container = select.parentElement.querySelector(`.ocasioes-chip-select[data-select-id="${select.id}"]`);
    if (!container) {
        container = document.createElement('div');
        container.className = 'ocasioes-chip-select';
        container.dataset.selectId = select.id;
        select.insertAdjacentElement('afterend', container);
    }

    const selecionados = obterValoresSelectMultiplo(select.id);
    const temSelecao = selecionados.length > 0;
    const opcoes = [...select.options];
    container.innerHTML = '';

    opcoes.forEach(option => {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'ocasioes-chip-opcao';
        botao.dataset.valor = option.value;
        botao.textContent = option.textContent;
        botao.classList.toggle('ativo', option.value ? selecionados.includes(option.value) : !temSelecao);
        botao.addEventListener('click', () => alternarControleVisualOcasioes(select.id, option.value));
        container.appendChild(botao);
    });
}

function alternarControleVisualOcasioes(selectId, valor) {
    const select = document.getElementById(selectId);
    if (!select) return;

    if (!valor) {
        [...select.options].forEach(option => {
            option.selected = !option.value;
        });
    } else {
        const option = [...select.options].find(item => item.value === valor);
        if (option) option.selected = !option.selected;

        const temSelecao = [...select.options].some(item => item.value && item.selected);
        [...select.options].forEach(item => {
            if (!item.value) item.selected = !temSelecao;
        });
    }

    if (selectId === 'ocasioes-select') {
        selecionarOcasiaoPagina();
        renderControlesVisuaisOcasioes();
        return;
    }

    app.dropdownOcasioesAberto = selectId;
    filtrarPaginaOcasioes();
}

function preencherFiltrosPaginaOcasioes() {
    const selectTipo = document.getElementById('ocasioes-filtro-tipo');
    const selectClima = document.getElementById('ocasioes-filtro-clima');
    const selectOcasiao = document.getElementById('ocasioes-select');
    if (!selectTipo || !selectClima || !selectOcasiao) return;

    const ocasioes = obterOcasioesOrdenadas();
    const tipos = [...new Set(ocasioes.map(item => item.tipo).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    selectTipo.innerHTML = '<option value="">Todos</option>' +
        tipos.map(tipo => `<option value="${escapeHtml(tipo)}">${escapeHtml(tipo)}</option>`).join('');
    marcarValoresSelectMultiplo(selectTipo, app.filtrosOcasioes.tipo);

    const climas = Object.values(app.climas || {})
        .filter(clima => clima.codigo)
        .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true }));
    selectClima.innerHTML = '<option value="">Todas</option>' +
        climas.map(clima => `<option value="${escapeHtml(clima.codigo)}">${escapeHtml(formatarClimaFiltro(clima))}</option>`).join('');
    marcarValoresSelectMultiplo(selectClima, app.filtrosOcasioes.clima);

    const filtradas = obterOcasioesFiltradasPagina();
    selectOcasiao.innerHTML = '<option value="">Todas</option>' + filtradas
        .map(ocasiao => `<option value="${escapeHtml(ocasiao.codigo)}">${escapeHtml(ocasiao.descricao)}</option>`)
        .join('');

    const codigosDisponiveis = new Set(filtradas.map(ocasiao => ocasiao.codigo));
    app.filtrosOcasioes.ocasiao = (app.filtrosOcasioes.ocasiao || []).filter(codigo => codigosDisponiveis.has(codigo));
    marcarValoresSelectMultiplo(selectOcasiao, app.filtrosOcasioes.ocasiao);
    salvarEstadoFiltros();
    renderControlesVisuaisOcasioes();
}

function filtrarPaginaOcasioes() {
    app.filtrosOcasioes.tipo = obterValoresSelectMultiplo('ocasioes-filtro-tipo');
    app.filtrosOcasioes.clima = obterValoresSelectMultiplo('ocasioes-filtro-clima');
    app.filtrosOcasioes.lookId = '';
    salvarEstadoFiltros();
    preencherFiltrosPaginaOcasioes();
    renderPaginaOcasioes();
}

function selecionarOcasiaoPagina() {
    app.filtrosOcasioes.ocasiao = obterValoresSelectMultiplo('ocasioes-select');
    app.filtrosOcasioes.lookId = '';
    salvarEstadoFiltros();
    renderPaginaOcasioes();
    renderControlesVisuaisOcasioes();
}

function alterarEixoGraficoOcasioes(eixo) {
    app.filtrosOcasioes.eixoGrafico = eixo === 'ocasioes' ? 'ocasioes' : 'climas';
    salvarEstadoFiltros();
    renderPaginaOcasioes();
}

function selecionarLookOcasioes(lookId) {
    app.filtrosOcasioes.lookId = app.filtrosOcasioes.lookId === lookId ? '' : lookId;
    salvarEstadoFiltros();
    renderPaginaOcasioes();
}

function selecionarGrupoGraficoOcasioes(tipo, valor) {
    const campo = tipo === 'ocasiao' ? 'ocasiao' : 'clima';
    const valorNormalizado = String(valor || '');
    if (!valorNormalizado) return;

    const selecionados = app.filtrosOcasioes[campo] || [];
    app.filtrosOcasioes[campo] = selecionados.length === 1 && selecionados[0] === valorNormalizado
        ? []
        : [valorNormalizado];
    app.filtrosOcasioes.lookId = '';
    salvarEstadoFiltros();
    preencherFiltrosPaginaOcasioes();
    renderPaginaOcasioes();
}

function renderPaginaOcasioes() {
    const codigosSelecionados = app.filtrosOcasioes.ocasiao || [];
    const looks = obterLooksPaginaOcasioes(codigosSelecionados);
    if (app.filtrosOcasioes.lookId && !looks.some(look => look.id === app.filtrosOcasioes.lookId)) {
        app.filtrosOcasioes.lookId = '';
        salvarEstadoFiltros();
    }
    const lookIds = new Set(looks.map(look => look.id));
    const resumoOcasiao = obterResumoOcasiaoSelecionada(codigosSelecionados);

    document.getElementById('ocasiao-selecionada-nome').textContent = resumoOcasiao.nome;
    document.getElementById('ocasiao-selecionada-codigo').textContent = resumoOcasiao.codigo;
    document.getElementById('ocasioes-stat-usos').textContent = contarUsosLooksOcasiao(lookIds);
    document.getElementById('ocasioes-stat-looks').textContent = looks.length;
    document.getElementById('ocasioes-stat-htt').textContent = looks.filter(lookEhHTT).length;
    document.getElementById('ocasioes-data-revisao').textContent = resumoOcasiao.dataRevisao;
    document.getElementById('ocasioes-temperaturas').textContent = obterTemperaturasOcasiao(looks);

    renderFichaOcasiao(codigosSelecionados, looks);
    renderLooksSimplesPaginaOcasioes(looks);
    renderLooksPaginaOcasioes(looks);
    renderGraficoClimasOcasioes(looks);
    renderSugestoesOcasioes(looks);
    renderOcasioesLookSelecionado(looks);
}

function obterResumoOcasiaoSelecionada(codigos) {
    if (!codigos.length) {
        return { nome: 'Todas', codigo: 'Todas', dataRevisao: '-' };
    }

    if (codigos.length === 1) {
        const codigo = codigos[0];
        const ocasiao = app.mapaOcasioes?.[codigo] || {};
        return {
            nome: ocasiao.descricao || codigo,
            codigo,
            dataRevisao: ocasiao.data_revisao ? formatarDataBR(ocasiao.data_revisao) : '-',
        };
    }

    return {
        nome: `${codigos.length} ocasioes`,
        codigo: `${codigos.length} selecionadas`,
        dataRevisao: '-',
    };
}

function obterLooksPaginaOcasioes(codigosSelecionados = []) {
    const climas = app.filtrosOcasioes.clima || [];
    const codigosOcasioes = codigosSelecionados.length ? codigosSelecionados : obterOcasioesFiltradasPagina().map(ocasiao => ocasiao.codigo);
    return obterTodosLooks()
        .filter(look => !ehLookExcluido(look))
        .filter(look => codigosOcasioes.some(codigoOcasiao => lookTemOcasiao(look, codigoOcasiao)))
        .filter(look => climas.length === 0 || climas.includes(obterCodigoClimaLook(look)))
        .sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'pt-BR', { numeric: true }));
}

function lookTemOcasiao(look, codigo) {
    if (!codigo) return false;
    const alvo = normalizarTexto(codigo);
    const info = app.mapaOcasioes?.[codigo];
    const descricao = normalizarTexto(info?.descricao || '');
    const valores = obterValoresOcasiaoLook(look).map(valor => normalizarTexto(valor));

    if ((look.ocasioes || []).some(item => normalizarTexto(item.codigo) === alvo || normalizarTexto(item.descricao) === descricao)) {
        return true;
    }

    if (descricao && valores.some(valor => valor === descricao)) return true;
    return valores.some(valor => valor.includes(alvo));
}

function lookEhHTT(look) {
    return normalizarTexto(look?.HTT || look?.htt || look?.basicos?.HTT) === 'true';
}

function contarUsosLooksOcasiao(lookIds) {
    if (!lookIds.size) return 0;

    return obterRegistrosUso(app.historico).reduce((total, registro) => {
        const usados = obterLookIdsRegistroOuInferidos(registro);
        return total + (usados.some(id => lookIds.has(id)) ? 1 : 0);
    }, 0);
}

function obterTemperaturasOcasiao(looks) {
    const temperaturas = [...new Set(looks
        .map(look => app.climas?.[obterCodigoClimaLook(look)]?.temperatura || look.clima_info?.temperatura)
        .filter(Boolean))];

    return temperaturas.length ? temperaturas.slice(0, 3).join(' / ') : '-';
}

function renderLooksSimplesPaginaOcasioes(looks) {
    const container = document.getElementById('ocasioes-lista-looks-simples');
    const contador = document.getElementById('ocasioes-looks-simples-contagem');
    if (!container) return;

    if (contador) contador.textContent = looks.length;
    container.innerHTML = looks.length
        ? looks.map(look => criarMiniCardLookSimplesOcasioes(look)).join('')
        : '<p class="texto-ajuda">Nenhum look encontrado para essa ocasião.</p>';
}

function criarMiniCardLookSimplesOcasioes(look) {
    const selecionado = app.filtrosOcasioes.lookId === look.id;
    return `
        <div class="ocasioes-mini-card ocasioes-mini-card-look-simples ${selecionado ? 'selecionado' : ''}"
             role="button"
             tabindex="0"
             onclick="selecionarLookOcasioes('${escapeHtml(look.id)}')"
             onkeydown="if(event.key === 'Enter' || event.key === ' '){event.preventDefault(); selecionarLookOcasioes('${escapeHtml(look.id)}');}"
             title="Filtrar sugestões por este look">
            <img src="${getCaminhoFotoLook(look.id)}" alt="${escapeHtml(look.id)}"
                 data-img-fallback="fixed">
            <strong>${escapeHtml(look.id)}</strong>
            <div class="ocasioes-mini-acoes ocasioes-mini-acoes-simples">
                <button type="button" onclick="event.stopPropagation(); mostrarDetalhesLook('${escapeHtml(look.id)}')">Ficha</button>
            </div>
        </div>
    `;
}

function renderLooksPaginaOcasioes(looks) {
    const container = document.getElementById('ocasioes-lista-looks');
    const contador = document.getElementById('ocasioes-looks-contagem');
    if (!container) return;

    renderAcoesLooksOcasioes(looks);
    if (contador) contador.textContent = looks.length;
    container.innerHTML = looks.length
        ? looks.map(look => criarMiniCardLookOcasioes(look)).join('')
        : '<p class="texto-ajuda">Nenhum look encontrado para essa ocasião.</p>';
}

function renderAcoesLooksOcasioes(looks) {
    const container = document.getElementById('ocasioes-looks-acoes');
    if (!container) return;

    const idsDisponiveis = new Set(looks.map(look => look.id));
    app.looksOcasioesSelecionados = (app.looksOcasioesSelecionados || []).filter(id => idsDisponiveis.has(id));
    const selecionados = app.looksOcasioesSelecionados.length;
    container.innerHTML = `
        <div class="ocasioes-looks-selecao">
            <button type="button" class="btn-secundario" onclick="selecionarTodosLooksOcasioes()">Selecionar todos</button>
            <button type="button" class="btn-secundario" onclick="limparSelecaoLooksOcasioes()">Limpar</button>
            <button type="button" class="btn-principal" onclick="abrirEdicaoLoteLooksOcasioes()" ${selecionados ? '' : 'disabled'}>Editar selecionados</button>
            <span>${selecionados} selecionado${selecionados === 1 ? '' : 's'}</span>
        </div>
    `;
}

function abrirEdicaoLoteLooksOcasioes() {
    const idsSelecionados = obterIdsLooksSelecionadosOcasioes();
    if (!idsSelecionados.length) {
        avisar('Selecione pelo menos um look.');
        return;
    }

    const modal = document.getElementById('modal-edicao-lote-ocasioes');
    const resumo = document.getElementById('edicao-lote-ocasioes-resumo');
    const form = document.getElementById('form-edicao-lote-ocasioes');
    if (!modal || !form) return;

    resumo.textContent = `${idsSelecionados.length} look${idsSelecionados.length === 1 ? '' : 's'} selecionado${idsSelecionados.length === 1 ? '' : 's'}: ${idsSelecionados.join(', ')}`;
    form.innerHTML = criarFormularioEdicaoLoteLooksOcasioes();
    abrirModalEmpilhado(modal);
}

function fecharModalEdicaoLoteLooksOcasioes() {
    fecharModalEspecifico(document.getElementById('modal-edicao-lote-ocasioes'));
}

function criarFormularioEdicaoLoteLooksOcasioes() {
    const opcoesOcasioes = criarOptionsOcasioesLook([]);
    const opcoesSugestoes = criarOptionsSugestoesLook([]);

    return `
        <div class="form-edicao-look form-edicao-lote-looks">
            <div class="edicao-lote-linha edicao-lote-linha-dupla">
                ${criarCampoAplicarEdicaoLote('htt', `
                    <label class="campo-edicao-look">
                        <span>HTT</span>
                        <select id="edit-ocasioes-lote-htt">${criarOptionsHttLook('false')}</select>
                    </label>
                `)}
                ${criarCampoAplicarEdicaoLote('dataRevisaoHtt', `
                    <label class="campo-edicao-look">
                        <span>Data de edição do HTT</span>
                        <input type="date" id="edit-ocasioes-lote-data-revisao-htt">
                    </label>
                `)}
            </div>
            <div class="edicao-lote-linha edicao-lote-linha-dupla">
                ${criarCampoAplicarEdicaoLote('ocasioes', `
                    <label class="campo-edicao-look">
                        <span>Ocasião</span>
                        <select id="edit-ocasioes-lote-ocasiao">
                            <option value="">Selecione</option>
                            ${opcoesOcasioes}
                        </select>
                    </label>
                    <label class="campo-edicao-look">
                        <span>Ação</span>
                        <select id="edit-ocasioes-lote-ocasiao-acao">
                            <option value="adicionar">Adicionar</option>
                            <option value="remover">Remover</option>
                        </select>
                    </label>
                `)}
                ${criarCampoAplicarEdicaoLote('sugestoes', `
                    <label class="campo-edicao-look">
                        <span>Acessório/calçado</span>
                        <select id="edit-ocasioes-lote-acessorio">
                            <option value="">Selecione</option>
                            ${opcoesSugestoes}
                        </select>
                    </label>
                    <label class="campo-edicao-look">
                        <span>Ação</span>
                        <select id="edit-ocasioes-lote-acessorio-acao">
                            <option value="adicionar">Adicionar</option>
                            <option value="remover">Remover</option>
                        </select>
                    </label>
                `)}
            </div>
        </div>
    `;
}

function salvarEdicaoLoteLooksOcasioes() {
    const idsSelecionados = obterIdsLooksSelecionadosOcasioes();
    if (!idsSelecionados.length) {
        avisar('Selecione pelo menos um look.');
        return;
    }

    const form = document.getElementById('form-edicao-lote-ocasioes');
    const aplicarHtt = campoLoteDeveAplicar('htt', form);
    const aplicarDataRevisaoHtt = campoLoteDeveAplicar('dataRevisaoHtt', form);
    const aplicarOcasioes = campoLoteDeveAplicar('ocasioes', form);
    const aplicarSugestoes = campoLoteDeveAplicar('sugestoes', form);
    if (!aplicarHtt && !aplicarDataRevisaoHtt && !aplicarOcasioes && !aplicarSugestoes) {
        avisar('Marque pelo menos um campo para aplicar aos looks selecionados.');
        return;
    }

    const htt = document.getElementById('edit-ocasioes-lote-htt')?.value.trim() || '';
    const dataRevisaoHtt = document.getElementById('edit-ocasioes-lote-data-revisao-htt')?.value || '';
    const codigoOcasiao = document.getElementById('edit-ocasioes-lote-ocasiao')?.value || '';
    const acaoOcasiao = document.getElementById('edit-ocasioes-lote-ocasiao-acao')?.value || 'adicionar';
    const pecaAcessorio = document.getElementById('edit-ocasioes-lote-acessorio')?.value.trim().toUpperCase() || '';
    const acaoAcessorio = document.getElementById('edit-ocasioes-lote-acessorio-acao')?.value || 'adicionar';

    if (aplicarOcasioes && (!codigoOcasiao || !app.mapaOcasioes[codigoOcasiao])) {
        avisar('Selecione uma ocasião válida.');
        return;
    }
    if (aplicarSugestoes && (!pecaAcessorio || !app.pecas[pecaAcessorio])) {
        avisar('Selecione um acessório ou calçado válido.');
        return;
    }

    const infoOcasiao = codigoOcasiao ? criarOcasiaoLook(codigoOcasiao) : null;
    const editadoEm = new Date().toISOString();
    idsSelecionados.forEach(lookId => {
        const lookOriginal = obterLookPorId(lookId);
        if (!lookOriginal) return;

        const lookEditado = obterLookEditavelParaOcasioes(lookId);
        const basicos = { ...(lookEditado.basicos || {}) };
        if (aplicarHtt) {
            basicos.HTT = htt;
            lookEditado.HTT = htt;
            lookEditado.htt = htt;
        }
        if (aplicarDataRevisaoHtt) basicos['Data revisão HTT'] = dataRevisaoHtt;

        if (aplicarOcasioes && infoOcasiao) {
            const mapa = new Map(normalizarOcasioesLook(lookEditado).map(item => [normalizarTexto(item.codigo || item.descricao), item]));
            const chave = normalizarTexto(codigoOcasiao);
            if (acaoOcasiao === 'remover') mapa.delete(chave);
            else mapa.set(chave, infoOcasiao);
            lookEditado.ocasioes = [...mapa.values()];
            lookEditado.ocasiao = lookEditado.ocasioes.map(item => item.descricao).join(', ');
        }

        if (aplicarSugestoes && pecaAcessorio) {
            const sugestoes = new Map((lookEditado.pecas_sugeridas || []).map(item => [normalizarTexto(item?.id), item]));
            const chave = normalizarTexto(pecaAcessorio);
            if (acaoAcessorio === 'remover') sugestoes.delete(chave);
            else sugestoes.set(chave, criarSugestaoLookPorPeca(pecaAcessorio));
            lookEditado.pecas_sugeridas = [...sugestoes.values()];
        }

        lookEditado.basicos = { ...basicos, ID: lookId };
        lookEditado.editadoLocalmente = true;
        lookEditado.editadoEm = editadoEm;
        lookEditado.substituiLookBase = Boolean(app.looks[lookId] || lookEditado.substituiLookBase) || undefined;
        lookEditado.id_original = undefined;
        app.looksFavoritos[lookId] = lookEditado;
    });

    finalizarEdicaoLooksOcasioes();
    fecharModalEdicaoLoteLooksOcasioes();
    avisar(`${idsSelecionados.length} look${idsSelecionados.length === 1 ? '' : 's'} atualizado${idsSelecionados.length === 1 ? '' : 's'} com sucesso.`, 'sucesso');
}

function criarMiniCardLookOcasioes(look) {
    const selecionado = app.filtrosOcasioes.lookId === look.id;
    const marcado = (app.looksOcasioesSelecionados || []).includes(look.id);
    return `
        <div class="ocasioes-mini-card ocasioes-mini-card-look ${selecionado ? 'selecionado' : ''} ${marcado ? 'marcado' : ''}">
            <label class="ocasioes-mini-check">
                <input type="checkbox" ${marcado ? 'checked' : ''} onchange="alternarSelecaoLookOcasioes('${escapeJsString(look.id)}')">
                <span>Selecionar</span>
            </label>
            <img src="${getCaminhoFotoLook(look.id)}" alt="${escapeHtml(look.id)}"
                 data-img-fallback="fixed">
            <strong>${escapeHtml(look.id)}</strong>
            <div class="ocasioes-mini-acoes">
                <button type="button" class="btn-secundario" onclick="mostrarDetalhesLook('${escapeHtml(look.id)}')">Ficha</button>
                <button type="button" class="btn-secundario" onclick="selecionarLookOcasioes('${escapeHtml(look.id)}')" title="Filtrar acessórios por este look">Filtrar</button>
            </div>
        </div>
    `;
}

function alternarSelecaoLookOcasioes(lookId) {
    const selecionados = new Set(app.looksOcasioesSelecionados || []);
    if (selecionados.has(lookId)) {
        selecionados.delete(lookId);
    } else {
        selecionados.add(lookId);
    }
    app.looksOcasioesSelecionados = [...selecionados];
    renderPaginaOcasioes();
}

function selecionarTodosLooksOcasioes() {
    app.looksOcasioesSelecionados = obterLooksPaginaOcasioes(app.filtrosOcasioes.ocasiao || []).map(look => look.id);
    renderPaginaOcasioes();
}

function limparSelecaoLooksOcasioes() {
    app.looksOcasioesSelecionados = [];
    renderPaginaOcasioes();
}

function obterIdsLooksSelecionadosOcasioes() {
    return [...new Set(app.looksOcasioesSelecionados || [])].filter(id => Boolean(obterLookPorId(id)));
}

function aplicarAcessorioLooksOcasioes(acao) {
    const ids = obterIdsLooksSelecionadosOcasioes();
    const pecaId = String(document.getElementById('ocasioes-lote-acessorio')?.value || '').trim().toUpperCase();
    if (!ids.length) {
        avisar('Selecione pelo menos um look.');
        return;
    }
    if (!pecaId || !app.pecas[pecaId]) {
        avisar('Selecione um acessório ou calçado válido.');
        return;
    }

    if (acao === 'remover') {
        removerAcessorioDosLooks(ids, pecaId);
    } else {
        adicionarAcessorioAosLooks(ids, pecaId);
    }
}

function aplicarOcasiaoLooksOcasioes(acao) {
    const ids = obterIdsLooksSelecionadosOcasioes();
    const codigo = String(document.getElementById('ocasioes-lote-ocasiao')?.value || '').trim();
    if (!ids.length) {
        avisar('Selecione pelo menos um look.');
        return;
    }
    if (!codigo || !app.mapaOcasioes[codigo]) {
        avisar('Selecione uma ocasião válida.');
        return;
    }

    if (acao === 'remover') {
        removerOcasioesDosLooks(ids, [codigo]);
    } else {
        adicionarOcasioesAosLooks(ids, [codigo]);
    }
}

function renderGraficoClimasOcasioes(looks) {
    const container = document.getElementById('ocasioes-grafico-climas');
    if (!container) return;

    const eixo = app.filtrosOcasioes.eixoGrafico === 'ocasioes' ? 'ocasioes' : 'climas';
    const selectEixo = document.getElementById('ocasioes-grafico-eixo');
    if (selectEixo) selectEixo.value = eixo;
    const grupos = eixo === 'ocasioes'
        ? obterGruposGraficoOcasioes()
        : obterGruposGraficoClimas(looks);

    if (grupos.length === 0) {
        container.innerHTML = '<p class="texto-ajuda">Nenhum dado para o grafico.</p>';
        return;
    }

    const maximo = Math.max(1, ...grupos.map(grupo => Math.max(grupo.atual, grupo.necessario)));

    container.innerHTML = grupos.map(grupo => `
        <button type="button"
                class="ocasioes-barra-clima ${grupo.selecionado ? 'selecionado' : ''}"
                onclick="selecionarGrupoGraficoOcasioes('${escapeJsString(grupo.tipo)}', '${escapeJsString(grupo.valor)}')"
                title="Filtrar looks e acessorios por ${escapeHtml(grupo.label)}">
            <div class="ocasioes-barras">
                <span class="barra-serie">
                    <strong>${grupo.atual}</strong>
                    <span class="barra-atual" style="height:${Math.max(4, (grupo.atual / maximo) * 96)}px" title="${grupo.atual} HTT atuais"></span>
                </span>
                <span class="barra-serie">
                    <strong>${grupo.necessario}</strong>
                    <span class="barra-htt" style="height:${Math.max(4, (grupo.necessario / maximo) * 96)}px" title="${grupo.necessario} necessários"></span>
                </span>
            </div>
            <small>${escapeHtml(grupo.label)}</small>
        </button>
    `).join('');
}

function obterGruposGraficoClimas(looks) {
    const climas = Object.values(app.climas || {})
        .filter(clima => clima.codigo && clima.codigo !== '0')
        .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true }));

    return climas.map(clima => {
        const atual = looks.filter(look => obterCodigoClimaLook(look) === String(clima.codigo) && lookEhHTT(look)).length;
        const codigos = (app.filtrosOcasioes.ocasiao || []).length
            ? app.filtrosOcasioes.ocasiao
            : obterOcasioesFiltradasPagina().map(ocasiao => ocasiao.codigo);
        const necessario = codigos.reduce((total, codigo) =>
            total + obterQuantidadeNecessariaOcasiao(app.mapaOcasioes?.[codigo], clima.codigo), 0);
        const valor = String(clima.codigo);
        return {
            label: clima.descricao || clima.codigo,
            valor,
            tipo: 'clima',
            selecionado: (app.filtrosOcasioes.clima || []).includes(valor),
            atual,
            necessario,
        };
    });
}

function obterGruposGraficoOcasioes() {
    const climas = app.filtrosOcasioes.clima || [];
    const codigosSelecionados = app.filtrosOcasioes.ocasiao || [];
    const ocasioes = obterOcasioesFiltradasPagina()
        .filter(ocasiao => codigosSelecionados.length === 0 || codigosSelecionados.includes(ocasiao.codigo));
    return ocasioes.map(ocasiao => {
        const looks = obterTodosLooks()
            .filter(look => !ehLookExcluido(look))
            .filter(look => lookTemOcasiao(look, ocasiao.codigo))
            .filter(look => climas.length === 0 || climas.includes(obterCodigoClimaLook(look)));

        const necessario = climas.length
            ? climas.reduce((total, clima) => total + obterQuantidadeNecessariaOcasiao(ocasiao, clima), 0)
            : obterTotalNecessarioOcasiao(ocasiao);
        return {
            label: `${ocasiao.codigo} ${ocasiao.descricao}`,
            valor: ocasiao.codigo,
            tipo: 'ocasiao',
            selecionado: (app.filtrosOcasioes.ocasiao || []).includes(ocasiao.codigo),
            atual: looks.filter(lookEhHTT).length,
            necessario,
        };
    });
}

function renderFichaOcasiao(codigosSelecionados, looks) {
    const container = document.getElementById('ocasioes-ficha-conteudo');
    const botaoEditar = document.getElementById('ocasioes-editar-ficha');
    const botaoSalvar = document.getElementById('ocasioes-salvar-ficha');
    const botaoCancelar = document.getElementById('ocasioes-cancelar-ficha');
    if (!container) return;

    const codigo = codigosSelecionados.length === 1 ? codigosSelecionados[0] : '';
    const ocasiao = codigo ? app.mapaOcasioes?.[codigo] || {} : null;
    const podeEditar = Boolean(codigo && ocasiao);
    if (botaoEditar) botaoEditar.style.display = podeEditar && !app.editandoOcasiao ? '' : 'none';
    if (botaoSalvar) botaoSalvar.style.display = podeEditar && app.editandoOcasiao ? '' : 'none';
    if (botaoCancelar) botaoCancelar.style.display = podeEditar && app.editandoOcasiao ? '' : 'none';

    if (!podeEditar) {
        app.editandoOcasiao = false;
        container.innerHTML = `
            <div class="ocasioes-ficha-vazia">
                <span class="ocasioes-ficha-vazia-icone" aria-hidden="true">✦</span>
                <p class="texto-ajuda">Selecione uma única ocasião para ver e editar a ficha.</p>
            </div>
        `;
        return;
    }

    const looksCount = looks.length;
    const climasNecessarios = obterClimasEditaveisOcasioes();
    const quantidadesNecessarias = obterQuantidadesNecessariasOcasiao(ocasiao);
    if (app.editandoOcasiao) {
        const tipos = [...new Set([
            ...Object.values(app.mapaOcasioes || {}).map(item => item.tipo).filter(Boolean),
            ...(app.ocasioes || []),
        ])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        container.innerHTML = `
            <div class="ocasioes-ficha-form">
                <label>
                    <span>Código</span>
                    <input id="ocasiao-edit-codigo" type="text" value="${escapeHtml(codigo)}">
                </label>
                <label>
                    <span>Nome</span>
                    <input id="ocasiao-edit-nome" type="text" value="${escapeHtml(ocasiao.descricao || '')}">
                </label>
                <label>
                    <span>Tipo</span>
                    <input id="ocasiao-edit-tipo" type="text" list="ocasioes-tipos-lista" value="${escapeHtml(ocasiao.tipo || '')}">
                    <datalist id="ocasioes-tipos-lista">
                        ${tipos.map(tipo => `<option value="${escapeHtml(tipo)}"></option>`).join('')}
                    </datalist>
                </label>
                <label>
                    <span>Data de revisão</span>
                    <input id="ocasiao-edit-data-revisao" type="date" value="${escapeHtml(ocasiao.data_revisao || '')}">
                </label>
                <label>
                    <span>Looks</span>
                    <input type="text" value="${looksCount}" disabled>
                </label>
                <div class="ocasioes-necessarios-edicao">
                    <span>Quantidade necessária por clima</span>
                    <div class="ocasioes-necessarios-grid">
                        ${climasNecessarios.map(clima => `
                            <label>
                                <span>${escapeHtml(clima.descricao || clima.codigo)}</span>
                                <input class="ocasiao-edit-necessario"
                                       type="number"
                                       min="0"
                                       step="1"
                                       inputmode="numeric"
                                       data-clima="${escapeHtml(clima.codigo)}"
                                       value="${escapeHtml(Number(quantidadesNecessarias[String(clima.codigo)] || quantidadesNecessarias[clima.codigo] || 0))}">
                            </label>
                        `).join('')}
                    </div>
                </div>
                <div class="ocasioes-adicionar-look">
                    <label>
                        <span>Pesquisar look para adicionar</span>
                        <input id="ocasiao-look-busca" type="search" list="ocasioes-looks-disponiveis" placeholder="Ex.: AL0001">
                        <datalist id="ocasioes-looks-disponiveis">
                            ${obterTodosLooks().map(look => `<option value="${escapeHtml(look.id)}">${escapeHtml(look.id)}</option>`).join('')}
                        </datalist>
                    </label>
                    <button type="button" class="btn-secundario" onclick="adicionarLookPesquisadoNaOcasiao()">Adicionar</button>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="ficha-peca ocasioes-ficha-propriedades">
            ${criarCampoFichaHtml('Código', codigo, 'ficha-grupo-azul')}
            ${criarCampoFichaHtml('Nome', ocasiao.descricao || codigo, 'ficha-grupo-vermelho')}
            ${criarCampoFichaHtml('Tipo', ocasiao.tipo || '-', 'ficha-grupo-roxo')}
            ${criarCampoFichaHtml('Data revisão', ocasiao.data_revisao ? formatarDataBR(ocasiao.data_revisao) : '-', 'ficha-grupo-azul-claro')}
            ${criarCampoFichaHtml('Looks', looksCount, 'ficha-grupo-verde')}
        </div>
        <div class="ocasioes-necessarios-resumo">
            <h4>Quantidade necessária por clima</h4>
            <div class="ocasioes-necessarios-grid">
                ${climasNecessarios.map(clima => `
                    <div class="ocasioes-necessario-card">
                        <span>${escapeHtml(clima.descricao || clima.codigo)}</span>
                        <strong>${escapeHtml(Number(quantidadesNecessarias[String(clima.codigo)] || quantidadesNecessarias[clima.codigo] || 0))}</strong>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

function editarFichaOcasiao() {
    if ((app.filtrosOcasioes.ocasiao || []).length !== 1) {
        avisar('Selecione uma única ocasião para editar.');
        return;
    }
    app.editandoOcasiao = true;
    renderPaginaOcasioes();
}

function cancelarEdicaoFichaOcasiao() {
    app.editandoOcasiao = false;
    renderPaginaOcasioes();
}

function salvarFichaOcasiao() {
    const codigoAtual = (app.filtrosOcasioes.ocasiao || [])[0];
    if (!codigoAtual) return;

    const codigoNovo = String(document.getElementById('ocasiao-edit-codigo')?.value || '').trim().toUpperCase();
    const descricao = String(document.getElementById('ocasiao-edit-nome')?.value || '').trim();
    const tipo = String(document.getElementById('ocasiao-edit-tipo')?.value || '').trim();
    const dataRevisao = String(document.getElementById('ocasiao-edit-data-revisao')?.value || '').trim();
    const quantidadesNecessarias = {};
    document.querySelectorAll('.ocasiao-edit-necessario').forEach(input => {
        const clima = String(input.dataset.clima || '').trim();
        if (!clima) return;
        quantidadesNecessarias[clima] = Math.max(0, Number.parseInt(input.value, 10) || 0);
    });
    if (!codigoNovo || !descricao) {
        avisar('Preencha pelo menos código e nome da ocasião.');
        return;
    }
    if (codigoNovo !== codigoAtual && app.mapaOcasioes[codigoNovo]) {
        avisar('Já existe uma ocasião com esse código. Escolha outro código.');
        return;
    }

    const editadaEm = new Date().toISOString();
    const ocasiaoOriginal = app.mapaOcasioes?.[codigoAtual] || {};
    const ocasiaoEditada = {
        ...ocasiaoOriginal,
        codigo: codigoNovo,
        descricao,
        tipo,
        data_revisao: dataRevisao,
        quantidades_necessarias: quantidadesNecessarias,
        total_necessario: Object.values(quantidadesNecessarias).reduce((soma, valor) => soma + valor, 0),
        editadaEm,
    };

    if (codigoNovo !== codigoAtual) {
        app.ocasioesPersonalizadas[codigoAtual] = {
            ...(app.mapaOcasioes?.[codigoAtual] || {}),
            removida: true,
            editadaEm,
        };
        substituirCodigoOcasiaoNosLooks(codigoAtual, codigoNovo, ocasiaoEditada);
    }

    app.ocasioesPersonalizadas[codigoNovo] = ocasiaoEditada;
    aplicarOcasioesPersonalizadas();
    app.filtrosOcasioes.ocasiao = [codigoNovo];
    app.editandoOcasiao = false;
    salvarDados();
    preencherFiltrosPaginaOcasioes();
    renderPaginaOcasioes();
}

function substituirCodigoOcasiaoNosLooks(codigoAtual, codigoNovo, ocasiaoNova) {
    obterTodosLooks()
        .filter(look => lookTemOcasiao(look, codigoAtual))
        .forEach(look => {
            const editado = obterLookEditavelParaOcasioes(look.id);
            editado.ocasioes = normalizarOcasioesLook(editado)
                .filter(item => normalizarTexto(item.codigo) !== normalizarTexto(codigoAtual))
                .concat([criarOcasiaoLook(codigoNovo, ocasiaoNova)]);
            editado.ocasiao = editado.ocasioes.map(item => item.descricao).join(', ');
            salvarLookEditadoPorOcasioes(editado);
        });
}

function adicionarLookPesquisadoNaOcasiao() {
    const codigo = (app.filtrosOcasioes.ocasiao || [])[0];
    const lookId = String(document.getElementById('ocasiao-look-busca')?.value || '').trim().toUpperCase();
    if (!codigo || !lookId) return;
    if (!obterLookPorId(lookId)) {
        avisar('Look não encontrado.');
        return;
    }
    adicionarOcasioesAosLooks([lookId], [codigo]);
    const input = document.getElementById('ocasiao-look-busca');
    if (input) input.value = '';
}

function obterLookEditavelParaOcasioes(lookId) {
    const lookOriginal = obterLookPorId(lookId);
    if (!lookOriginal) return null;
    return {
        ...lookOriginal,
        id: lookId,
        pecas: [...(lookOriginal.pecas || [])],
        pecas_sugeridas: [...(lookOriginal.pecas_sugeridas || [])],
        ocasioes: normalizarOcasioesLook(lookOriginal),
        basicos: {
            ...(lookOriginal.basicos || {}),
            ID: lookId,
        },
        editadoLocalmente: true,
        editadoEm: new Date().toISOString(),
        substituiLookBase: Boolean(app.looks[lookId] || lookOriginal.substituiLookBase) || undefined,
        id_original: undefined,
    };
}

function salvarLookEditadoPorOcasioes(lookEditado) {
    if (!lookEditado?.id) return;
    app.looksFavoritos[lookEditado.id] = {
        ...lookEditado,
        ocasiao: normalizarOcasioesLook(lookEditado).map(item => item.descricao).join(', '),
    };
}

function normalizarOcasioesLook(look) {
    const mapa = new Map();
    const adicionar = item => {
        if (!item) return;
        const codigoInformado = String(item.codigo || '').trim();
        const descricao = String(item.descricao || item.nome || '').trim();
        if (ocasiaoEhNaoEspecificada(descricao)) return;
        const codigoPorDescricao = obterCodigoOcasiaoPorDescricao(descricao);
        const codigo = app.mapaOcasioes?.[codigoInformado] ? codigoInformado : (codigoPorDescricao || codigoInformado);
        const info = codigo ? app.mapaOcasioes?.[codigo] : null;
        const descricaoFinal = descricao || info?.descricao || codigo;
        if (ocasiaoEhNaoEspecificada(descricaoFinal)) return;
        const chave = normalizarTexto(codigo || descricaoFinal);
        if (!chave) return;
        mapa.set(chave, {
            codigo,
            descricao: descricaoFinal,
            tipo: item.tipo || info?.tipo || '',
        });
    };

    (look?.ocasioes || []).forEach(adicionar);
    if (look?.ocasiao) {
        String(look.ocasiao).split(',').map(item => item.trim()).filter(Boolean).forEach(descricao => adicionar({ descricao }));
    }

    return [...mapa.values()];
}

function ocasiaoEhNaoEspecificada(valor) {
    return normalizarTexto(valor) === 'nao especificada';
}

function obterCodigoOcasiaoPorDescricao(descricao) {
    const alvo = normalizarTexto(descricao);
    if (!alvo) return '';
    return Object.entries(app.mapaOcasioes || {}).find(([, info]) => normalizarTexto(info?.descricao) === alvo)?.[0] || '';
}

function criarOcasiaoLook(codigo, info = app.mapaOcasioes?.[codigo]) {
    return {
        codigo,
        descricao: info?.descricao || codigo,
        tipo: info?.tipo || '',
    };
}

function adicionarOcasioesAosLooks(lookIds, codigos) {
    const validos = (codigos || []).filter(codigo => app.mapaOcasioes?.[codigo]);
    if (!validos.length) return;
    lookIds.forEach(lookId => {
        const lookEditado = obterLookEditavelParaOcasioes(lookId);
        if (!lookEditado) return;
        const mapa = new Map(normalizarOcasioesLook(lookEditado).map(item => [normalizarTexto(item.codigo || item.descricao), item]));
        validos.forEach(codigo => {
            mapa.set(normalizarTexto(codigo), criarOcasiaoLook(codigo));
        });
        lookEditado.ocasioes = [...mapa.values()];
        salvarLookEditadoPorOcasioes(lookEditado);
    });
    finalizarEdicaoLooksOcasioes();
}

function removerOcasioesDosLooks(lookIds, codigos) {
    const remover = new Set((codigos || []).map(normalizarTexto));
    if (!remover.size) return;
    lookIds.forEach(lookId => {
        const lookEditado = obterLookEditavelParaOcasioes(lookId);
        if (!lookEditado) return;
        lookEditado.ocasioes = normalizarOcasioesLook(lookEditado)
            .filter(item => !remover.has(normalizarTexto(item.codigo || item.descricao)));
        salvarLookEditadoPorOcasioes(lookEditado);
    });
    finalizarEdicaoLooksOcasioes();
}

function criarSugestaoLookPorPeca(pecaId) {
    return {
        id: pecaId,
        grupo: app.pecas?.[pecaId]?.tipo || '',
    };
}

function adicionarAcessorioAosLooks(lookIds, pecaId) {
    lookIds.forEach(lookId => {
        const lookEditado = obterLookEditavelParaOcasioes(lookId);
        if (!lookEditado) return;
        const mapa = new Map((lookEditado.pecas_sugeridas || []).filter(item => item?.id).map(item => [normalizarTexto(item.id), item]));
        mapa.set(normalizarTexto(pecaId), criarSugestaoLookPorPeca(pecaId));
        lookEditado.pecas_sugeridas = [...mapa.values()];
        salvarLookEditadoPorOcasioes(lookEditado);
    });
    finalizarEdicaoLooksOcasioes();
}

function removerAcessorioDosLooks(lookIds, pecaId) {
    const alvo = normalizarTexto(pecaId);
    lookIds.forEach(lookId => {
        const lookEditado = obterLookEditavelParaOcasioes(lookId);
        if (!lookEditado) return;
        lookEditado.pecas_sugeridas = (lookEditado.pecas_sugeridas || []).filter(item => normalizarTexto(item?.id) !== alvo);
        salvarLookEditadoPorOcasioes(lookEditado);
    });
    finalizarEdicaoLooksOcasioes();
}

function finalizarEdicaoLooksOcasioes() {
    salvarDados();
    preencherSelectLooks();
    preencherFiltrosOcasiao();
    preencherFiltrosPaginaOcasioes();
    renderPaginaOcasioes();
}

function obterQuantidadeNecessariaOcasiao(ocasiao, climaCodigo) {
    if (!ocasiao) return 0;
    const quantidades = ocasiao.quantidades_necessarias || ocasiao.quantidadesNecessarias || {};
    const chave = String(climaCodigo || '');
    const valor = quantidades[chave] ?? quantidades[Number(chave)] ?? quantidades[normalizarTexto(chave)];
    return Number(valor || 0);
}

function obterTotalNecessarioOcasiao(ocasiao) {
    if (!ocasiao) return 0;
    const total = ocasiao.total_necessario ?? ocasiao.totalNecessario;
    if (total !== undefined && total !== null && total !== '') return Number(total || 0);
    const quantidades = ocasiao.quantidades_necessarias || ocasiao.quantidadesNecessarias || {};
    return Object.values(quantidades).reduce((soma, valor) => soma + Number(valor || 0), 0);
}

function obterClimasEditaveisOcasioes() {
    return Object.values(app.climas || {})
        .filter(clima => clima.codigo && String(clima.codigo) !== '0')
        .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true }));
}

function obterQuantidadesNecessariasOcasiao(ocasiao) {
    return {
        ...(ocasiao?.quantidadesNecessarias || {}),
        ...(ocasiao?.quantidades_necessarias || {}),
    };
}

function renderOutrasOcasioesPagina(codigoSelecionado) {
    const container = document.getElementById('ocasioes-outras-lista');
    if (!container) return;

    container.innerHTML = obterOcasioesFiltradasPagina()
        .map(ocasiao => `
            <button type="button"
                    class="${ocasiao.codigo === codigoSelecionado ? 'selecionada' : ''}"
                    onclick="selecionarOcasiaoPagina('${escapeHtml(ocasiao.codigo)}')">
                <span>${escapeHtml(ocasiao.codigo)}</span>
                <strong>${escapeHtml(ocasiao.descricao)}</strong>
            </button>
        `).join('');
}

function renderSugestoesOcasioes(looks) {
    const lookSelecionado = app.filtrosOcasioes.lookId;
    const looksBase = lookSelecionado
        ? looks.filter(look => look.id === lookSelecionado)
        : looks;
    const sugestoes = coletarSugestoesPecasOcasioes(looksBase);
    const calcados = sugestoes.filter(item => normalizarTexto(app.pecas[item.id]?.tipo) === 'calcado');
    const bolsas = sugestoes.filter(item => normalizarTexto(app.pecas[item.id]?.tipo) === 'bolsa');
    const cintos = sugestoes.filter(item => normalizarTexto(app.pecas[item.id]?.tipo) === 'cinto');

    renderPecasSugestaoOcasioes('ocasioes-calcados', 'ocasioes-calcados-contagem', calcados);
    renderPecasSugestaoOcasioes('ocasioes-bolsas', 'ocasioes-bolsas-contagem', bolsas);
    renderPecasSugestaoOcasioes('ocasioes-cintos', 'ocasioes-cintos-contagem', cintos);
}

function renderOcasioesLookSelecionado(looks) {
    const painel = document.getElementById('ocasioes-look-painel');
    const container = document.getElementById('ocasioes-look-lista');
    const identificador = document.getElementById('ocasioes-look-selecionado');
    const contador = document.getElementById('ocasioes-look-contagem');
    if (!painel || !container) return;

    const look = looks.find(item => item.id === app.filtrosOcasioes.lookId);
    painel.hidden = !look;
    if (!look) {
        container.innerHTML = '';
        if (identificador) identificador.textContent = '';
        if (contador) contador.textContent = '0';
        return;
    }

    const ocasioes = obterOcasioesCadastradasLook(look);
    if (identificador) identificador.textContent = look.id;
    if (contador) contador.textContent = ocasioes.length;
    container.innerHTML = ocasioes.length
        ? ocasioes.map(ocasiao => `
            <div class="ocasioes-look-item">
                ${ocasiao.codigo ? `<strong>${escapeHtml(ocasiao.codigo)}</strong>` : ''}
                <span>${escapeHtml(ocasiao.descricao)}</span>
                ${ocasiao.tipo ? `<small>${escapeHtml(ocasiao.tipo)}</small>` : ''}
            </div>
        `).join('')
        : '<p class="texto-ajuda">Nenhuma ocasião cadastrada neste look.</p>';
}

function obterOcasioesCadastradasLook(look) {
    const encontradas = new Map();

    (look?.ocasioes || []).forEach(item => {
        const codigo = String(item?.codigo || '').trim();
        const cadastro = codigo ? app.mapaOcasioes?.[codigo] || {} : {};
        const descricao = String(item?.descricao || cadastro.descricao || codigo).trim();
        if (!descricao || ocasiaoEhNaoEspecificada(descricao)) return;
        const chave = normalizarTexto(codigo || descricao);
        encontradas.set(chave, {
            codigo,
            descricao,
            tipo: String(item?.tipo || cadastro.tipo || '').trim(),
        });
    });

    String(look?.ocasiao || '')
        .split(',')
        .map(valor => valor.trim())
        .filter(valor => valor && normalizarTexto(valor) !== 'nao especificada')
        .forEach(descricao => {
            const cadastro = Object.values(app.mapaOcasioes || {}).find(item =>
                normalizarTexto(item?.descricao) === normalizarTexto(descricao)
            ) || {};
            const codigo = String(cadastro.codigo || '').trim();
            const chave = normalizarTexto(codigo || descricao);
            if (!encontradas.has(chave)) {
                encontradas.set(chave, {
                    codigo,
                    descricao,
                    tipo: String(cadastro.tipo || '').trim(),
                });
            }
        });

    return [...encontradas.values()].sort((a, b) =>
        String(a.codigo || a.descricao).localeCompare(String(b.codigo || b.descricao), 'pt-BR', { numeric: true })
    );
}

function coletarSugestoesPecasOcasioes(looks) {
    const mapa = new Map();

    looks.forEach(look => {
        (look.pecas_sugeridas || []).forEach(item => {
            if (!item.id || !app.pecas[item.id]) return;
            if (!mapa.has(item.id)) mapa.set(item.id, item);
        });
    });

    return [...mapa.values()].sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
}

function renderPecasSugestaoOcasioes(containerId, contadorId, itens) {
    const container = document.getElementById(containerId);
    const contador = document.getElementById(contadorId);
    if (!container) return;

    if (contador) contador.textContent = itens.length;
    container.innerHTML = itens.length
        ? itens.map(item => criarMiniCardPecaOcasioes(item.id)).join('')
        : '<p class="texto-ajuda">Nenhuma sugestao encontrada.</p>';
}

function criarMiniCardPecaOcasioes(id) {
    const peca = app.pecas[id];
    if (!peca) return '';

    return `
        <button type="button" class="ocasioes-mini-card" onclick="mostrarDetalhesPeca('${escapeHtml(id)}')">
            <img src="${getCaminhoFoto(id)}" alt="${escapeHtml(id)}"
                 data-img-fallback="fixed">
            <strong>${escapeHtml(id)}</strong>
        </button>
    `;
}

function inicializarHistorico() {
    if (!document.getElementById('historico')) return;

    preencherFiltrosSemUso();

    if (!app.mesCalendarioHistorico) {
        const referencia = obterDataReferenciaHistorico() || new Date();
        app.mesCalendarioHistorico = formatarMesInput(referencia);
    }

    if (app.historico.length > 0) {
        aplicarFiltroHistoricoAtivo();
    } else {
        renderHistorico([], null, null);
    }

    renderCalendarioHistorico();
    renderPecasSemUso();
}

function atualizarHistorico(dias) {
    atualizarHistoricoPeriodo(dias);
}

function aplicarFiltroHistoricoAtivo() {
    if (!app.filtroHistoricoAtivo) {
        app.filtroHistoricoAtivo = { tipo: 'periodo', dias: 7 };
    }

    const filtro = app.filtroHistoricoAtivo;

    if (filtro.tipo === 'todos') {
        atualizarHistoricoCompleto();
        return;
    }

    if (filtro.tipo === 'intervalo') {
        const inicio = filtro.inicio;
        const fim = filtro.fim || inicio;
        preencherDatasHistorico(inicio, fim);
        renderHistorico(obterRegistrosHistoricoEntre(inicio, fim), inicio, fim);
        marcarFiltroPeriodoHistorico(null);
        return;
    }

    atualizarHistoricoPeriodo(filtro.dias || 30);
}

function atualizarHistoricoPeriodo(dias) {
    app.filtroHistoricoAtivo = { tipo: 'periodo', dias };
    salvarEstadoFiltros();
    const referencia = obterDataReferenciaHistorico();
    if (!referencia) {
        renderHistorico([], null, null);
        return;
    }

    const fim = formatarDataInput(referencia);
    const inicioData = new Date(referencia);
    inicioData.setDate(inicioData.getDate() - dias + 1);
    const inicio = formatarDataInput(inicioData);

    preencherDatasHistorico(inicio, fim);
    renderHistorico(obterRegistrosHistoricoEntre(inicio, fim), inicio, fim);
    marcarFiltroPeriodoHistorico(`${dias}`);
}

function atualizarHistoricoCompleto() {
    app.filtroHistoricoAtivo = { tipo: 'todos' };
    salvarEstadoFiltros();
    const intervalo = obterIntervaloCompletoHistorico();
    if (!intervalo) {
        renderHistorico([], null, null);
        return;
    }

    preencherDatasHistorico(intervalo.inicio, intervalo.fim);
    renderHistorico(obterRegistrosHistoricoEntre(intervalo.inicio, intervalo.fim), intervalo.inicio, intervalo.fim);
    marcarFiltroPeriodoHistorico('todos');
}

function consultarHistoricoPorDatas() {
    const inicio = document.getElementById('historico-data-inicio')?.value;
    const fim = document.getElementById('historico-data-fim')?.value || inicio;

    if (!inicio || !fim) {
        avisar('Escolha pelo menos a data inicial.');
        return;
    }

    if (inicio > fim) {
        avisar('A data inicial precisa ser anterior ou igual à data final.');
        return;
    }

    renderHistorico(obterRegistrosHistoricoEntre(inicio, fim), inicio, fim);
    app.filtroHistoricoAtivo = { tipo: 'intervalo', inicio, fim };
    salvarEstadoFiltros();
    marcarFiltroPeriodoHistorico(null);
}

