/* ==================== MODULO: HISTORICO ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

function renderHistorico(registrosPeriodo, inicio, fim) {
    registrosPeriodo = registrosPeriodo.filter(reg => Array.isArray(reg.pecas) && reg.pecas.length > 0);
    const registrosUsoPeriodo = obterRegistrosUso(registrosPeriodo);
    app.registrosHistoricoPeriodo = registrosPeriodo;

    atualizarResumoPeriodo(registrosPeriodo, inicio, fim);
    renderResumoItensPeriodo(registrosUsoPeriodo);
    renderTabelaPecasMaisUsadas(registrosUsoPeriodo);
    renderDetalheHistorico(registrosPeriodo);
    atualizarStatsHistorico(registrosUsoPeriodo);
    renderCalendarioHistorico(inicio, fim);
    renderPecasSemUso();

    console.log(`Histórico atualizado: ${registrosPeriodo.length} registros`);
}

function renderCalendarioHistorico(inicioSelecionado = null, fimSelecionado = null) {
    const container = document.getElementById('calendario-historico');
    const label = document.getElementById('calendario-mes-label');
    if (!container || !label) return;

    if (!app.mesCalendarioHistorico) {
        const referencia = obterDataReferenciaHistorico() || new Date();
        app.mesCalendarioHistorico = formatarMesInput(referencia);
    }

    const [ano, mes] = app.mesCalendarioHistorico.split('-').map(Number);
    const primeiroDia = new Date(ano, mes - 1, 1);
    const diasNoMes = new Date(ano, mes, 0).getDate();
    const inicioSemana = primeiroDia.getDay();
    const registrosPorDia = agruparRegistrosPorDia(obterRegistrosHistoricoAtivos(app.historico));
    const nomesDias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    const mesLabel = primeiroDia.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    label.textContent = mesLabel.charAt(0).toUpperCase() + mesLabel.slice(1);
    container.innerHTML = nomesDias.map(dia => `<div class="calendario-dia-semana">${dia}</div>`).join('');

    for (let i = 0; i < inicioSemana; i++) {
        container.insertAdjacentHTML('beforeend', '<div class="calendario-dia vazio"></div>');
    }

    for (let dia = 1; dia <= diasNoMes; dia++) {
        const dataISO = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
        const registros = registrosPorDia[dataISO] || [];
        const temUsoReal = registros.some(registro => !registroEhAgendamento(registro));
        const temAgendamento = registros.some(registro => registroEhAgendamento(registro));
        const pecas = [...new Set(registros.flatMap(reg => reg.pecas || []))].filter(id => app.pecas[id]);
        const selecionado = inicioSelecionado && fimSelecionado && dataISO >= inicioSelecionado && dataISO <= fimSelecionado;
        const fotos = pecas.slice(0, 3).map(id => `
            <img src="${getCaminhoFoto(id)}" alt="${id}"
                 data-img-hide-on-error>
        `).join('');

        container.insertAdjacentHTML('beforeend', `
            <button type="button"
                    class="calendario-dia ${registros.length ? 'tem-uso' : ''} ${temAgendamento && !temUsoReal ? 'tem-agendamento' : ''} ${selecionado ? 'selecionado' : ''}"
                    data-data="${dataISO}">
                <span>${dia}</span>
                <div class="calendario-miniaturas">${fotos}</div>
                ${registros.length ? `<small>${pecas.length} peças${temAgendamento && !temUsoReal ? ' agendadas' : ''}</small>` : ''}
            </button>
        `);
    }

    container.querySelectorAll('.calendario-dia.tem-uso').forEach(botao => {
        botao.addEventListener('click', () => selecionarDiaCalendarioHistorico(botao.dataset.data));
    });
}

function navegarMesCalendarioHistorico(delta) {
    const referencia = app.mesCalendarioHistorico
        ? new Date(`${app.mesCalendarioHistorico}-01T12:00:00`)
        : (obterDataReferenciaHistorico() || new Date());

    referencia.setMonth(referencia.getMonth() + delta);
    app.mesCalendarioHistorico = formatarMesInput(referencia);
    salvarEstadoFiltros();
    renderCalendarioHistorico(
        document.getElementById('historico-data-inicio')?.value || null,
        document.getElementById('historico-data-fim')?.value || null
    );
}

function selecionarDiaCalendarioHistorico(dataISO) {
    app.filtroHistoricoAtivo = { tipo: 'intervalo', inicio: dataISO, fim: dataISO };
    salvarEstadoFiltros();
    preencherDatasHistorico(dataISO, dataISO);
    renderHistorico(obterRegistrosHistoricoEntre(dataISO, dataISO), dataISO, dataISO);
    marcarFiltroPeriodoHistorico(null);
}

function renderPecasSemUso() {
    const container = document.getElementById('pecas-sem-uso');
    if (!container) return;

    const referencia = new Date();
    const ultimoUso = obterUltimoUsoPorPeca();
    const pecas = Object.values(app.pecas)
        .filter(peca => peca.situacao !== 'excluída')
        .map(peca => {
            const data = ultimoUso[peca.id] || null;
            const dias = data ? diferencaDias(data, referencia) : null;
            return { peca, data, dias };
        })
        .filter(item => pecaPassaFiltroSemUso(item))
        .sort((a, b) => {
            if (a.dias === null && b.dias === null) return a.peca.id.localeCompare(b.peca.id);
            if (a.dias === null) return -1;
            if (b.dias === null) return 1;
            return b.dias - a.dias;
        });

    if (pecas.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--cor-texto-cinza);">Nenhuma peça encontrada para esses filtros.</p>';
        return;
    }

    container.innerHTML = pecas.map(({ peca, data, dias }) => `
        <button type="button" class="peca-sem-uso-card" onclick="mostrarDetalhesPeca('${escapeJsString(peca.id)}')">
            <img src="${getCaminhoFoto(peca.id)}" alt="${peca.id}"
                 data-img-fallback="fixed">
            <strong>${peca.id}</strong>
            <span>${dias === null ? 'Nunca usada' : `${dias} dias`}</span>
            <small>${data ? `Último uso: ${formatarDataBR(formatarDataInput(data))}` : 'Sem registro'}</small>
        </button>
    `).join('');
}

function preencherFiltrosSemUso() {
    const selectTipo = document.getElementById('filtro-sem-uso-tipo');
    const selectLocal = document.getElementById('filtro-sem-uso-local');
    const selectSituacao = document.getElementById('filtro-sem-uso-situacao');
    const selectTempo = document.getElementById('filtro-sem-uso-tempo');

    preencherSelectFiltroSemUso(selectTipo, 'tipo', 'Todos os tipos');
    preencherSelectFiltroSemUso(selectLocal, 'local', 'Todos os locais');
    preencherSelectFiltroSemUso(selectSituacao, 'situacao', 'Todas as situações');

    if (selectTipo) selectTipo.value = app.filtrosSemUso.tipo || '';
    if (selectLocal) selectLocal.value = app.filtrosSemUso.local || '';
    if (selectSituacao) selectSituacao.value = app.filtrosSemUso.situacao || '';
    if (selectTempo) selectTempo.value = app.filtrosSemUso.tempo || '';
}

function preencherSelectFiltroSemUso(select, campo, labelTodos) {
    if (!select || select.dataset.preenchido === 'true') return;

    const valores = [...new Set(Object.values(app.pecas)
        .filter(peca => peca.situacao !== 'excluída' && valorVisivel(peca[campo]))
        .map(peca => peca[campo]))]
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));

    select.innerHTML = `<option value="">${labelTodos}</option>` +
        valores.map(valor => `<option value="${escapeHtml(valor)}">${escapeHtml(valor)}</option>`).join('');
    select.dataset.preenchido = 'true';
}

function atualizarFiltroSemUso(campo, evento) {
    app.filtrosSemUso[campo] = evento.target.value;
    salvarEstadoFiltros();
    renderPecasSemUso();
}

function pecaPassaFiltroSemUso({ peca, dias }) {
    const { tipo, local, situacao, tempo } = app.filtrosSemUso;

    if (tipo && peca.tipo !== tipo) return false;
    if (local && peca.local !== local) return false;
    if (situacao && peca.situacao !== situacao) return false;
    return pecaPassaFiltroTempoSemUso(dias, tempo);
}

function pecaPassaFiltroTempoSemUso(dias, tempo) {
    if (!tempo) return true;
    if (tempo === 'nunca') return dias === null;

    if (dias === null) return false;
    if (tempo === 'mais-1095') return dias > 1095;

    const faixas = {
        90: { min: 0, max: 90 },
        180: { min: 91, max: 180 },
        365: { min: 181, max: 365 },
        730: { min: 366, max: 730 },
        1095: { min: 731, max: 1095 },
    };
    const faixa = faixas[tempo];

    return faixa ? dias >= faixa.min && dias <= faixa.max : true;
}

function obterUltimoUsoPorPeca() {
    const ultimoUso = {};

    obterRegistrosUso(app.historico).forEach(reg => {
        const dia = obterDiaRegistro(reg);
        if (!dia) return;
        const data = new Date(`${dia}T12:00:00`);

        (reg.pecas || []).forEach(id => {
            if (!app.pecas[id]) return;
            if (!ultimoUso[id] || data > ultimoUso[id]) {
                ultimoUso[id] = data;
            }
        });
    });

    return ultimoUso;
}

function obterTotalUsosPorPeca() {
    return AppUtils.contarUsosPorPeca(obterRegistrosUso(app.historico));
}

function diferencaDias(dataInicio, dataFim) {
    const inicio = new Date(dataInicio.getFullYear(), dataInicio.getMonth(), dataInicio.getDate());
    const fim = new Date(dataFim.getFullYear(), dataFim.getMonth(), dataFim.getDate());
    return Math.max(0, Math.round((fim - inicio) / (24 * 60 * 60 * 1000)));
}

function alterarTipoResumoHistorico(tipo) {
    app.resumoHistoricoTipo = 'looks';
    renderResumoItensPeriodo(app.registrosHistoricoPeriodo || []);
}

function renderResumoItensPeriodo(registrosPeriodo) {
    const container = document.getElementById('historico-resumo-itens');
    const filtrosContainer = document.getElementById('historico-resumo-filtros');
    if (!container) return;

    app.resumoHistoricoTipo = 'looks';
    const resumoCompleto = calcularResumoUsoHistorico(registrosPeriodo, 'looks')
        .map(criarItemResumoLookHistorico)
        .filter(item => item.look);

    if (filtrosContainer) {
        filtrosContainer.innerHTML = criarFiltrosResumoHistorico(resumoCompleto);
    }

    const resumo = ordenarResumoHistorico(filtrarResumoHistorico(resumoCompleto));
    if (resumo.length === 0) {
        container.innerHTML = '<p class="texto-ajuda">Nenhum look usado neste periodo com esses filtros.</p>';
        return;
    }

    container.innerHTML = `
        <div class="historico-resumo-cabecalho">
            ${COLUNAS_RESUMO_HISTORICO_LOOKS.map(criarCabecalhoResumoHistorico).join('')}
        </div>
        ${resumo.map(criarLinhaResumoHistoricoLook).join('')}
    `;
}

const COLUNAS_RESUMO_HISTORICO_LOOKS = [
    { campo: 'id', titulo: 'Foto e ID', classe: 'historico-resumo-id' },
    { campo: 'htt', titulo: 'HTT' },
    { campo: 'dataRevisaoHtt', titulo: 'Data revisão HTT' },
    { campo: 'periodo', titulo: 'Usos período' },
    { campo: 'total', titulo: 'Usos total' },
    { campo: 'primeiro', titulo: 'Primeiro uso' },
    { campo: 'ultimo', titulo: 'Último uso' },
    { campo: 'dataCriacao', titulo: 'Data criação' },
    { campo: 'dataUltimaAlteracao', titulo: 'Data últ. alteração' },
    { campo: 'dataAtualizacao', titulo: 'Data atualização' },
];

function criarCabecalhoResumoHistorico(coluna) {
    const ordenacao = app.ordenacaoResumoHistorico || {};
    const ativo = ordenacao.campo === coluna.campo;
    const indicador = ativo ? (ordenacao.direcao === 'desc' ? '↓' : '↑') : '';
    return `
        <button type="button" class="historico-resumo-ordenar ${coluna.classe || ''} ${ativo ? 'ativo' : ''}" onclick="ordenarResumoHistoricoPor('${coluna.campo}')">
            <span>${escapeHtml(coluna.titulo)}</span>
            <small aria-hidden="true">${indicador}</small>
        </button>
    `;
}

function criarItemResumoLookHistorico(item) {
    const look = obterLookPorId(item.id);
    const dataRevisaoHtt = obterCampoLookPorNomes(look, ['Data revisão HTT', 'Data revisao HTT', 'Revisão HTT', 'Revisao HTT']);
    const dataCriacao = obterDataCriacaoLook(look);
    const dataUltimaAlteracao = obterDataUltimaAlteracaoLook(look);
    const dataAtualizacao = obterDataAtualizacaoLook(look);
    return {
        ...item,
        look,
        periodo: item.total,
        usosPeriodoTexto: formatarUsosLookCompacto(item.registrados, item.inferidos),
        usosTotalTexto: formatarUsosLookCompacto(item.totalRegistrados, item.totalInferidos),
        htt: obterHttLook(look),
        dataRevisaoHtt,
        dataCriacao,
        dataUltimaAlteracao,
        dataAtualizacao,
        categoria: obterCategoriaLook(look),
        utilizacao: obterUtilizacaoLook(look),
    };
}

function criarFiltrosResumoHistorico(resumo) {
    const filtros = app.filtrosResumoHistorico || {};
    return `
        ${criarFiltroResumoHistorico('categoria', 'Categoria', resumo.map(item => item.categoria), filtros.categoria)}
        ${criarFiltroResumoHistorico('utilizacao', 'Utilização', resumo.map(item => item.utilizacao), filtros.utilizacao)}
    `;
}

function criarFiltroResumoHistorico(campo, rotulo, valores, selecionado = '') {
    const opcoes = [...new Set((valores || []).filter(valorVisivel))]
        .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' }));
    return `
        <label>
            <span>${escapeHtml(rotulo)}</span>
            <select onchange="alterarFiltroResumoHistorico('${campo}', this.value)">
                <option value="" ${selecionado ? '' : 'selected'}>Todas</option>
                ${opcoes.map(valor => `<option value="${escapeHtml(valor)}" ${String(valor) === String(selecionado) ? 'selected' : ''}>${escapeHtml(valor)}</option>`).join('')}
            </select>
        </label>
    `;
}

function alterarFiltroResumoHistorico(campo, valor) {
    app.filtrosResumoHistorico = {
        ...(app.filtrosResumoHistorico || {}),
        [campo]: valor,
    };
    salvarEstadoFiltros();
    renderResumoItensPeriodo(app.registrosHistoricoPeriodo || []);
}

function filtrarResumoHistorico(resumo) {
    const filtros = app.filtrosResumoHistorico || {};
    return (resumo || []).filter(item => {
        if (filtros.categoria && normalizarTexto(item.categoria) !== normalizarTexto(filtros.categoria)) return false;
        if (filtros.utilizacao && normalizarTexto(item.utilizacao) !== normalizarTexto(filtros.utilizacao)) return false;
        return true;
    });
}

function ordenarResumoHistoricoPor(campo) {
    const atual = app.ordenacaoResumoHistorico || {};
    const direcao = atual.campo === campo && atual.direcao === 'asc' ? 'desc' : 'asc';
    app.ordenacaoResumoHistorico = { campo, direcao };
    salvarEstadoFiltros();
    renderResumoItensPeriodo(app.registrosHistoricoPeriodo || []);
}

function ordenarResumoHistorico(resumo) {
    const { campo = 'periodo', direcao = 'desc' } = app.ordenacaoResumoHistorico || {};
    const multiplicador = direcao === 'desc' ? -1 : 1;
    return [...(resumo || [])].sort((a, b) =>
        compararValoresResumoHistorico(obterValorResumoHistorico(a, campo), obterValorResumoHistorico(b, campo)) * multiplicador
        || String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true })
    );
}

function obterValorResumoHistorico(item, campo) {
    if (campo === 'id') return item.id;
    if (campo === 'periodo') return item.total;
    if (campo === 'total') return item.totalGeral;
    return item[campo] ?? '';
}

function compararValoresResumoHistorico(valorA, valorB) {
    const vazioA = !valorVisivel(valorA);
    const vazioB = !valorVisivel(valorB);
    if (vazioA && vazioB) return 0;
    if (vazioA) return 1;
    if (vazioB) return -1;

    const numeroA = Number(String(valorA).replace(',', '.'));
    const numeroB = Number(String(valorB).replace(',', '.'));
    if (Number.isFinite(numeroA) && Number.isFinite(numeroB)) return numeroA - numeroB;

    const dataA = normalizarDataHistorico(valorA);
    const dataB = normalizarDataHistorico(valorB);
    if (dataA && dataB) return dataA.localeCompare(dataB);

    return String(valorA).localeCompare(String(valorB), 'pt-BR', { numeric: true, sensitivity: 'base' });
}

function calcularResumoUsoHistorico(registrosPeriodo, tipo) {
    const contagemPeriodo = contarUsosHistorico(registrosPeriodo, tipo);
    const contagemTotal = contarUsosHistorico(obterRegistrosUso(app.historico), tipo);

    return [...contagemPeriodo.values()]
        .map(itemPeriodo => {
            const itemTotal = contagemTotal.get(normalizarTexto(itemPeriodo.id)) || itemPeriodo;
            return {
                ...itemPeriodo,
                totalRegistrados: itemTotal.registrados || 0,
                totalInferidos: itemTotal.inferidos || 0,
                totalGeral: itemTotal.total || itemPeriodo.total,
                primeiro: itemTotal.primeiro || itemPeriodo.primeiro,
                ultimo: itemTotal.ultimo || itemPeriodo.ultimo,
            };
        })
        .sort((a, b) => b.total - a.total || String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
}

function contarUsosHistorico(registros, tipo) {
    const mapa = new Map();
    registros = obterRegistrosUso(registros);

    if (tipo === 'looks') {
        obterUsosLooksAgrupadosPorDia(registros).forEach(({ dia, registrados, inferidos }) => {
            registrados.forEach(id => incrementarUsoLookDetalhado(mapa, id, 'registrado', dia));
            inferidos.forEach(id => incrementarUsoLookDetalhado(mapa, id, 'inferido', dia));
        });
        return mapa;
    }

    (registros || []).forEach(registro => {
        const dia = obterDiaRegistro(registro);
        if (!dia) return;

        const ids = [...new Set(registro.pecas || [])].filter(Boolean);

        ids.forEach(id => {
            const atual = mapa.get(id) || { id, registrados: 0, inferidos: 0, total: 0, primeiro: dia, ultimo: dia };
            atual.total += 1;
            if (dia < atual.primeiro) atual.primeiro = dia;
            if (dia > atual.ultimo) atual.ultimo = dia;
            mapa.set(id, atual);
        });
    });

    return mapa;
}

function criarLinhaResumoHistorico(item, tipo) {
    const existe = tipo === 'pecas' ? Boolean(app.pecas[item.id]) : Boolean(obterLookPorId(item.id));
    const detalhe = tipo === 'pecas'
        ? app.pecas[item.id]?.tipo || 'Peca'
        : obterLookPorId(item.id)?.nome || 'Look';
    const foto = tipo === 'pecas' ? getCaminhoFoto(item.id) : getCaminhoFotoLook(item.id);
    const acao = existe
        ? (tipo === 'pecas' ? `mostrarDetalhesPeca('${item.id}')` : `mostrarDetalhesLook('${item.id}')`)
        : '';

    return `
        <button type="button" class="historico-resumo-linha" ${acao ? `onclick="${acao}"` : 'disabled'}>
            <span class="historico-resumo-id">
                <img src="${escapeHtml(foto)}" alt="${escapeHtml(item.id)}"
                     data-img-fallback="fixed">
                <span>
                    <strong>${escapeHtml(item.id)}</strong>
                    <small>${escapeHtml(detalhe)}</small>
                </span>
            </span>
            <span>${item.periodo}</span>
            <span>${item.total}</span>
            <span>${formatarDataBR(item.primeiro)}</span>
            <span>${formatarDataBR(item.ultimo)}</span>
        </button>
    `;
}

function criarLinhaResumoHistoricoLook(item) {
    const look = item.look;
    const detalhe = look?.nome || 'Look';
    const foto = getCaminhoFotoLook(item.id);

    return `
        <button type="button" class="historico-resumo-linha" onclick="mostrarDetalhesLook('${escapeHtml(item.id)}')">
            <span class="historico-resumo-id">
                <img src="${escapeHtml(foto)}" alt="${escapeHtml(item.id)}"
                     data-img-fallback="fixed">
                <span>
                    <strong>${escapeHtml(item.id)}</strong>
                    <small>${escapeHtml(detalhe)}</small>
                </span>
            </span>
            <span>${escapeHtml(valorTabelaPeca(item.htt))}</span>
            <span>${escapeHtml(formatarDataResumoHistorico(item.dataRevisaoHtt))}</span>
            <span>${escapeHtml(item.usosPeriodoTexto)}</span>
            <span>${escapeHtml(item.usosTotalTexto)}</span>
            <span>${escapeHtml(formatarDataResumoHistorico(item.primeiro))}</span>
            <span>${escapeHtml(formatarDataResumoHistorico(item.ultimo))}</span>
            <span>${escapeHtml(formatarDataResumoHistorico(item.dataCriacao))}</span>
            <span>${escapeHtml(formatarDataResumoHistorico(item.dataUltimaAlteracao))}</span>
            <span>${escapeHtml(formatarDataResumoHistorico(item.dataAtualizacao))}</span>
        </button>
    `;
}

function formatarDataResumoHistorico(valor) {
    if (!valor && valor !== 0) return '-';
    const data = normalizarDataHistorico(valor);
    if (data) return formatarDataBR(data.slice(0, 10));
    return String(valor);
}

function renderTabelaPecasMaisUsadas(registrosPeriodo) {
    const contagem = {};
    registrosPeriodo = obterRegistrosUso(registrosPeriodo);
    registrosPeriodo.forEach(reg => {
        (reg.pecas || []).forEach(id => {
            contagem[id] = (contagem[id] || 0) + 1;
        });
    });

    const sortidos = Object.entries(contagem)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

    const container = document.getElementById('tabela-historico');
    if (!container) return;

    if (sortidos.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--cor-texto-cinza);">Nenhum uso encontrado neste período.</p>';
        return;
    }

    container.innerHTML = sortidos
        .filter(([id]) => app.pecas[id])
        .map(([id, usos]) => `
            <button type="button" class="peca-mais-usada-card" onclick="mostrarDetalhesPeca('${escapeJsString(id)}')">
                <img src="${getCaminhoFoto(id)}" alt="${id}" data-id="${id}"
                     data-img-fallback="fixed">
                <strong>${id}</strong>
                <span>${usos} usos</span>
            </button>
        `)
        .join('');
}

function atualizarStatsHistorico(registrosPeriodo) {
    const statCards = document.querySelectorAll('.stat-numero');
    if (statCards.length < 3) return;

    statCards[0].textContent = registrosPeriodo.length;
    statCards[1].textContent = new Set(registrosPeriodo.flatMap(reg => reg.pecas || [])).size;

    const looksUsados = new Set();
    registrosPeriodo.forEach(reg => {
        obterLookIdsRegistroOuInferidos(reg).forEach(id => looksUsados.add(id));
    });
    statCards[2].textContent = looksUsados.size;
}

function renderDetalheHistorico(registrosPeriodo) {
    const container = document.getElementById('detalhe-historico');
    if (!container) return;

    if (registrosPeriodo.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--cor-texto-cinza);">Nenhum registro encontrado para esse período.</p>';
        return;
    }

    const registrosPorDia = agruparRegistrosPorDia(registrosPeriodo);
    container.innerHTML = '';

    Object.entries(registrosPorDia)
        .sort(([diaA], [diaB]) => diaB.localeCompare(diaA))
        .forEach(([dia, registros]) => {
            const pecasDiaMap = new Map();
            registros.forEach(registro => {
                (registro.pecas || []).forEach(id => {
                    if (!app.pecas[id]) return;
                    const atual = pecasDiaMap.get(id);
                    const origem = !registroEhAgendamento(registro) || atual?.origem === 'registrado' ? 'registrado' : 'agendado';
                    pecasDiaMap.set(id, { id, origem });
                });
            });
            const pecasDia = [...pecasDiaMap.values()];
            const looksDiaMap = new Map();
            registros.flatMap(reg => obterLooksRegistroComOrigem(reg)).forEach(item => {
                if (!obterLookPorId(item.id)) return;
                const atual = looksDiaMap.get(item.id);
                const origem = escolherOrigemHistorico(atual?.origem, item.origem);
                looksDiaMap.set(item.id, { id: item.id, origem });
            });
            const looksDia = [...looksDiaMap.values()];

            const grupo = document.createElement('div');
            grupo.className = 'historico-dia';
            grupo.dataset.dia = dia;

            const looksHtml = looksDia.length > 0
                ? looksDia.map(item => criarCardLookHistorico(item.id, item.origem, { dia, removivel: true })).join('')
                : '<p class="texto-ajuda">Nenhum look identificado nesse dia.</p>';

            const pecasHtml = pecasDia.length > 0
                ? pecasDia.map(item => criarCardPecaHistorico(item.id, { dia, removivel: true, agendado: item.origem === 'agendado' })).join('')
                : '<p class="texto-ajuda">Nenhuma peça identificada nesse dia.</p>';

            grupo.innerHTML = `
                <div class="historico-dia-cabecalho">
                    <h4>${formatarDataBR(dia)}</h4>
                    <span>${pecasDia.length} peças · ${looksDia.length} looks</span>
                </div>
                <div class="historico-bloco">
                    <h5>Looks</h5>
                    <div class="historico-look-grid">${looksHtml}</div>
                </div>
                <div class="historico-bloco">
                    <div class="historico-bloco-topo">
                        <h5>Peças</h5>
                        <button type="button" class="btn-secundario" data-criar-look-dia onclick="abrirCriacaoLookHistorico('${escapeJsString(dia)}')" disabled>
                            Criar look
                        </button>
                    </div>
                    <div class="historico-look-existente" data-look-existente-dia></div>
                    <div class="historico-pecas-grid">${pecasHtml}</div>
                </div>
            `;

            container.appendChild(grupo);
        });
}

function escolherOrigemHistorico(origemAtual, origemNova) {
    const pesos = { registrado: 3, agendado: 2, inferido: 1 };
    return (pesos[origemNova] || 0) > (pesos[origemAtual] || 0) ? origemNova : (origemAtual || origemNova || 'inferido');
}

function criarCardLookHistorico(id, origem = 'registrado', opcoes = {}) {
    const look = obterLookPorId(id);
    const pecas = (look?.pecas || []).filter(pid => app.pecas[pid]);
    const nome = look?.nome || look?.id || id;
    const origemNormalizada = ['inferido', 'agendado'].includes(origem) ? origem : 'registrado';
    const origemLabel = origemNormalizada === 'inferido'
        ? 'Inferido pelas peças'
        : (origemNormalizada === 'agendado' ? 'Agendado' : 'Registrado no histórico');
    const idJs = escapeHtml(JSON.stringify(String(id)));
    const diaJs = escapeHtml(JSON.stringify(String(opcoes.dia || '')));
    const acaoRemover = opcoes.removivel && opcoes.dia
        ? `<button type="button" class="historico-look-remover" onclick="event.stopPropagation(); removerLookDoHistoricoDia(${diaJs}, ${idJs})">Remover</button>`
        : '';

    return `
        <div class="historico-look-card historico-look-${origemNormalizada}" onclick="mostrarDetalhesLook(${idJs})">
            <img src="${getCaminhoFotoLook(id)}" alt="${escapeHtml(nome)}" class="historico-look-foto"
                 data-img-fallback="fixed">
            <strong>${escapeHtml(nome)}</strong>
            <small>${pecas.length} peças</small>
            <span class="historico-look-origem">${origemLabel}</span>
            ${acaoRemover}
        </div>
    `;
}

function criarCardPecaHistorico(id, opcoes = {}) {
    const peca = app.pecas[id];
    if (!peca) return '';
    const semSeletor = Boolean(opcoes.semSeletor);
    const classeAgendada = opcoes.agendado ? 'historico-peca-agendada' : '';

    const acaoRemover = opcoes.removivel && opcoes.dia
        ? `<button type="button" class="historico-peca-remover" onclick="removerPecaDoHistoricoDia('${escapeJsString(opcoes.dia)}', '${escapeJsString(id)}')">Remover</button>`
        : '';

    return `
        <div class="historico-peca-card ${classeAgendada} ${semSeletor ? 'historico-peca-sem-seletor' : 'historico-peca-selecionavel'} ${opcoes.compacto ? 'historico-peca-compacto' : ''}" ${semSeletor ? '' : 'onclick="alternarCardPecaLookHistorico(event, this)"'}>
            ${semSeletor ? '' : `<label class="historico-peca-check" title="Selecionar para criar look">
                <input type="checkbox" value="${id}" onchange="alternarPecaLookHistorico(this)">
                <span></span>
            </label>`}
            <img src="${getCaminhoFoto(id)}" alt="${peca.tipo}" data-id="${id}"
                 data-img-fallback="fixed">
            <span>${peca.tipo}</span>
            <small>${id}</small>
            ${opcoes.agendado ? '<small class="historico-peca-origem">Agendada</small>' : ''}
            <button type="button" class="historico-peca-detalhes" onclick="mostrarDetalhesPeca('${escapeJsString(id)}')">Ficha</button>
            ${acaoRemover}
        </div>
    `;
}

async function removerPecaDoHistoricoDia(dia, pecaId) {
    const peca = app.pecas[pecaId];
    const nome = peca?.tipo || pecaId;
    const confirmado = await confirmar(`Remover ${nome} (${pecaId}) do histórico de ${formatarDataBR(dia)}?`);
    if (!confirmado) return;

    let alterou = false;

    app.historico = app.historico
        .map(registro => {
            if (obterDiaRegistro(registro) !== dia || !(registro.pecas || []).includes(pecaId)) {
                return registro;
            }

            alterou = true;
            const pecasAtualizadas = (registro.pecas || []).filter(id => id !== pecaId);
            const lookIdsAtualizados = obterLookIdsRegistro(registro)
                .filter(lookId => lookContinuaValidoNoRegistro(lookId, pecasAtualizadas));

            return {
                ...registro,
                pecas: pecasAtualizadas,
                lookId: lookIdsAtualizados[0] || null,
                lookIds: lookIdsAtualizados,
                alteradoEm: new Date().toISOString(),
            };
        })
        .filter(registro => (registro.pecas || []).length > 0);

    if (!alterou) return;

    if (app.pecasSelecionadasLookHistorico[dia]) {
        app.pecasSelecionadasLookHistorico[dia] = app.pecasSelecionadasLookHistorico[dia].filter(id => id !== pecaId);
    }

    salvarDados();
    atualizarHistoricoAposEdicao();
}

async function removerLookDoHistoricoDia(dia, lookId) {
    const look = obterLookPorId(lookId);
    const nome = look?.nome || look?.id || lookId;
    const confirmado = await confirmar(`Remover ${nome} do histórico de ${formatarDataBR(dia)}?`);
    if (!confirmado) return;

    const alvo = normalizarTexto(lookId);
    let alterou = false;

    app.historico = app.historico.map(registro => {
        if (obterDiaRegistro(registro) !== dia) return registro;

        const registrados = [registro.lookId, ...(registro.lookIds || [])].filter(Boolean);
        const inferidos = inferirLookIdsPelasPecas(registro.pecas || []);
        const apareceNoRegistro = [...registrados, ...inferidos].some(id => normalizarTexto(id) === alvo);

        if (!apareceNoRegistro) return registro;

        alterou = true;
        const lookIdsAtualizados = registrados.filter(id => normalizarTexto(id) !== alvo);
        const ignorados = obterIdsLooksIgnoradosRegistro(registro);
        ignorados.add(alvo);

        return {
            ...registro,
            lookId: lookIdsAtualizados[0] || null,
            lookIds: [...new Set(lookIdsAtualizados)],
            looksIgnorados: [...ignorados],
            alteradoEm: new Date().toISOString(),
        };
    });

    if (!alterou) return;

    app.mapaUsosLooksAtual = null;
    salvarDados();
    atualizarHistoricoAposEdicao();
}

function lookContinuaValidoNoRegistro(lookId, pecasRegistro) {
    const look = obterLookPorId(lookId);
    if (!look?.pecas?.length) return false;

    const pecasSet = new Set(pecasRegistro);
    return look.pecas.every(id => pecasSet.has(id));
}

function atualizarHistoricoAposEdicao() {
    const inicio = document.getElementById('historico-data-inicio')?.value;
    const fim = document.getElementById('historico-data-fim')?.value || inicio;

    if (inicio && fim) {
        renderHistorico(obterRegistrosHistoricoEntre(inicio, fim), inicio, fim);
    } else {
        inicializarHistorico();
    }
}

function alternarPecaLookHistorico(checkbox) {
    const dia = checkbox.closest('.historico-dia')?.dataset?.dia;
    if (!dia) return;

    sincronizarPecasSelecionadasLookHistorico(dia);
    checkbox.closest('.historico-peca-card')?.classList.toggle('selecionada', checkbox.checked);
    atualizarBotaoCriarLookHistorico(dia);
}

function alternarCardPecaLookHistorico(evento, card) {
    if (evento.target.closest('button')) return;
    if (evento.target.closest('.historico-peca-check')) return;

    const checkbox = card.querySelector('.historico-peca-check input');
    if (!checkbox) return;

    checkbox.checked = !checkbox.checked;
    alternarPecaLookHistorico(checkbox);
}

function sincronizarPecasSelecionadasLookHistorico(dia) {
    const grupo = document.querySelector(`.historico-dia[data-dia="${dia}"]`);
    const checkboxes = grupo?.querySelectorAll('.historico-peca-check input:checked') || [];
    app.pecasSelecionadasLookHistorico[dia] = [...checkboxes].map(checkbox => checkbox.value);
}

function atualizarBotaoCriarLookHistorico(dia) {
    sincronizarPecasSelecionadasLookHistorico(dia);

    const grupo = document.querySelector(`.historico-dia[data-dia="${dia}"]`);
    const botao = grupo?.querySelector('[data-criar-look-dia]');
    if (!botao) return;

    const total = app.pecasSelecionadasLookHistorico[dia]?.length || 0;
    botao.disabled = total < 2;
    botao.textContent = total < 2 ? `Selecione ${2 - total} peça${total === 1 ? '' : 's'}` : `Criar look (${total})`;
    atualizarAvisoLookExistenteHistorico(dia);
}

function atualizarAvisoLookExistenteHistorico(dia) {
    const grupo = document.querySelector(`.historico-dia[data-dia="${dia}"]`);
    const container = grupo?.querySelector('[data-look-existente-dia]');
    if (!container) return;

    const pecas = app.pecasSelecionadasLookHistorico[dia] || [];
    const looks = obterLooksCompativeis(pecas, { incluirExcluidos: true });

    if (looks.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <strong>Estas peças já fazem parte de look cadastrado</strong>
        <div class="historico-look-existente-lista">
            ${looks.map(look => `
                <button type="button" onclick="mostrarDetalhesLook('${escapeJsString(look.id)}')">
                    <img src="${getCaminhoFotoLook(look.id)}" alt="${look.id}"
                         data-img-hide-on-error>
                    <span>${look.id}</span>
                    <small>criado em ${formatarDataLook(obterDataCriacaoLook(look))}</small>
                </button>
            `).join('')}
        </div>
    `;
}

function abrirCriacaoLookHistorico(dia) {
    const pecas = app.pecasSelecionadasLookHistorico[dia] || [];
    if (pecas.length < 2) {
        avisar('Selecione pelo menos 2 peças desse dia para criar um look.');
        return;
    }

    app.diaCriacaoLookHistorico = dia;
    app.fotoNovoLookHistorico = null;
    app.fotoMontadaLookHistorico = null;

    document.getElementById('look-historico-modo').value = 'novo';
    document.getElementById('look-historico-data-alteracao').value = dia;
    document.getElementById('look-historico-data').value = dia;
    document.getElementById('look-historico-data').disabled = false;
    document.getElementById('look-historico-situacao').value = 'em uso';
    document.getElementById('look-historico-htt').value = 'false';
    document.getElementById('look-historico-foto').value = '';
    document.getElementById('look-historico-busca-look').value = '';

    preencherIndicadoresLookHistorico();
    preencherLooksExistentesLookHistorico();
    preencherOcasioesLookHistorico();
    configurarModoLookHistorico();
    renderOrdemPecasLookHistorico();
    atualizarPreviewLookHistorico();

    abrirModalEmpilhado(document.getElementById('modal-criar-look-historico'));
}

function configurarModoLookHistorico() {
    const modo = document.getElementById('look-historico-modo');
    const lookExistente = document.getElementById('look-historico-look-existente');
    const buscaLook = document.getElementById('look-historico-busca-look');
    if (modo) modo.onchange = alternarModoLookHistorico;
    if (lookExistente) lookExistente.onchange = aplicarLookExistenteNoFormulario;
    if (buscaLook) buscaLook.oninput = () => preencherLooksExistentesLookHistorico();
    alternarModoLookHistorico();
}

function obterModoLookHistorico() {
    return document.getElementById('look-historico-modo')?.value || 'novo';
}

function alternarModoLookHistorico() {
    const substituindo = obterModoLookHistorico() === 'substituir';
    const labelLook = document.getElementById('look-historico-look-existente-label');
    const labelDataAlteracao = document.getElementById('look-historico-data-alteracao-label');
    const dataCriacao = document.getElementById('look-historico-data');
    const indicador = document.getElementById('look-historico-indicador');

    if (labelLook) labelLook.style.display = substituindo ? '' : 'none';
    if (labelDataAlteracao) labelDataAlteracao.style.display = substituindo ? '' : 'none';
    if (dataCriacao) dataCriacao.disabled = substituindo;
    if (indicador) indicador.disabled = substituindo;

    if (substituindo) aplicarLookExistenteNoFormulario();
    atualizarPreviewLookHistorico();
}

function preencherIndicadoresLookHistorico() {
    const select = document.getElementById('look-historico-indicador');
    if (!select) return;

    const indicadores = [...new Set(obterTodosLooks()
        .map(look => look.indicador || look.basicos?.Indicador)
        .filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));

    select.innerHTML = indicadores.map(valor => `<option value="${valor}">${valor}</option>`).join('');
    select.onchange = atualizarPreviewLookHistorico;
}

function preencherLooksExistentesLookHistorico() {
    const select = document.getElementById('look-historico-look-existente');
    if (!select) return;

    const valorAnterior = select.value;
    const busca = normalizarTexto(document.getElementById('look-historico-busca-look')?.value || '');
    const looks = obterTodosLooks()
        .filter(look => look?.id)
        .filter(look => {
            if (!busca) return true;
            const pecas = (look.pecas || []).join(' ');
            const situacao = look.situacao || look.basicos?.['situação'] || '';
            const indicador = obterIndicadorLook(look, look.id);
            return normalizarTexto(`${look.id} ${situacao} ${indicador} ${pecas}`).includes(busca);
        })
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));

    if (!looks.length) {
        select.innerHTML = '<option value="">Nenhum look encontrado</option>';
        aplicarLookExistenteNoFormulario();
        return;
    }

    select.innerHTML = looks.map(look => {
        const pecas = (look.pecas || []).join(', ');
        const situacao = look.situacao || look.basicos?.['situação'] || '';
        return `<option value="${look.id}">${look.id}${situacao ? ` - ${situacao}` : ''}${pecas ? ` (${pecas})` : ''}</option>`;
    }).join('');

    if (valorAnterior && looks.some(look => String(look.id) === String(valorAnterior))) {
        select.value = valorAnterior;
    }

    aplicarLookExistenteNoFormulario();
}

function preencherOcasioesLookHistorico() {
    const select = document.getElementById('look-historico-ocasiao');
    if (!select) return;

    const ocasioes = [...new Set(Object.entries(app.mapaOcasioes || {}).map(([codigo, info]) => ({
        codigo,
        descricao: info.descricao || codigo,
        tipo: info.tipo || '',
        local: info.local || '',
    })).map(item => JSON.stringify(item)))]
        .map(item => JSON.parse(item))
        .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR', { sensitivity: 'base' }));

    select.innerHTML = ocasioes
        .map(item => `<option value="${item.codigo}">${item.descricao}</option>`)
        .join('');
}

function aplicarLookExistenteNoFormulario() {
    if (obterModoLookHistorico() !== 'substituir') return;

    const lookId = document.getElementById('look-historico-look-existente')?.value;
    const look = obterLookPorId(lookId);
    if (!look) {
        atualizarPreviewLookHistorico();
        return;
    }

    const indicador = obterIndicadorLook(look, lookId);
    document.getElementById('look-historico-indicador').value = indicador;
    document.getElementById('look-historico-data').value = normalizarDataHistorico(obterDataCriacaoLook(look))?.slice(0, 10) || '';
    document.getElementById('look-historico-situacao').value = look.situacao || look.basicos?.['situação'] || 'em uso';
    document.getElementById('look-historico-htt').value = String(look.HTT || look.htt || look.basicos?.HTT || 'false');

    const codigos = new Set((look.ocasioes || []).map(item => item.codigo).filter(Boolean));
    [...document.getElementById('look-historico-ocasiao').options].forEach(option => {
        option.selected = codigos.has(option.value);
    });

    atualizarPreviewLookHistorico();
}

function atualizarPreviewLookHistorico() {
    const indicador = document.getElementById('look-historico-indicador')?.value;
    const modo = obterModoLookHistorico();
    const lookExistenteId = document.getElementById('look-historico-look-existente')?.value || '';
    const lookExistente = modo === 'substituir' ? obterLookPorId(lookExistenteId) : null;
    const proximoId = modo === 'substituir' ? lookExistenteId : (indicador ? gerarProximoIdLook(indicador) : '');
    const pecas = app.pecasSelecionadasLookHistorico[app.diaCriacaoLookHistorico] || [];
    const fotoPreview = document.getElementById('look-historico-foto-preview');

    document.getElementById('look-historico-id-preview').textContent = proximoId
        ? `${modo === 'substituir' ? 'Substituir' : 'ID'}: ${proximoId}`
        : 'ID: selecione o indicador';
    document.getElementById('look-historico-pecas-preview').textContent = `${pecas.length} peças selecionadas: ${pecas.join(', ')}`;

    if (fotoPreview) {
        if (app.fotoMontadaLookHistorico) {
            fotoPreview.style.display = '';
            fotoPreview.src = app.fotoMontadaLookHistorico;
        } else if (lookExistente) {
            fotoPreview.style.display = '';
            fotoPreview.onerror = () => {
                fotoPreview.style.display = 'none';
            };
            fotoPreview.src = getCaminhoFotoLook(lookExistenteId);
        } else {
            fotoPreview.style.display = 'none';
            fotoPreview.removeAttribute('src');
        }
    }
}

function renderOrdemPecasLookHistorico() {
    const container = document.getElementById('look-historico-ordem');
    const dia = app.diaCriacaoLookHistorico;
    const pecas = app.pecasSelecionadasLookHistorico[dia] || [];
    if (!container) return;

    container.innerHTML = pecas.map((id, indice) => {
        const peca = app.pecas[id] || {};
        const descricao = [peca.tipo, peca.subtipo].filter(Boolean).join(' · ');
        return `
            <div class="look-historico-ordem-item">
                <strong>${indice + 1}</strong>
                <img src="${getCaminhoFoto(id)}" alt="${peca.tipo || id}"
                     data-img-fallback="fixed">
                <span class="look-historico-ordem-info">
                    <strong class="look-historico-peca-id">ID: ${escapeHtml(id)}</strong>
                    <small>${escapeHtml(descricao || 'Sem tipo')}</small>
                </span>
                <button type="button" aria-label="Subir" onclick="moverPecaLookHistorico(${indice}, -1)" ${indice === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" aria-label="Descer" onclick="moverPecaLookHistorico(${indice}, 1)" ${indice === pecas.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
        `;
    }).join('');
}

function moverPecaLookHistorico(indice, direcao) {
    const dia = app.diaCriacaoLookHistorico;
    const pecas = app.pecasSelecionadasLookHistorico[dia] || [];
    const novoIndice = indice + direcao;
    if (novoIndice < 0 || novoIndice >= pecas.length) return;

    [pecas[indice], pecas[novoIndice]] = [pecas[novoIndice], pecas[indice]];
    app.pecasSelecionadasLookHistorico[dia] = pecas;
    renderOrdemPecasLookHistorico();
    atualizarPreviewLookHistorico();
}

function gerarProximoIdLook(indicador) {
    return gerarProximoIdLookDisponivel(indicador);
}

const LIMITE_HISTORICO_EDICOES_LOOK = 10;

function obterListaHistoricoEdicoesLook(look) {
    const lista = look?.historicoEdicoes ?? look?.historico_edicoes ?? look?.versoes;
    return Array.isArray(lista)
        ? lista.filter(item => item && typeof item === 'object')
        : [];
}

function normalizarPecasLookParaHistorico(pecas) {
    return [...new Set((pecas || [])
        .map(id => String(id || '').trim())
        .filter(Boolean))];
}

function mesmoConjuntoPecasLook(pecasA, pecasB) {
    const conjuntoA = new Set(pecasA || []);
    const conjuntoB = new Set(pecasB || []);
    return conjuntoA.size === conjuntoB.size
        && [...conjuntoA].every(id => conjuntoB.has(id));
}

function criarRegistroEdicaoLook(lookAnterior, lookId, pecasNovas, origem = '') {
    if (!lookAnterior) return null;

    const pecasAntes = normalizarPecasLookParaHistorico(lookAnterior.pecas);
    const pecasDepois = normalizarPecasLookParaHistorico(pecasNovas);
    if (mesmoConjuntoPecasLook(pecasAntes, pecasDepois)) return null;

    return {
        id: `edicao-${Date.now()}`,
        editadoEm: new Date().toISOString(),
        origem,
        pecasAntes,
        pecasDepois,
        fotoAntes: lookAnterior.foto || getCaminhoFotoLook(lookId),
    };
}

function registrarHistoricoEdicaoLook(lookAnterior, lookId, pecasNovas, origem = '') {
    const edicoesExistentes = obterListaHistoricoEdicoesLook(lookAnterior);
    const novaEdicao = criarRegistroEdicaoLook(lookAnterior, lookId, pecasNovas, origem);
    if (!novaEdicao) return edicoesExistentes;

    return [novaEdicao, ...edicoesExistentes].slice(0, LIMITE_HISTORICO_EDICOES_LOOK);
}

function criarPecasHistoricoEdicaoLookHtml(pecas) {
    const ids = normalizarPecasLookParaHistorico(pecas);

    return ids.length
        ? ids.map(id => {
            const peca = app.pecas?.[id] || {};
            const descricao = [peca.tipo, peca.subtipo].filter(Boolean).join(' · ');
            return `<span class="look-edicao-peca" title="${escapeHtml(descricao || id)}">${escapeHtml(id)}</span>`;
        }).join('')
        : '<span class="texto-ajuda">Nenhuma peça registrada.</span>';
}

function renderHistoricoEdicoesLook(look) {
    const secao = document.getElementById('secao-historico-edicoes-look');
    const container = document.getElementById('historico-edicoes-look');
    if (!secao || !container) return;

    const edicoes = obterListaHistoricoEdicoesLook(look);
    secao.style.display = edicoes.length ? '' : 'none';

    if (!edicoes.length) {
        container.innerHTML = '';
        return;
    }

    const pecasAtuais = normalizarPecasLookParaHistorico(look.pecas);
    const fotoAtual = getCaminhoFotoLook(look.id);
    const dataAtual = formatarDataHoraFicha(obterDataUltimaAlteracaoLook(look) || look.editadoEm);
    const cardVersaoAtual = `
        <article class="look-edicao-card look-edicao-card-atual">
            <div class="look-edicao-foto-wrap">
                <img src="${escapeHtml(fotoAtual)}" alt="Foto atual do look ${escapeHtml(look.id || '')}" class="look-edicao-foto" loading="lazy" data-img-hide-on-error>
                <small>Foto atual</small>
            </div>
            <div class="look-edicao-info">
                <strong>Versão atual</strong>
                <small>${dataAtual ? `Atualizado em ${escapeHtml(dataAtual)}` : 'Versão em uso'}</small>
                <small>${pecasAtuais.length} peça${pecasAtuais.length === 1 ? '' : 's'} na versão atual</small>
                <div class="look-edicao-pecas">${criarPecasHistoricoEdicaoLookHtml(pecasAtuais)}</div>
            </div>
        </article>
    `;

    const edicoesOrdenadas = [...edicoes].sort((a, b) => (
        timestampValor(b.editadoEm || b.editado_em) - timestampValor(a.editadoEm || a.editado_em)
    ));
    const dataCriacao = formatarDataHoraFicha(obterDataCriacaoLook(look));

    const cardsAnteriores = edicoesOrdenadas.map((edicao, indice) => {
        const pecasAntes = normalizarPecasLookParaHistorico(edicao.pecasAntes || edicao.pecas_antes);
        const fotoAntes = edicao.fotoAntes || edicao.foto_antes || '';
        const ehVersaoMaisAntiga = indice === edicoesOrdenadas.length - 1;
        const dataEdicao = ehVersaoMaisAntiga && dataCriacao
            ? dataCriacao
            : formatarDataHoraFicha(edicao.editadoEm || edicao.editado_em);
        const rotuloData = ehVersaoMaisAntiga && dataCriacao ? 'Criado em' : 'Editado em';

        return `
            <article class="look-edicao-card">
                <div class="look-edicao-foto-wrap">
                    ${fotoAntes
                        ? `<img src="${escapeHtml(fotoAntes)}" alt="Foto anterior do look ${escapeHtml(look.id || '')}" class="look-edicao-foto" loading="lazy" data-img-hide-on-error>`
                        : '<span class="look-edicao-sem-foto">Sem foto</span>'}
                    <small>Foto anterior</small>
                </div>
                <div class="look-edicao-info">
                    <strong>Versão anterior</strong>
                    <small>${rotuloData} ${escapeHtml(dataEdicao || 'data não registrada')}</small>
                    <small>${pecasAntes.length} peça${pecasAntes.length === 1 ? '' : 's'} antes da edição</small>
                    <div class="look-edicao-pecas">${criarPecasHistoricoEdicaoLookHtml(pecasAntes)}</div>
                </div>
            </article>
        `;
    }).join('');

    container.innerHTML = cardVersaoAtual + cardsAnteriores;
}

