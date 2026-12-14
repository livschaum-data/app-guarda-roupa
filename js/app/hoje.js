/* ==================== MODULO: HOJE ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

/* ==================== PÁGINA USAR HOJE ====================
   Registra quais peças foram usadas hoje */

function atualizarDataHoje() {
    const hoje = new Date();
    document.getElementById('data-hoje').textContent = 'Escolha a data do uso e selecione as peças utilizadas.';

    const campoData = document.getElementById('data-registro-uso');
    if (campoData && !campoData.value) {
        campoData.value = formatarDataParaInput(hoje);
    }
}

function formatarDataParaInput(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

function configurarEventosRegistro() {
    const eventos = [
        ['calendario-registro-mes-anterior', () => navegarMesCalendarioRegistro(-1)],
        ['calendario-registro-mes-proximo', () => navegarMesCalendarioRegistro(1)],
        ['data-registro-uso', evento => atualizarMesCalendarioRegistroPorData(evento.target.value), 'change'],
    ];

    eventos.forEach(([id, acao, evento = 'click']) => {
        const botao = document.getElementById(id);
        if (!botao || botao.dataset.eventoConfigurado === 'true') return;

        botao.addEventListener(evento, acao);
        botao.dataset.eventoConfigurado = 'true';
    });
}

function atualizarMesCalendarioRegistroPorData(dataISO) {
    if (!dataISO) return;
    app.mesCalendarioRegistro = dataISO.slice(0, 7);
    renderCalendarioRegistro();
}

function renderCalendarioRegistro() {
    const container = document.getElementById('calendario-registro');
    const label = document.getElementById('calendario-registro-mes-label');
    if (!container || !label) return;

    if (!app.mesCalendarioRegistro) {
        const campoData = document.getElementById('data-registro-uso')?.value;
        const referencia = campoData
            ? new Date(`${campoData}T12:00:00`)
            : (obterDataReferenciaHistorico() || new Date());
        app.mesCalendarioRegistro = formatarMesInput(referencia);
    }

    const [ano, mes] = app.mesCalendarioRegistro.split('-').map(Number);
    const primeiroDia = new Date(ano, mes - 1, 1);
    const diasNoMes = new Date(ano, mes, 0).getDate();
    const inicioSemana = primeiroDia.getDay();
    const registrosPorDia = agruparRegistrosPorDia(obterRegistrosHistoricoAtivos(app.historico));
    const nomesDias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    label.textContent = primeiroDia.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    container.innerHTML = nomesDias.map(dia => `<div class="calendario-dia-semana">${dia}</div>`).join('');

    for (let i = 0; i < inicioSemana; i++) {
        container.insertAdjacentHTML('beforeend', '<div class="calendario-dia vazio"></div>');
    }

    for (let dia = 1; dia <= diasNoMes; dia++) {
        const dataISO = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
        const registros = registrosPorDia[dataISO] || [];
        const temUsoReal = registros.some(registro => !registroEhAgendamento(registro));
        const temAgendamento = registros.some(registro => registroEhAgendamento(registro));
        const fotos = obterFotosResumoDiaRegistro(registros).slice(0, 3).map(item => `
            <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}"
                 data-img-hide-on-error>
        `).join('');

        container.insertAdjacentHTML('beforeend', `
            <button type="button"
                    class="calendario-dia ${registros.length ? 'tem-uso' : ''} ${temAgendamento && !temUsoReal ? 'tem-agendamento' : ''}"
                    data-data="${dataISO}"
                    ${registros.length ? '' : 'disabled'}>
                <span>${dia}</span>
                <div class="calendario-miniaturas">${fotos}</div>
                ${registros.length ? `<small>${resumirItensDiaRegistro(registros)}</small>` : ''}
            </button>
        `);
    }

    container.querySelectorAll('.calendario-dia.tem-uso').forEach(botao => {
        botao.addEventListener('click', () => abrirModalDiaRegistro(botao.dataset.data));
    });
}

function navegarMesCalendarioRegistro(delta) {
    const referencia = app.mesCalendarioRegistro
        ? new Date(`${app.mesCalendarioRegistro}-01T12:00:00`)
        : (obterDataReferenciaHistorico() || new Date());

    referencia.setMonth(referencia.getMonth() + delta);
    app.mesCalendarioRegistro = formatarMesInput(referencia);
    renderCalendarioRegistro();
}

function obterFotosResumoDiaRegistro(registros) {
    const itens = [];
    const vistos = new Set();

    obterLooksDiaRegistro(registros).forEach(item => {
        const chave = `look:${item.id}`;
        if (vistos.has(chave)) return;
        vistos.add(chave);
        itens.push({ tipo: 'look', id: item.id, src: getCaminhoFotoLook(item.id), alt: `Look ${item.id}` });
    });

    obterPecasDiaRegistro(registros).forEach(id => {
        const chave = `peca:${id}`;
        if (vistos.has(chave)) return;
        vistos.add(chave);
        itens.push({ tipo: 'peca', id, src: getCaminhoFoto(id), alt: `Peça ${id}` });
    });

    return itens;
}

function resumirItensDiaRegistro(registros) {
    const looks = obterLooksDiaRegistro(registros).length;
    const pecas = obterPecasDiaRegistro(registros).length;
    const temAgendamento = registros.some(registroEhAgendamento);
    const partes = [];

    if (looks) partes.push(`${looks} look${looks === 1 ? '' : 's'}`);
    if (pecas) partes.push(`${pecas} peça${pecas === 1 ? '' : 's'}`);
    return `${partes.join(' + ') || `${registros.length} registro${registros.length === 1 ? '' : 's'}`}${temAgendamento ? ' ag.' : ''}`;
}

function obterLooksDiaRegistro(registros) {
    const vistos = new Set();
    const looks = [];

    (registros || []).forEach(registro => {
        obterLooksRegistroComOrigem(registro).forEach(item => {
            const chave = normalizarTexto(item.id);
            if (!chave || vistos.has(chave) || !obterLookPorId(item.id)) return;
            vistos.add(chave);
            looks.push({
                id: item.id,
                origem: registroEhAgendamento(registro) ? 'agendado' : item.origem,
            });
        });
    });

    return looks.sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
}

function obterPecasDiaRegistro(registros) {
    const vistos = new Set();

    (registros || []).forEach(registro => {
        (registro.pecas || []).forEach(id => {
            const chave = normalizarTexto(id);
            if (chave && app.pecas[id]) vistos.add(id);
        });
    });

    return [...vistos].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));
}

function abrirModalDiaRegistro(dataISO) {
    const registros = obterRegistrosHistoricoEntre(dataISO, dataISO);
    if (!registros.length) return;

    const modal = document.getElementById('modal-dia-registro');
    const titulo = document.getElementById('titulo-dia-registro');
    const galeria = document.getElementById('galeria-dia-registro');
    if (!modal || !titulo || !galeria) return;

    titulo.textContent = formatarDataBR(dataISO);
    galeria.innerHTML = criarGaleriaDiaRegistro(registros);
    abrirModalEmpilhado(modal);
}

function fecharModalDiaRegistro() {
    fecharModalEspecifico(document.getElementById('modal-dia-registro'));
}

function criarGaleriaDiaRegistro(registros) {
    const looks = obterLooksDiaRegistro(registros);
    const pecas = obterPecasDiaRegistro(registros);
    const blocos = [];

    if (looks.length) {
        blocos.push(`
            <section class="galeria-dia-registro-bloco">
                <div class="galeria-dia-registro-grid galeria-dia-registro-looks">
                    ${looks.map(criarCardLookDiaRegistro).join('')}
                </div>
            </section>
        `);
    }

    if (pecas.length) {
        blocos.push(`
            <section class="galeria-dia-registro-bloco">
                <div class="galeria-dia-registro-grid">
                    ${pecas.map(criarCardPecaDiaRegistro).join('')}
                </div>
            </section>
        `);
    }

    return blocos.join('') || '<p class="texto-ajuda">Nenhum item neste dia.</p>';
}

function criarCardLookDiaRegistro(item) {
    const look = obterLookPorId(item.id);
    const origem = item.origem === 'agendado' ? 'agendado' : 'look';
    return `
        <button type="button" class="galeria-dia-registro-item" onclick="mostrarDetalhesLook('${escapeHtml(item.id)}')">
            <img src="${escapeHtml(getCaminhoFotoLook(item.id))}" alt="${escapeHtml(look?.nome || item.id)}" data-img-fallback="auto">
            <span>${escapeHtml(item.id)}</span>
            <small>${escapeHtml(origem)}</small>
        </button>
    `;
}

function criarCardPecaDiaRegistro(id) {
    const peca = app.pecas[id] || {};
    return `
        <button type="button" class="galeria-dia-registro-item" onclick="mostrarDetalhesPeca('${escapeHtml(id)}')">
            <img src="${escapeHtml(getCaminhoFoto(id))}" alt="${escapeHtml(peca.tipo || id)}" data-img-fallback="auto">
            <span>${escapeHtml(id)}</span>
        </button>
    `;
}

/* Renderizar galeria de peças com filtros aplicados na aba "Usar Hoje" */
function preencherFiltrosHoje() {
    const container = document.getElementById('filtros-hoje');
    if (!container) return;

    container.innerHTML = '';

    const botaoLimpar = document.createElement('button');
    botaoLimpar.type = 'button';
    botaoLimpar.textContent = 'Limpar Filtros';
    botaoLimpar.onclick = resetarFiltrosHoje;
    container.appendChild(botaoLimpar);

    CAMPOS_FILTROS_GERAIS_HOJE.forEach(campo => {
        const valores = obterValoresDimensaoPeca(campo);

        if (valores.length > 0) {
            criarFiltroMultiplo(container, campo, valores, app.filtrosHoje[campo], novosValores => {
                filtrarHoje(campo, novosValores);
                renderGaleriaUsarHoje();
            });
        }
    });

    renderGaleriaUsarHoje();
}

function filtrarHoje(campo, valor) {
    app.filtrosHoje[campo] = valor;
    salvarEstadoFiltros();
}

function resetarFiltrosHoje() {
    for (let campo in app.filtrosHoje) {
        app.filtrosHoje[campo] = [];
    }

    GRUPOS_REGISTRO_PECAS.forEach(grupo => {
        app.filtrosHojeGrupos[grupo.id] = { tipo: [], subtipo: [] };
    });

    preencherFiltrosHoje();
    salvarEstadoFiltros();
}

function gerarProximoIdPeca() {
    const numeros = Object.keys(app.pecas)
        .map(id => String(id).match(/^ID(\d+)$/i))
        .filter(Boolean)
        .map(match => Number(match[1]));
    const proximo = (numeros.length ? Math.max(...numeros) : 0) + 1;
    return `ID${String(proximo).padStart(4, '0')}`;
}

function abrirNovaPeca() {
    app.pecaEmDetalhes = null;
    mostrarFormularioPeca(null);
}

function abrirEdicaoPeca() {
    if (!app.pecaEmDetalhes) return;
    mostrarFormularioPeca(app.pecaEmDetalhes);
}

function cancelarEdicaoPeca() {
    if (app.pecaEmDetalhes) abrirDetalhsPeca(app.pecaEmDetalhes);
    else fecharModal();
}

function camposDetalhesGerenciadosPeca() {
    return new Set(['formalidade', 'tendencia', 'alocacao', 'situacao', 'conservacao', 'repor', 'reposicao']);
}

function obterDetalhesEditaveisPeca(detalhes) {
    const camposGerenciados = camposDetalhesGerenciadosPeca();
    return (detalhes || [])
        .filter(item => !camposGerenciados.has(normalizarTexto(item?.campo)))
        .filter(item => valorVisivel(item?.campo) || valorVisivel(item?.valor));
}

function criarLinhaDetalhePeca(item = {}) {
    const classeGrupo = obterClasseGrupoFichaPecaPorLabel(item.campo || '');
    return `
        <div class="detalhe-peca-linha ${classeGrupo}">
            <input type="text" data-detalhe-peca-campo value="${escapeHtml(item.campo || '')}" placeholder="Campo">
            <textarea data-detalhe-peca-valor rows="2" placeholder="Valor">${escapeHtml(item.valor || '')}</textarea>
            <button class="btn-remover-detalhe" type="button" onclick="removerDetalhePeca(this)" title="Remover informação" aria-label="Remover informação">x</button>
        </div>
    `;
}

function criarEditorDetalhesPeca(detalhes) {
    const itens = obterDetalhesEditaveisPeca(detalhes);
    const linhas = itens.length ? itens : [{ campo: '', valor: '' }];

    return `
        <div class="detalhes-peca-editor">
            <div id="edit-peca-detalhes-lista" class="detalhes-peca-lista">
                ${linhas.map(criarLinhaDetalhePeca).join('')}
            </div>
            <button class="btn-secundario btn-adicionar-detalhe" type="button" onclick="adicionarDetalhePeca()">Adicionar informação</button>
        </div>
    `;
}

function adicionarDetalhePeca() {
    const lista = document.getElementById('edit-peca-detalhes-lista');
    if (!lista) return;

    lista.insertAdjacentHTML('beforeend', criarLinhaDetalhePeca());
    lista.querySelector('.detalhe-peca-linha:last-child [data-detalhe-peca-campo]')?.focus();
}

function removerDetalhePeca(botao) {
    const lista = document.getElementById('edit-peca-detalhes-lista');
    const linha = botao?.closest('.detalhe-peca-linha');
    if (!lista || !linha) return;

    if (lista.querySelectorAll('.detalhe-peca-linha').length === 1) {
        linha.querySelector('[data-detalhe-peca-campo]').value = '';
        linha.querySelector('[data-detalhe-peca-valor]').value = '';
        return;
    }

    linha.remove();
}

function lerDetalhesPecaFormulario() {
    const detalhesEmCampos = [...document.querySelectorAll('[data-detalhe-peca-campo-fixo]')]
        .map(input => ({
            campo: input.dataset.detalhePecaCampoFixo || '',
            valor: input.value.trim(),
            tinhaValorOriginal: input.dataset.detalhePecaOriginal === '1',
        }))
        .filter(item => valorVisivel(item.valor) || item.tinhaValorOriginal)
        .map(({ campo, valor }) => ({ campo, valor }));

    const detalhesEmLista = [...document.querySelectorAll('#edit-peca-detalhes-lista .detalhe-peca-linha')]
        .map(linha => ({
            campo: linha.querySelector('[data-detalhe-peca-campo]')?.value.trim() || '',
            valor: linha.querySelector('[data-detalhe-peca-valor]')?.value.trim() || '',
        }))
        .filter(item => valorVisivel(item.campo) || valorVisivel(item.valor));

    return [...detalhesEmCampos, ...detalhesEmLista];
}

function formatarIdsRelacionados(itens, campo) {
    return (itens || []).map(item => item?.[campo] || '').filter(Boolean).join(', ');
}

function obterTipoCompatibilidadePeca(peca) {
    const tipo = normalizarTexto(peca?.tipo);
    const aliases = {
        blusa: 'blusa',
        blusas: 'blusa',
        calcado: 'calcado',
        calcados: 'calcado',
        casaco: 'casaco',
        casacos: 'casaco',
        inteiro: 'inteiro',
        inteiros: 'inteiro',
        meia: 'meia',
        meias: 'meia',
        propescoco: 'pro-pescoco',
        pescoco: 'pro-pescoco',
        segunda: 'segunda-pele',
        segundapele: 'segunda-pele',
        sutien: 'sutien',
        sutiens: 'sutien',
        sutia: 'sutien',
        sutias: 'sutien',
        top: 'top',
        tops: 'top',
    };
    return aliases[tipo] || tipo;
}

function pecaTemFuncaoTreino(peca) {
    return normalizarTexto(peca?.funcao) === 'treino';
}

function pecaEstaExcluida(peca) {
    return ['excluida', 'excluido'].includes(normalizarTexto(peca?.situacao));
}

function relacionamentoDiretoPermitido(origem, candidata) {
    const tipoOrigem = obterTipoCompatibilidadePeca(origem);
    const tipoCandidata = obterTipoCompatibilidadePeca(candidata);
    const funcaoTreino = pecaTemFuncaoTreino(origem);

    if (tipoOrigem === 'blusa') {
        return funcaoTreino
            ? tipoCandidata === 'top'
            : ['segunda-pele', 'pro-pescoco'].includes(tipoCandidata);
    }
    if (tipoOrigem === 'calcado') return tipoCandidata === 'meia';
    if (tipoOrigem === 'casaco') return ['top', 'segunda-pele', 'pro-pescoco'].includes(tipoCandidata);
    if (tipoOrigem === 'inteiro') return ['segunda-pele', 'pro-pescoco'].includes(tipoCandidata);
    if (tipoOrigem === 'meia') return tipoCandidata === 'calcado';
    if (tipoOrigem === 'pro-pescoco') return ['blusa', 'casaco', 'inteiro'].includes(tipoCandidata);
    if (tipoOrigem === 'segunda-pele') return ['blusa', 'casaco', 'inteiro'].includes(tipoCandidata);
    if (tipoOrigem === 'sutien') return funcaoTreino && tipoCandidata === 'top';
    if (tipoOrigem === 'top') {
        return (tipoCandidata === 'blusa' && pecaTemFuncaoTreino(candidata))
            || tipoCandidata === 'casaco'
            || (tipoCandidata === 'sutien' && pecaTemFuncaoTreino(candidata));
    }

    return false;
}

function pecasPodemSerRelacionadas(origem, candidata) {
    if (!origem || !candidata) return false;
    return relacionamentoDiretoPermitido(origem, candidata) || relacionamentoDiretoPermitido(candidata, origem);
}

function obterDescricaoResumoPeca(peca) {
    return [peca?.subtipo, peca?.cor].filter(valorVisivel).join(' · ') || peca?.tipo || '';
}

function obterNomePeca(peca) {
    return peca?.nome || peca?.descricao || [peca?.tipo, peca?.subtipo, peca?.cor].filter(valorVisivel).join(' · ') || peca?.id || '';
}

function criarItemAcessorio(id) {
    const peca = app.pecas[id];
    return { id, grupo: peca?.tipo || '', descricao: obterDescricaoResumoPeca(peca) || id };
}

function criarItemRestricao(id) {
    const combinacao = obterCombinacaoNaoPermitidaPorCodigo(id);
    return {
        ordem: combinacao?.ordem || '',
        codigo: id,
        descricao: combinacao?.tipo || id,
        grupo: combinacao?.grupo || '',
    };
}

function obterIdsAcessoriosPeca(peca) {
    return [...new Set(normalizarListaPeca(peca?.acessorios)
        .map(item => String(item?.id || item || '').trim().toUpperCase())
        .filter(Boolean))];
}

function obterIdsRestricoesPeca(peca) {
    return [...new Set(normalizarListaPeca(peca?.combinacoes_nao_permitidas)
        .map(item => String(item?.codigo || item?.id || item || '').trim().toUpperCase())
        .filter(Boolean))];
}

function obterOpcoesPecasRelacionadas(pecaBase, idAtual) {
    return Object.values(app.pecas || {})
        .filter(peca => peca?.id && normalizarTexto(peca.id) !== normalizarTexto(idAtual))
        .filter(peca => !pecaEstaExcluida(peca))
        .filter(peca => pecasPodemSerRelacionadas(pecaBase, peca))
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
}

function obterCombinacaoNaoPermitidaPorCodigo(codigo) {
    const alvo = normalizarTexto(codigo);
    return (app.dimensoes?.tipos_combinacao || []).find(item => normalizarTexto(item.codigo) === alvo);
}

function obterOpcoesCombinacoesNaoPermitidas() {
    return (app.dimensoes?.tipos_combinacao || [])
        .filter(item => item?.codigo)
        .sort((a, b) => {
            const ordemA = Number(a.ordem);
            const ordemB = Number(b.ordem);
            const temOrdemA = Number.isFinite(ordemA);
            const temOrdemB = Number.isFinite(ordemB);
            if (temOrdemA && temOrdemB && ordemA !== ordemB) return ordemA - ordemB;
            if (temOrdemA !== temOrdemB) return temOrdemA ? -1 : 1;
            return String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true });
        });
}

function criarSeletorPecasRelacionadas(peca, idAtual) {
    const selecionados = new Set(obterIdsAcessoriosPeca(peca));
    const opcoes = obterOpcoesPecasRelacionadas(peca, idAtual);

    if (!opcoes.length) {
        return '<p class="texto-ajuda">Nenhuma peça compatível disponível para este tipo/função.</p>';
    }

    return `
        <div class="pecas-relacionadas-lista">
            ${opcoes.map(opcao => {
                const selecionado = selecionados.has(String(opcao.id).toUpperCase());
                const descricao = obterDescricaoResumoPeca(opcao);
                return `
                    <label class="peca-relacionada-opcao ${selecionado ? 'selecionada' : ''}">
                        <input type="checkbox" name="edit-peca-acessorios" value="${escapeHtml(opcao.id)}" ${selecionado ? 'checked' : ''}>
                        ${criarImagem(getCaminhoFoto(opcao.id), opcao.id)}
                        <span>
                            <strong>${escapeHtml(opcao.id)}</strong>
                            <small>${escapeHtml(descricao)}</small>
                        </span>
                    </label>
                `;
            }).join('')}
        </div>
    `;
}

function criarSeletorPecasNaoCombinam(peca, idAtual) {
    const selecionados = new Set(obterIdsRestricoesPeca(peca));
    const opcoes = obterOpcoesCombinacoesNaoPermitidas();

    if (!opcoes.length) {
        return '<p class="texto-ajuda">Nenhuma combinação importada disponível.</p>';
    }

    return `
        <div class="pecas-relacionadas-lista combinacoes-tipos-lista">
            ${opcoes.map(opcao => {
                const codigo = String(opcao.codigo || '').toUpperCase();
                const selecionado = selecionados.has(codigo);
                const nome = [opcao.tipo, opcao.grupo].filter(valorVisivel).join(' · ') || codigo;
                return `
                    <label class="peca-relacionada-opcao combinacao-tipo-opcao ${selecionado ? 'selecionada' : ''}">
                        <input type="checkbox" name="edit-peca-restricoes" value="${escapeHtml(codigo)}" ${selecionado ? 'checked' : ''}>
                        ${criarImagem(`fotos/combinacoes/${codigo}.webp`, codigo)}
                        <span>
                            <small>${escapeHtml(codigo)}</small>
                            <strong>${escapeHtml(nome)}</strong>
                        </span>
                    </label>
                `;
            }).join('')}
        </div>
    `;
}

function atualizarOpcoesPecasRelacionadasFormulario() {
    const container = document.getElementById('edit-peca-acessorios-opcoes');
    if (!container) return;

    const formulario = document.getElementById('form-peca');
    const campos = {};
    formulario?.querySelectorAll('[data-campo-peca]').forEach(input => {
        campos[input.dataset.campoPeca] = input.value.trim();
    });

    const idAtual = String(document.getElementById('edit-peca-id')?.value || app.pecaEmDetalhes || '').trim().toUpperCase();
    const pecaAtual = {
        ...(app.pecas?.[app.pecaEmDetalhes] || {}),
        ...campos,
        id: idAtual,
        acessorios: lerIdsPecasRelacionadasFormulario().map(criarItemAcessorio),
    };

    container.innerHTML = criarSeletorPecasRelacionadas(pecaAtual, idAtual);
    configurarSelecaoPecasRelacionadas();
}

function configurarSelecaoPecasRelacionadas() {
    document.querySelectorAll('.peca-relacionada-opcao input[type="checkbox"]').forEach(input => {
        input.addEventListener('change', () => {
            input.closest('.peca-relacionada-opcao')?.classList.toggle('selecionada', input.checked);
        });
    });
}

function lerIdsPecasRelacionadasFormulario() {
    return [...document.querySelectorAll('input[name="edit-peca-acessorios"]:checked')]
        .map(input => String(input.value || '').trim().toUpperCase())
        .filter(Boolean);
}

function lerIdsPecasNaoCombinamFormulario() {
    return [...document.querySelectorAll('input[name="edit-peca-restricoes"]:checked')]
        .map(input => String(input.value || '').trim().toUpperCase())
        .filter(Boolean);
}

function sincronizarPecasRelacionadas(id, idsAnteriores, idsNovos) {
    const anteriores = new Set((idsAnteriores || []).map(item => String(item).toUpperCase()));
    const novos = new Set((idsNovos || []).map(item => String(item).toUpperCase()));
    const afetados = new Set([id]);

    anteriores.forEach(relacionadoId => {
        if (novos.has(relacionadoId) || !app.pecas[relacionadoId]) return;
        const pecaRelacionada = app.pecas[relacionadoId];
        const acessorios = normalizarListaPeca(pecaRelacionada.acessorios)
            .filter(item => String(item?.id || item || '').toUpperCase() !== id);
        app.pecas[relacionadoId] = {
            ...pecaRelacionada,
            acessorios,
            editadaLocalmente: true,
        };
        app.pecasPersonalizadas[relacionadoId] = compactarPecaPersonalizada(app.pecas[relacionadoId], app.pecasBase?.[relacionadoId] || {});
        afetados.add(relacionadoId);
    });

    novos.forEach(relacionadoId => {
        const pecaRelacionada = app.pecas[relacionadoId];
        if (!pecaRelacionada) return;
        const idsRelacionados = new Set(obterIdsAcessoriosPeca(pecaRelacionada));
        if (!idsRelacionados.has(id)) {
            idsRelacionados.add(id);
        }
        app.pecas[relacionadoId] = {
            ...pecaRelacionada,
            acessorios: [...idsRelacionados].map(criarItemAcessorio),
            editadaLocalmente: true,
        };
        app.pecasPersonalizadas[relacionadoId] = compactarPecaPersonalizada(app.pecas[relacionadoId], app.pecasBase?.[relacionadoId] || {});
        afetados.add(relacionadoId);
    });

    return [...afetados];
}

function obterOpcoesCampoPeca(campo, valorAtual = '') {
    const tipoAtual = document.querySelector('[data-campo-peca="tipo"]')?.value || app.pecas?.[app.pecaEmDetalhes]?.tipo || '';
    return obterValoresDimensaoPeca(campo, { valorAtual, tipo: campo === 'subtipo' ? tipoAtual : '' });
}

function criarCampoListaPeca(campo, label, valorAtual, obrigatorio = false) {
    const opcoes = obterOpcoesCampoPeca(campo, valorAtual);
    if (!opcoes.length) {
        return `<input type="text" data-campo-peca="${campo}" value="${escapeHtml(valorAtual || '')}" ${obrigatorio ? 'required' : ''}>`;
    }

    return `
        <select data-campo-peca="${campo}" ${obrigatorio ? 'required' : ''}>
            <option value="">Selecione...</option>
            ${opcoes.map(valor => `
                <option value="${escapeHtml(valor)}" ${String(valor) === String(valorAtual || '') ? 'selected' : ''}>${escapeHtml(valor)}</option>
            `).join('')}
        </select>
    `;
}

function criarCampoDetalhePeca(campo, valorAtual, tipo = '') {
    const tipoInput = tipo === 'data' ? 'date' : 'text';
    const modoEntrada = tipo === 'moeda' ? ' inputmode="decimal"' : '';
    const valor = tipo === 'data' ? formatarDataInputDetalhePeca(valorAtual) : valorAtual;

    return `<input type="${tipoInput}"${modoEntrada} data-detalhe-peca-campo-fixo="${escapeHtml(campo)}" data-detalhe-peca-original="${valorVisivel(valorAtual) ? '1' : ''}" value="${escapeHtml(valor || '')}">`;
}

function formatarDataInputDetalhePeca(valor) {
    const dataNormalizada = normalizarDataHistorico(valor);
    return dataNormalizada ? dataNormalizada.slice(0, 10) : '';
}

function obterValorDetalheEdicaoPeca(peca, definicao) {
    const aliases = [definicao.campo, definicao.label, definicao.prop, ...(definicao.aliases || [])].filter(Boolean);
    const valorAtual = (definicao.prop ? peca?.[definicao.prop] : '')
        || obterCampoPorNomes(peca, aliases)
        || obterCampoPorNomes(detalhesParaObjeto(peca?.detalhes), aliases)
        || '';
    if (valorVisivel(valorAtual)) return valorAtual;

    const base = app.pecasBase?.[peca?.id];
    if (!base) return '';

    return (definicao.prop ? base?.[definicao.prop] : '')
        || obterCampoPorNomes(base, aliases)
        || obterCampoPorNomes(detalhesParaObjeto(base?.detalhes), aliases)
        || '';
}

function obterDetalhesExtrasEdicaoPeca(peca, definicoes) {
    const camposUsados = new Set();
    GRUPOS_FICHA_PECA.forEach(grupo => {
        grupo.campos.forEach(campo => {
            camposUsados.add(normalizarTexto(campo.label));
            camposUsados.add(normalizarTexto(campo.prop));
            (campo.aliases || []).forEach(alias => camposUsados.add(normalizarTexto(alias)));
        });
    });
    definicoes.forEach(definicao => {
        camposUsados.add(normalizarTexto(definicao.campo));
        camposUsados.add(normalizarTexto(definicao.label));
    });

    return obterDetalhesEditaveisPeca(peca?.detalhes)
        .filter(item => !camposUsados.has(normalizarTexto(item?.campo)))
        .map(item => ({
            campo: item.campo,
            label: formatarLabelCampo(item.campo),
            tipoEdicao: 'detalhe',
            classe: obterClasseGrupoFichaPecaPorLabel(item.campo || ''),
            valor: item.valor || '',
        }));
}

function preencherSelectDimensao(select, valores, valorAtual = '', campo = '') {
    if (!select) return;
    select.innerHTML = '<option value="">Selecione...</option>' + ordenarOpcoesDimensaoPorCodigo([...valores, valorAtual], campo)
        .map(valor => `<option value="${escapeHtml(valor)}" ${normalizarTexto(valor) === normalizarTexto(valorAtual) ? 'selected' : ''}>${escapeHtml(valor)}</option>`)
        .join('');
}

function configurarDependenciasFormularioPeca() {
    const tipo = document.querySelector('[data-campo-peca="tipo"]');
    const subtipo = document.querySelector('[data-campo-peca="subtipo"]');
    const corDetalhe = document.querySelector('[data-campo-peca="cor_detalhe"]');
    const tom = document.querySelector('[data-campo-peca="tom"]');

    tipo?.addEventListener('change', () => {
        const valores = obterValoresDimensaoPeca('subtipo', { tipo: tipo.value });
        const atual = valores.some(valor => normalizarTexto(valor) === normalizarTexto(subtipo?.value)) ? subtipo.value : '';
        preencherSelectDimensao(subtipo, valores, atual, 'subtipo');
        atualizarOpcoesPecasRelacionadasFormulario();
    });

    document.querySelector('[data-campo-peca="funcao"]')?.addEventListener('change', atualizarOpcoesPecasRelacionadasFormulario);

    corDetalhe?.addEventListener('change', () => {
        const cor = (app.dimensoes?.cores_detalhe || []).find(item =>
            normalizarTexto(item.cor_detalhe) === normalizarTexto(corDetalhe.value)
        )?.cor;
        const valores = (app.dimensoes?.cores_tons || [])
            .filter(item => normalizarTexto(item.cor) === normalizarTexto(cor))
            .map(item => item.tom);
        const atual = valores.some(valor => normalizarTexto(valor) === normalizarTexto(tom?.value)) ? tom.value : '';
        preencherSelectDimensao(tom, valores, atual, 'tom');
    });
}

function mostrarFormularioPeca(id) {
    const peca = id ? app.pecas[id] : {
        id: gerarProximoIdPeca(), tipo: '', funcao: '', subtipo: '', padronagem: '',
        cor_detalhe: '', tom: '', nivel_aquecimento: '', utilizacao: '', local: '', situacao: 'ok',
        formalidade: '', tendencia: '', alocacao: '', conservacao: '', reposicao: '',
        detalhes: [], acessorios: [], combinacoes_nao_permitidas: [],
    };
    if (!peca) return;

    const nova = !id;
    const campos = obterDefinicoesCamposEdicaoPeca();
    const camposFormulario = [...campos, ...obterDetalhesExtrasEdicaoPeca(peca, campos)];
    const dataAtualizacao = obterDataAtualizacaoPeca(peca);

    document.getElementById('titulo-modal').textContent = nova ? 'Adicionar nova peça' : `Editar ${peca.id}`;
    atualizarFotoModalPeca(getCaminhoFoto(peca.id));
    document.querySelector('#modal-peca .ficha-peca').innerHTML = `
        <form id="form-peca" class="form-edicao-peca" onsubmit="event.preventDefault(); salvarPeca();">
            <label class="campo-edicao-peca ${obterClasseGrupoFichaPecaPorLabel('ID')}">
                <span>ID *</span>
                <input id="edit-peca-id" type="text" value="${escapeHtml(peca.id)}" ${nova ? '' : 'disabled'} required>
            </label>
            <label class="campo-edicao-peca ${obterClasseGrupoFichaPecaPorLabel('Data de atualização')}">
                <span>Data de atualização</span>
                <input type="text" value="${escapeHtml(dataAtualizacao ? formatarDataHoraFicha(dataAtualizacao) : '-')}" disabled>
            </label>
            ${camposFormulario.map(({ campo, label, obrigatorio, classe, tipoEdicao, tipo, valor, prop, aliases }) => `
                <label class="campo-edicao-peca ${classe}">
                    <span>${label}${obrigatorio ? ' *' : ''}</span>
                    ${tipoEdicao === 'detalhe'
                        ? criarCampoDetalhePeca(campo, valor ?? obterValorDetalheEdicaoPeca(peca, { campo, label, prop, aliases }), tipo)
                        : criarCampoListaPeca(campo, label, obterValorCampoPeca(peca, campo), Boolean(obrigatorio))}
                </label>
            `).join('')}
            <label class="campo-edicao-peca campo-edicao-peca-largo">
                <span>ID peças relacionadas</span>
                <div id="edit-peca-acessorios-opcoes">
                    ${criarSeletorPecasRelacionadas(peca, peca.id)}
                </div>
            </label>
            <label class="campo-edicao-peca campo-edicao-peca-largo">
                <span>Combinação com outros tipos</span>
                <div id="edit-peca-restricoes-opcoes">
                    ${criarSeletorPecasNaoCombinam(peca, peca.id)}
                </div>
            </label>
            <label class="campo-edicao-peca campo-edicao-peca-largo">
                <span>URL da foto</span>
                <input id="edit-peca-foto" type="text" value="${escapeHtml(peca.foto || '')}" placeholder="https://...">
            </label>
            <label class="campo-edicao-peca campo-edicao-peca-largo">
                <span>Enviar nova foto</span>
                <input id="edit-peca-foto-arquivo" type="file" accept="image/*">
            </label>
            <button type="submit" class="submit-oculto" aria-hidden="true" tabindex="-1"></button>
        </form>
    `;

    document.getElementById('editar-peca-modal').style.display = 'none';
    document.getElementById('looks-existentes-peca-modal').style.display = 'none';
    document.getElementById('looks-sugeridos-peca-modal').style.display = 'none';
    configurarDependenciasFormularioPeca();
    configurarSelecaoPecasRelacionadas();
    document.getElementById('cancelar-edicao-peca-modal').style.display = '';
    document.getElementById('salvar-peca-modal').style.display = '';
    document.getElementById('registrar-peca-modal').style.display = 'none';
    abrirModalEmpilhado(document.getElementById('modal-peca'));
}

function lerFotoPeca() {
    const arquivo = document.getElementById('edit-peca-foto-arquivo')?.files?.[0];
    if (!arquivo) return Promise.resolve('');
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result || ''));
        leitor.onerror = () => reject(new Error('Não foi possível ler a foto selecionada.'));
        leitor.readAsDataURL(arquivo);
    });
}

async function salvarPeca() {
    const formulario = document.getElementById('form-peca');
    if (!formulario?.reportValidity()) return;

    const editandoId = app.pecaEmDetalhes;
    const id = String(document.getElementById('edit-peca-id')?.value || '').trim().toUpperCase();
    if (!id) return;
    if (!editandoId && app.pecas[id]) {
        avisar(`Já existe uma peça com o ID ${id}.`);
        return;
    }

    try {
        const original = editandoId ? app.pecas[editandoId] : {};
        const campos = {};
        formulario.querySelectorAll('[data-campo-peca]').forEach(input => {
            campos[input.dataset.campoPeca] = input.value.trim();
        });
        campos.cor = (app.dimensoes?.cores_detalhe || []).find(item =>
            normalizarTexto(item.cor_detalhe) === normalizarTexto(campos.cor_detalhe)
        )?.cor || original.cor || '';
        const fotoArquivo = await lerFotoPeca();
        const fotoUrl = document.getElementById('edit-peca-foto')?.value.trim() || '';
        const idsAcessoriosAnteriores = obterIdsAcessoriosPeca(original);
        const idsAcessoriosNovos = lerIdsPecasRelacionadasFormulario();
        const acessorios = idsAcessoriosNovos.map(criarItemAcessorio);
        const idsRestricoesNovos = lerIdsPecasNaoCombinamFormulario();
        const combinacoes = idsRestricoesNovos.map(criarItemRestricao);
        const detalhes = preservarDetalhesImportadosPeca(
            original,
            lerDetalhesPecaFormulario()
        );

        const peca = {
            ...original,
            ...campos,
            id,
            foto: fotoArquivo || fotoUrl || original.foto || '',
            detalhes,
            acessorios,
            combinacoes_nao_permitidas: combinacoes,
            editadaLocalmente: true,
            editadaEm: new Date().toISOString(),
        };
        CAMPOS_IMPORTADOS_PECA.forEach(definicao => {
            const detalheEditado = obterDetalhePorAliases(detalhes, definicao.aliases);
            if (detalheEditado) {
                if (valorVisivel(detalheEditado.valor)) {
                    peca[definicao.prop] = detalheEditado.valor;
                } else {
                    delete peca[definicao.prop];
                }
                return;
            }

            const valorEditado = obterValorCampoImportadoPeca({ detalhes }, definicao);
            const valorPreservado = obterValorCampoImportadoPeca({ ...original, detalhes }, definicao);
            const valor = valorEditado || valorPreservado;
            if (valorVisivel(valor)) peca[definicao.prop] = valor;
        });

        app.pecas[id] = peca;
        if (editandoId && editandoId !== id) {
            delete app.pecasPersonalizadas[editandoId];
        }
        app.pecasPersonalizadas[id] = compactarPecaPersonalizada(peca, app.pecasBase?.[editandoId] || app.pecasBase?.[id] || {});
        const idsRelacionadosAfetados = sincronizarPecasRelacionadas(id, idsAcessoriosAnteriores, idsAcessoriosNovos);
        const totalLooksAtualizados = recalcularLooksAfetadosPorPeca([editandoId, ...idsRelacionadosAfetados], { idAntigo: editandoId, idNovo: id });
        app.pecaEmDetalhes = id;
        salvarDados({ incluirLooks: totalLooksAtualizados > 0 });
        reconstruirFiltrosHome();
        preencherFiltrosHoje();
        preencherSelectLooks();
        preencherFiltrosOcasiao();
        if (document.getElementById('looks')?.style.display !== 'none') {
            renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
        }
        if (document.getElementById('historico')?.style.display !== 'none') {
            inicializarHistorico();
        }
        abrirDetalhsPeca(id);
        if (totalLooksAtualizados > 0) {
            console.log(`🔄 ${totalLooksAtualizados} look(s) recalculado(s) após atualizar a peça ${id}.`);
        }
    } catch (erro) {
        console.error('Erro ao salvar peça:', erro);
        avisar(erro.message || 'Não foi possível salvar a peça.');
    }
}

function renderGaleriaUsarHojeAntiga() {
    const galeria = document.getElementById('galeria-usar-hoje');
    galeria.innerHTML = '';

    Object.entries(app.pecas).forEach(([id, peca]) => {
        // Verificar se atende ao filtro de tipo
        let passouNosFiltros = true;
        
        // Verificar se atende ao filtro de função
        for (let campo in app.filtrosHoje) {
            const filtro = app.filtrosHoje[campo];
            if (Array.isArray(filtro) && filtro.length > 0) {
                if (!filtro.includes(peca[campo])) {
                    passouNosFiltros = false;
                    break;
                }
            }
        }

        if (passouNosFiltros) {
            const card = document.createElement('div');
            card.className = 'card-peca';

            const caminho = getCaminhoFoto(id);

            // Clique adiciona à seleção
            card.innerHTML = `
                ${criarImagem(caminho, peca.tipo || id, 'foto-card-peca')}
                <div class="card-peca-corpo">
                    <div class="card-peca-titulo">
                        <strong>${escapeHtml(id)}</strong>
                    </div>
                </div>
            `;

            card.onclick = () => {
                if (!app.pecasSelecionadasHoje.includes(id)) app.pecasSelecionadasHoje.push(id);
                atualizarPecasSelecionadasHoje();
            };

            galeria.appendChild(card);
        }
    });

    console.log('🖼️ Galeria "Usar Hoje" renderizada!');
}



function obterFiltroGrupoRegistro(grupoId) {
    if (!app.filtrosHojeGrupos[grupoId]) {
        app.filtrosHojeGrupos[grupoId] = { tipo: [], subtipo: [] };
    }

    return app.filtrosHojeGrupos[grupoId];
}

function filtrarGrupoHoje(grupoId, campo, valores) {
    const filtros = obterFiltroGrupoRegistro(grupoId);
    filtros[campo] = valores;
    salvarEstadoFiltros();
    renderGaleriaUsarHoje();
}

function pecaPertenceAoGrupoRegistro(peca, grupo) {
    const tipoPeca = normalizarTexto(peca?.tipo);
    return grupo.tipos.some(tipo => normalizarTexto(tipo) === tipoPeca);
}

function obterValoresCampoPecas(pecas, campo, selecionados = []) {
    const valores = pecas
        .map(([, peca]) => peca[campo])
        .filter(v => v && v !== 'na');

    return [...new Set([...valores, ...selecionados])];
}

function criarCardPecaRegistro(id, peca) {
    const card = document.createElement('div');
    card.className = 'card-peca';
    if (app.pecasSelecionadasHoje.includes(id)) card.classList.add('selecionado');

    card.innerHTML = `
        ${criarImagem(getCaminhoFoto(id), peca.tipo || id, 'foto-card-peca')}
        <div class="card-peca-corpo">
            <div class="card-peca-titulo">
                <strong>${escapeHtml(id)}</strong>
                <span>${escapeHtml(corrigirTextoMojibake(peca.tipo || ''))}</span>
            </div>
        </div>
    `;

    card.onclick = () => {
        const grade = card.closest('.grupo-registro-grade');
        const posicaoRolagem = grade ? { top: grade.scrollTop, left: grade.scrollLeft } : null;
        if (!app.pecasSelecionadasHoje.includes(id)) {
            app.pecasSelecionadasHoje.push(id);
            card.classList.add('selecionado');
        }
        atualizarPecasSelecionadasHoje();
        if (grade && posicaoRolagem) {
            grade.scrollTop = posicaoRolagem.top;
            grade.scrollLeft = posicaoRolagem.left;
            requestAnimationFrame(() => {
                if (!grade.isConnected) return;
                grade.scrollTop = posicaoRolagem.top;
                grade.scrollLeft = posicaoRolagem.left;
            });
        }
    };

    return card;
}

function renderGaleriaUsarHoje() {
    const galeria = document.getElementById('galeria-usar-hoje');
    const chaveFiltroAberto = galeria
        .querySelector('.grupo-registro-filtros .filtro-multiplo.aberto')
        ?.dataset.filtroRegistro || '';
    galeria.innerHTML = '';

    GRUPOS_REGISTRO_PECAS.forEach(grupo => {
        const filtrosGrupo = obterFiltroGrupoRegistro(grupo.id);
        const todasPecasGrupo = Object.entries(app.pecas)
            .filter(([, peca]) => pecaPertenceAoGrupoRegistro(peca, grupo));
        const pecasBaseGrupo = todasPecasGrupo
            .filter(([, peca]) => pecaPassaNosFiltros(peca, app.filtrosHoje));
        const pecasFiltradas = pecasBaseGrupo
            .filter(([, peca]) => pecaPassaNosFiltros(peca, filtrosGrupo));

        if (todasPecasGrupo.length === 0) return;

        const secao = document.createElement('section');
        secao.className = 'grupo-registro';

        const topo = document.createElement('div');
        topo.className = 'grupo-registro-topo';
        topo.innerHTML = `
            <h4>${escapeHtml(grupo.titulo)}</h4>
            <span>${pecasFiltradas.length} de ${todasPecasGrupo.length}</span>
        `;
        secao.appendChild(topo);

        const filtros = document.createElement('div');
        filtros.className = 'grupo-registro-filtros';
        const valoresTipo = obterValoresCampoPecas(pecasBaseGrupo, 'tipo', filtrosGrupo.tipo);
        const valoresSubtipo = obterValoresCampoPecas(pecasBaseGrupo, 'subtipo', filtrosGrupo.subtipo);

        if (valoresTipo.length > 1) {
            const filtroTipo = criarFiltroMultiplo(filtros, 'tipo', valoresTipo, filtrosGrupo.tipo, valores => {
                filtrarGrupoHoje(grupo.id, 'tipo', valores);
            });
            filtroTipo.dataset.filtroRegistro = `${grupo.id}:tipo`;
            filtroTipo.classList.toggle('aberto', chaveFiltroAberto === filtroTipo.dataset.filtroRegistro);
        }

        if (valoresSubtipo.length > 0) {
            const filtroSubtipo = criarFiltroMultiplo(filtros, 'subtipo', valoresSubtipo, filtrosGrupo.subtipo, valores => {
                filtrarGrupoHoje(grupo.id, 'subtipo', valores);
            });
            filtroSubtipo.dataset.filtroRegistro = `${grupo.id}:subtipo`;
            filtroSubtipo.classList.toggle('aberto', chaveFiltroAberto === filtroSubtipo.dataset.filtroRegistro);
        }

        if (filtros.children.length > 0) secao.appendChild(filtros);

        const grade = document.createElement('div');
        grade.className = 'grupo-registro-grade';

        if (pecasFiltradas.length === 0) {
            grade.innerHTML = '<p class="grupo-registro-vazio">Nenhuma peça neste grupo com os filtros atuais.</p>';
        } else {
            pecasFiltradas.forEach(([id, peca]) => {
                grade.appendChild(criarCardPecaRegistro(id, peca));
            });
        }

        secao.appendChild(grade);
        galeria.appendChild(secao);
    });

    console.log('Galeria "Usar Hoje" renderizada por grupos!');
}

function atualizarPecasSelecionadasHoje() {
    const container = document.getElementById('pecas-selecionadas-hoje');

    if (app.pecasSelecionadasHoje.length === 0) {
        container.innerHTML = '<p class="lista-vazia">Nenhuma peça selecionada ainda</p>';
        app.looksSelecionadosHoje = [];
        atualizarLooksCompativeisHoje();
        return;
    }

    container.innerHTML = '';

    app.pecasSelecionadasHoje.forEach((id, index) => {
        const peca = app.pecas[id];
        if (!peca) return;

        const caminho = getCaminhoFoto(id);
        const tipo = corrigirTextoMojibake(peca.tipo || id);
        const cor = corrigirTextoMojibake(peca.cor_detalhe || peca.cor || peca.tom || '');
        const item = document.createElement('div');
        item.className = 'item-lista';
        item.innerHTML = `
            <img src="${caminho}" alt="${tipo}" data-id="${id}"
                 data-img-fallback="auto">
            <div class="item-lista-info">
                <strong>${escapeHtml(tipo)}</strong>${cor ? ` <span class="item-lista-cor">${escapeHtml(cor)}</span>` : ''}<br>
                <small>${id}</small>
            </div>
            <button onclick="removerPecaHoje(${index})">Remover</button>
        `;
        container.appendChild(item);
    });

    atualizarLooksCompativeisHoje();
}

function removerPecaHoje(index) {
    app.pecasSelecionadasHoje.splice(index, 1);
    atualizarPecasSelecionadasHoje();
}

function atualizarLooksCompativeisHoje() {
    const container = document.getElementById('looks-compativeis-hoje');
    if (!container) return;

    const looks = obterLooksCompativeis(app.pecasSelecionadasHoje);
    const idsCompativeis = new Set(looks.map(look => look.id));
    app.looksSelecionadosHoje = (app.looksSelecionadosHoje || []).filter(id => idsCompativeis.has(id));

    if (looks.length === 0) {
        container.innerHTML = '';
        return;
    }

    const tiposPecasInteiras = [...new Set(looks.flatMap(obterTiposPecasInteirasCompativeis))];
    const tituloSugestoes = tiposPecasInteiras.length > 0
        ? 'Looks sugeridos para a peça inteira selecionada'
        : 'Looks compatíveis com as peças selecionadas';

    const looksSelecionados = (app.looksSelecionadosHoje || [])
        .map(id => obterLookPorId(id))
        .filter(Boolean);
    const resumoSelecionado = looksSelecionados.length > 0 ? `
        <div class="look-selecionado-registro">
            <div>
                <strong>Looks que serão registrados</strong>
                <span>${looksSelecionados.map(look => `${look.id} (${formatarDataLook(obterDataCriacaoLook(look))})`).join(' · ')}</span>
            </div>
            <button type="button" onclick="limparLooksSelecionadosHoje()">Remover looks</button>
        </div>
    ` : '';

    container.innerHTML = `
        ${resumoSelecionado}
        <strong>${tituloSugestoes}</strong>
        <div class="looks-compativeis-lista">
            ${looks.map(look => `
                <button type="button" class="${(app.looksSelecionadosHoje || []).includes(look.id) ? 'ativo' : ''}" onclick="alternarLookCompativelHoje('${escapeJsString(look.id)}')">
                    <img src="${getCaminhoFotoLook(look.id)}" alt="${look.id}"
                         data-img-hide-on-error>
                    <span>${look.id}</span>
                    <small>${criarResumoCompatibilidadeLookHoje(look)} · ${formatarDataLook(obterDataCriacaoLook(look))}</small>
                </button>
            `).join('')}
        </div>
    `;
}

function criarResumoCompatibilidadeLookHoje(look) {
    const tiposPecasInteiras = obterTiposPecasInteirasCompativeis(look);
    if (tiposPecasInteiras.length > 0 && look.pecasCompativeis.length < 2) {
        return `${tiposPecasInteiras.join(' / ')} selecionado`;
    }

    return `${look.pecasCompativeis.length} peças`;
}

function alternarLookCompativelHoje(lookId) {
    const look = obterLookPorId(lookId);
    if (!look) return;

    const selecionados = new Set(app.looksSelecionadosHoje || []);
    if (selecionados.has(lookId)) {
        selecionados.delete(lookId);
    } else {
        selecionados.add(lookId);
        app.pecasSelecionadasHoje = [...new Set([...(look.pecas || []), ...app.pecasSelecionadasHoje])];
    }

    app.looksSelecionadosHoje = [...selecionados];
    atualizarPecasSelecionadasHoje();
}

function limparLooksSelecionadosHoje() {
    app.looksSelecionadosHoje = [];
    atualizarLooksCompativeisHoje();
}

/* Selecionar peça do modal e adicionar ao uso hoje */
function selecionarPecaHoje() {
    if (app.pecaEmDetalhes) {
        if (!app.pecasSelecionadasHoje.includes(app.pecaEmDetalhes)) {
            app.pecasSelecionadasHoje.push(app.pecaEmDetalhes);
        }
        atualizarPecasSelecionadasHoje();
        fecharModal();
        mostrarPagina('usar-hoje');
    }
}

/* SALVAR USO DO DIA */
function salvarUsoHoje() {
    salvarRegistroHoje('uso');
}

function agendarUsoHoje() {
    salvarRegistroHoje(TIPO_REGISTRO_AGENDAMENTO);
}

function salvarRegistroHoje(tipo = 'uso') {
    if (app.pecasSelecionadasHoje.length === 0) {
        avisar('Selecione pelo menos uma peça!');
        return;
    }

    const dataRegistro = document.getElementById('data-registro-uso').value;
    if (!dataRegistro) {
        avisar('Selecione a data do registro!');
        return;
    }

    if (tipo === TIPO_REGISTRO_AGENDAMENTO && dataRegistro < obterHojeISO()) {
        avisar('Agendamentos precisam ser para hoje ou para uma data futura.');
        return;
    }

    // Verificar se usar um look favorito

    // Criar registro no histórico
    const registro = {
        data: new Date(`${dataRegistro}T12:00:00`).toISOString(),
        pecas: [...app.pecasSelecionadasHoje],
        lookId: app.looksSelecionadosHoje[0] || null,
        lookIds: [...app.looksSelecionadosHoje],
        tipo: tipo === TIPO_REGISTRO_AGENDAMENTO ? TIPO_REGISTRO_AGENDAMENTO : 'uso',
        alteradoEm: new Date().toISOString(),
    };

    app.historico.push(registro);
    try {
        salvarDados();
    } catch (erro) {
        app.historico.pop();
        console.error('Nao foi possivel salvar o registro de uso.', erro);
        avisar(erro?.message || 'Nao foi possivel salvar o registro de uso.');
        return;
    }

    // Feedback visual
    avisar(tipo === TIPO_REGISTRO_AGENDAMENTO ? 'Agendamento salvo com sucesso!' : 'Uso registrado com sucesso!', 'sucesso');

    // Limpar somente depois que o registro foi persistido com sucesso.
    app.pecasSelecionadasHoje = [];
    app.looksSelecionadosHoje = [];
    atualizarPecasSelecionadasHoje();
    renderGaleriaUsarHoje();
    renderCalendarioRegistro();
}

/* Mostrar/esconder select de look quando checkbox é marcado */
