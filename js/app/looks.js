/* ==================== MODULO: LOOKS ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

/* ==================== PÁGINA LOOKS ====================
   Gerencia looks (combinações de peças) e ocasiões */

function preencherSelectLooks() {
    const select = document.getElementById('select-look-definido');
    if (!select) return;

    select.innerHTML = '<option value="">Selecione o look...</option>';

    // Adicionar looks do XML (BD looks)
    Object.entries(app.looks).forEach(([id, look]) => {
        const option = document.createElement('option');
        option.value = id;
        // Mostrar peças do look
        const pecasNomes = look.pecas
            .map(pid => app.pecas[pid]?.tipo || pid)
            .join(' + ');
        option.textContent = `${id}: ${pecasNomes}`;
        select.appendChild(option);
    });

    // Adicionar looks favoritos criados pelo usuário
    Object.entries(app.looksFavoritos).forEach(([id, look]) => {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = `⭐ ${look.nome} (${look.pecas.length} peças)`;
        select.appendChild(option);
    });
}

function preencherFiltrosOcasiao() {
    const container = document.getElementById('filtros-ocasiao');
    if (!container) return;

    container.innerHTML = '';

    CAMPOS_FILTROS_LOOKS.forEach(campo => {
        if (campo === 'lookId') {
            criarFiltroIdLook(container);
            return;
        }
        if (campo === 'pecas') {
            criarFiltroPecasLooks(container);
            return;
        }
        const valores = obterValoresFiltroLooks(campo);
        if (valores.length > 0) {
            const selecionados = normalizarSelecoesFiltroLooks(campo, app.filtrosLooks[campo], valores);
            app.filtrosLooks[campo] = selecionados;
            criarFiltroMultiplo(container, campo, valores, selecionados, novosValores => {
                filtrarLooks(campo, novosValores);
            }, { classeGrupo: obterClasseGrupoFiltroLook(campo) });
        }
    });

    const btnLimpar = document.createElement('button');
    btnLimpar.className = 'btn-secundario';
    btnLimpar.type = 'button';
    btnLimpar.textContent = 'Limpar filtros';
    btnLimpar.onclick = limparFiltrosLooks;
    container.appendChild(btnLimpar);
}

function criarFiltroIdLook(container) {
    const wrapper = document.createElement('label');
    wrapper.className = `filtro-pecas-looks ${obterClasseGrupoFiltroLook('indicador')}`;
    wrapper.innerHTML = `
        <span>ID do look</span>
        <input type="search" id="filtro-look-id" placeholder="AL0001, BL0123" autocomplete="off" value="${escapeHtml((app.filtrosLooks.lookId || []).join(', '))}">
        <small>Use um ou mais IDs</small>
    `;

    const input = wrapper.querySelector('input');
    input.addEventListener('input', evento => {
        app.filtrosLooks.lookId = normalizarFiltroIdsLooks(evento.target.value);
        salvarEstadoFiltros();
        window.clearTimeout(app.timeoutFiltroPecasLooks);
        app.timeoutFiltroPecasLooks = window.setTimeout(() => {
            renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
        }, 180);
    });
    input.addEventListener('change', () => {
        input.value = (app.filtrosLooks.lookId || []).join(', ');
    });

    container.appendChild(wrapper);
}

function criarFiltroPecasLooks(container) {
    const wrapper = document.createElement('label');
    wrapper.className = `filtro-pecas-looks ${obterClasseGrupoFiltroLook('pecas')}`;
    wrapper.innerHTML = `
        <span>IDs das peças</span>
        <input type="search" id="filtro-look-pecas" placeholder="ID0430, ID0446, ID0101" autocomplete="off" value="${escapeHtml((app.filtrosLooks.pecas || []).join(', '))}">
        <small>Use 1, 2 ou 3 IDs</small>
    `;

    const input = wrapper.querySelector('input');
    input.addEventListener('input', evento => {
        const ids = normalizarFiltroPecasLooks(evento.target.value);
        app.filtrosLooks.pecas = ids;
        salvarEstadoFiltros();
        window.clearTimeout(app.timeoutFiltroPecasLooks);
        app.timeoutFiltroPecasLooks = window.setTimeout(() => {
            renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
        }, 180);
    });
    input.addEventListener('change', () => {
        input.value = (app.filtrosLooks.pecas || []).join(', ');
    });

    container.appendChild(wrapper);
}

function normalizarFiltroPecasLooks(valor) {
    return [...new Set(String(valor || '')
        .toUpperCase()
        .split(/[\s,;]+/)
        .map(item => item.trim())
        .filter(Boolean))]
        .slice(0, 3);
}

function normalizarFiltroIdsLooks(valor) {
    return [...new Set(String(valor || '')
        .toUpperCase()
        .split(/[\s,;]+/)
        .map(item => item.trim())
        .filter(Boolean))];
}

function lookTemOcasiao(look, filtro) {
    const alvo = normalizarTexto(filtro);
    if (!alvo) return true;

    return obterValoresOcasiaoLook(look)
        .some(ocasiao => normalizarTexto(ocasiao).includes(alvo));
}

function obterTodosLooks() {
    return Object.values({
        ...app.looks,
        ...app.looksFavoritos,
    });
}

function garantirLooksFavoritosSemColisao() {
    if (!app.looksFavoritos || typeof app.looksFavoritos !== 'object') {
        app.looksFavoritos = {};
        return false;
    }

    const favoritosAtualizados = {};
    const idsReservados = new Set(Object.keys(app.looks || {}));
    let alterou = false;

    Object.entries(app.looksFavoritos).forEach(([idOriginal, look]) => {
        if (!look || typeof look !== 'object') return;

        const idBaseEditado = look.id_original && idsReservados.has(look.id_original) && (look.editadoLocalmente || look.substituiLookBase)
            ? look.id_original
            : '';
        let idFinal = idBaseEditado || look.id || idOriginal;
        let substituiLookBase = Boolean(look.substituiLookBase || idBaseEditado || (idsReservados.has(idFinal) && look.editadoLocalmente));

        if (substituiLookBase && !look.substituiLookBase) {
            alterou = true;
        }

        if (idBaseEditado && idOriginal !== idBaseEditado) {
            substituirLookIdHistorico(idOriginal, idBaseEditado);
            alterou = true;
        }

        if (idsReservados.has(idFinal) && !substituiLookBase) {
            idFinal = gerarProximoIdLookDisponivel(obterIndicadorLook(look, idFinal), idsReservados);
            substituirLookIdHistorico(idOriginal, idFinal);
            alterou = true;
        }

        idsReservados.add(idFinal);
        favoritosAtualizados[idFinal] = {
            ...look,
            id: idFinal,
            nome: look.nome === idOriginal || look.nome === look.id ? idFinal : (look.nome || idFinal),
            id_original: substituiLookBase ? undefined : (look.id_original || (idFinal !== idOriginal ? idOriginal : undefined)),
            substituiLookBase: substituiLookBase || undefined,
            basicos: {
                ...(look.basicos || {}),
                ID: idFinal,
            },
        };
    });

    app.looksFavoritos = favoritosAtualizados;
    return alterou;
}

function obterIndicadorLook(look, fallbackId = '') {
    const indicador = look?.indicador || look?.basicos?.Indicador;
    if (indicador) return String(indicador).toUpperCase();

    const match = String(fallbackId).toUpperCase().match(/^([A-Z]{1,4})\d+$/);
    return match ? match[1] : 'LOOK';
}

function gerarProximoIdLookDisponivel(indicador, idsReservados = new Set()) {
    const prefixo = String(indicador || 'LOOK').toUpperCase();
    const regex = new RegExp(`^${prefixo}(\\d+)$`, 'i');
    const todosIds = new Set([
        ...Object.keys(app.looks || {}),
        ...Object.keys(app.looksFavoritos || {}),
        ...idsReservados,
    ]);
    let maior = 0;

    todosIds.forEach(id => {
        const match = String(id || '').match(regex);
        if (match) maior = Math.max(maior, Number(match[1]));
    });

    let candidato;
    do {
        maior++;
        candidato = `${prefixo}${String(maior).padStart(4, '0')}`;
    } while (todosIds.has(candidato));

    return candidato;
}

function substituirLookIdHistorico(idAntigo, idNovo) {
    app.historico.forEach(registro => {
        if (registro.lookId === idAntigo) registro.lookId = idNovo;
        if (Array.isArray(registro.lookIds)) {
            registro.lookIds = [...new Set(registro.lookIds.map(id => id === idAntigo ? idNovo : id))];
        }
    });
}

function obterValoresFiltroLooks(campo) {
    if (campo === 'clima') return obterOpcoesClimaFiltroLooks();
    if (campo === 'usos') {
        return [...new Set(obterTodosLooks().map(look => String(contarUsosLook(look.id).total)))]
            .sort((a, b) => Number(a) - Number(b));
    }

    const valoresDimensao = {
        situacao: (app.dimensoes?.situacoes_look || []).map(item => item.valor),
        utilizacao: (app.dimensoes?.utilizacoes_look || []).map(item => item.valor),
        categoria: (app.dimensoes?.categorias_look || []).map(item => item.categoria),
        indicador: (app.dimensoes?.categorias_look || []).map(item => item.indicador),
        local: (app.dimensoes?.locais || []).map(item => item.valor),
        ocasiao: Object.values(app.mapaOcasioes || {}).map(item => item.descricao),
    };
    const valores = new Map();
    const adicionarValor = valor => {
        if (valor === null || valor === undefined || String(valor).trim() === '') return;
        const texto = String(valor).trim();
        const chave = normalizarTexto(texto);
        if (!valores.has(chave)) valores.set(chave, texto);
    };

    (valoresDimensao[campo] || []).forEach(adicionarValor);
    obterTodosLooks().forEach(look => {
        obterValoresCampoLook(look, campo).forEach(adicionarValor);
    });

    return ordenarOpcoesLookPorCodigo(campo, [...valores.values()]);
}

function obterCodigoOrdenacaoLook(campo, valor) {
    const definicoes = {
        situacao: ['situacoes_look', 'valor'],
        utilizacao: ['utilizacoes_look', 'valor'],
        categoria: ['categorias_look', 'categoria'],
        indicador: ['categorias_look', 'indicador'],
        local: ['locais', 'valor'],
        cor: ['cores_detalhe', 'cor_detalhe'],
    };
    let itens = [];
    let propriedades = [];

    if (campo === 'clima') {
        itens = Object.values(app.climas || {});
        propriedades = ['codigo', 'descricao'];
    } else if (campo === 'ocasiao') {
        itens = Object.entries(app.mapaOcasioes || {}).map(([codigo, info]) => ({ codigo, ...info }));
        propriedades = ['codigo', 'descricao'];
    } else {
        const [nomeDimensao, propriedade] = definicoes[campo] || [];
        itens = nomeDimensao ? app.dimensoes?.[nomeDimensao] || [] : [];
        propriedades = [propriedade];
    }

    const item = itens.find(opcao => propriedades.some(propriedade =>
        normalizarTexto(opcao?.[propriedade]) === normalizarTexto(valor)
        || (campo === 'clima' && normalizarCodigoClima(opcao?.codigo) === normalizarCodigoClima(valor))
    ));
    return item?.codigo || '';
}

function ordenarOpcoesLookPorCodigo(campo, valores) {
    return [...new Set((valores || []).map(valor => String(valor ?? '').trim()).filter(valor => valor && normalizarTexto(valor) !== 'na'))]
        .sort((a, b) => {
            const codigoA = obterCodigoOrdenacaoLook(campo, a);
            const codigoB = obterCodigoOrdenacaoLook(campo, b);
            if (codigoA && codigoB) return String(codigoA).localeCompare(String(codigoB), 'pt-BR', { numeric: true, sensitivity: 'base' });
            if (codigoA !== codigoB) return codigoA ? -1 : 1;
            return a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
        });
}

function obterOpcoesClimaFiltroLooks() {
    const climasPorCodigo = new Map();

    Object.values(app.climas || {}).forEach(clima => {
        const codigo = normalizarCodigoClima(clima?.codigo);
        if (!codigo) return;
        climasPorCodigo.set(normalizarTexto(codigo), formatarClimaFiltro({
            codigo,
            descricao: clima?.descricao || codigo,
        }));
    });

    obterTodosLooks().forEach(look => {
        const codigo = obterCodigoClimaLook(look);
        const chave = normalizarTexto(codigo);
        if (!codigo || climasPorCodigo.has(chave)) return;
        climasPorCodigo.set(chave, formatarClimaFiltroLook(look));
    });

    return [...climasPorCodigo.values()]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' }));
}

function normalizarSelecoesFiltroLooks(campo, selecionados, opcoes) {
    if (campo !== 'clima') return Array.isArray(selecionados) ? selecionados : [];

    const opcoesPorCodigo = new Map((opcoes || []).map(opcao => [
        normalizarValorFiltroLook(campo, opcao),
        opcao,
    ]));
    return [...new Set((selecionados || [])
        .map(valor => opcoesPorCodigo.get(normalizarValorFiltroLook(campo, valor)))
        .filter(Boolean))];
}

function obterValoresCampoLook(look, campo) {
    const basicos = look.basicos || {};

    switch (campo) {
        case 'situacao':
            return [look.situacao || basicos['situação'] || basicos.situacao];
        case 'utilizacao':
            return [obterUtilizacaoLook(look)];
        case 'cor':
            return [obterCorLook(look)];
        case 'indicador':
            return [look.indicador || basicos.Indicador];
        case 'categoria':
            return [look.categoria || obterCategoriaIndicadorLook(look.indicador || basicos.Indicador)];
        case 'clima':
            return [formatarClimaFiltroLook(look)];
        case 'local':
            return [look.local_calc || look.local];
        case 'htt':
            return [basicos.HTT || look.HTT || look.htt];
        case 'ocasiao':
            return obterValoresOcasiaoLook(look);
        case 'usos':
            return [String(contarUsosLook(look.id).total)];
        default:
            return [look[campo] || basicos[campo]];
    }
}

function obterCategoriaIndicadorLook(indicador) {
    return (app.dimensoes?.categorias_look || []).find(item =>
        normalizarTexto(item.indicador) === normalizarTexto(indicador)
    )?.categoria || '';
}

function obterValoresOcasiaoLook(look) {
    const valores = [];
    (look.ocasioes || []).forEach(ocasiao => {
        if (ocasiao.descricao && !ocasiaoEhNaoEspecificada(ocasiao.descricao)) {
            valores.push(ocasiao.descricao);
        }
    });

    if (valores.length === 0 && look.ocasiao) {
        valores.push(...String(look.ocasiao)
            .split(',')
            .map(item => item.trim())
            .filter(item => item && !ocasiaoEhNaoEspecificada(item)));
    }

    return [...new Set(valores)];
}

function obterCodigoClimaLook(look) {
    const info = look?.clima_info || {};
    return normalizarCodigoClima(look?.clima_calc || look?.clima || info.codigo);
}

function normalizarCodigoClima(valor) {
    const texto = String(valor || '').trim();
    if (!texto) return '';

    return texto.split(/\s*-\s*/, 1)[0].trim();
}

function formatarClimaFiltro(clima) {
    if (!clima) return '';
    const codigo = String(clima.codigo || '').trim();
    const descricao = String(clima.descricao || codigo).trim();
    if (!codigo && !descricao) return '';
    return codigo && descricao && normalizarTexto(codigo) !== normalizarTexto(descricao)
        ? `${codigo} - ${descricao}`
        : (codigo || descricao);
}

function formatarClimaFiltroLook(look) {
    const codigo = obterCodigoClimaLook(look);
    const info = app.climas?.[codigo] || look?.clima_info || {};
    return formatarClimaFiltro({
        codigo,
        descricao: info.descricao || codigo,
    });
}

function filtrarLooks(campo, valores) {
    app.filtrosLooks[campo] = valores;
    salvarEstadoFiltros();
    renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
}

function normalizarValorFiltroLook(campo, valor) {
    if (campo === 'clima') {
        const codigo = normalizarCodigoClima(valor);
        return normalizarTexto(codigo || valor);
    }
    return normalizarTexto(valor);
}

function formatarOpcaoUsosFiltro(valor) {
    const total = Number(valor);
    return `${total} ${total === 1 ? 'uso' : 'usos'}`;
}

function limparFiltrosLooks() {
    for (let campo in app.filtrosLooks) {
        app.filtrosLooks[campo] = [];
    }

    document.querySelectorAll('#filtros-ocasiao input[type="checkbox"]').forEach(checkbox => {
        checkbox.checked = false;
        checkbox.closest('.filtro-chip')?.classList.remove('selecionado');
    });

    document.querySelectorAll('#filtros-ocasiao .filtro-multiplo').forEach(filtro => {
        filtro.classList.remove('tem-selecao', 'aberto');
        filtro.querySelector('.filtro-multiplo-contador').textContent = '';
    });

    const filtroPecas = document.getElementById('filtro-look-pecas');
    if (filtroPecas) filtroPecas.value = '';
    const filtroLookId = document.getElementById('filtro-look-id');
    if (filtroLookId) filtroLookId.value = '';

    salvarEstadoFiltros();
    renderLooks(obterTodosLooks());
}

function lookPassaNosFiltros(look) {
    for (let campo in app.filtrosLooks) {
        const selecionados = app.filtrosLooks[campo];
        if (!Array.isArray(selecionados) || selecionados.length === 0) continue;

        if (campo === 'lookId') {
            const idLook = normalizarTexto(look.id);
            const passouId = selecionados.some(idFiltro => idLook.includes(normalizarTexto(idFiltro)));
            if (!passouId) return false;
            continue;
        }

        if (campo === 'pecas') {
            const pecasLook = (look.pecas || []).map(id => normalizarTexto(id));
            const passouPecas = selecionados.every(idFiltro => {
                const alvo = normalizarTexto(idFiltro);
                return pecasLook.some(idLook => idLook.includes(alvo));
            });
            if (!passouPecas) return false;
            continue;
        }

        const valoresLook = obterValoresCampoLook(look, campo)
            .map(valor => normalizarValorFiltroLook(campo, valor))
            .filter(Boolean);
        const passou = selecionados.some(valorFiltro => valoresLook.includes(normalizarValorFiltroLook(campo, valorFiltro)));
        if (!passou) return false;
    }

    return true;
}

function incrementarUsoLook(mapa, lookId) {
    const chave = normalizarTexto(lookId);
    if (!chave) return;
    mapa.set(chave, (mapa.get(chave) || 0) + 1);
}

function criarResumoUsoLook(id, dia = '') {
    return {
        id,
        registrados: 0,
        inferidos: 0,
        total: 0,
        primeiro: dia,
        ultimo: dia,
    };
}

function incrementarUsoLookDetalhado(mapa, lookId, origem, dia) {
    const id = String(lookId || '').trim();
    const chave = normalizarTexto(id);
    if (!chave) return;

    const atual = mapa.get(chave) || criarResumoUsoLook(id, dia);
    if (origem === 'registrado') {
        atual.registrados += 1;
    } else {
        atual.inferidos += 1;
    }
    atual.total = atual.registrados + atual.inferidos;
    if (dia && (!atual.primeiro || dia < atual.primeiro)) atual.primeiro = dia;
    if (dia && (!atual.ultimo || dia > atual.ultimo)) atual.ultimo = dia;
    mapa.set(chave, atual);
}

function construirIndiceLooksPorPecas() {
    const looks = obterTodosLooks().filter(look => look?.id && Array.isArray(look.pecas) && look.pecas.length > 0);
    const looksPorPeca = new Map();
    const totalPecasPorLook = new Map();
    const idOriginalPorLook = new Map();

    looks.forEach(look => {
        const lookId = normalizarTexto(look.id);
        const pecas = [...new Set((look.pecas || []).map(id => normalizarTexto(id)).filter(Boolean))];
        if (!lookId || pecas.length === 0) return;

        totalPecasPorLook.set(lookId, pecas.length);
        idOriginalPorLook.set(lookId, look.id);
        pecas.forEach(pecaId => {
            if (!looksPorPeca.has(pecaId)) looksPorPeca.set(pecaId, []);
            looksPorPeca.get(pecaId).push(lookId);
        });
    });

    return { looksPorPeca, totalPecasPorLook, idOriginalPorLook };
}

function obterIndiceLooksPorPecasAtual() {
    if (!app.indiceLooksPorPecasAtual) {
        app.indiceLooksPorPecasAtual = construirIndiceLooksPorPecas();
    }
    return app.indiceLooksPorPecasAtual;
}

function inferirLookIdsPelasPecas(pecas) {
    const pecasRegistro = [...new Set((pecas || []).map(id => normalizarTexto(id)).filter(Boolean))];
    if (pecasRegistro.length === 0) return [];

    const { looksPorPeca, totalPecasPorLook, idOriginalPorLook } = obterIndiceLooksPorPecasAtual();
    const pecasSet = new Set(pecasRegistro);
    const candidatos = new Map();

    pecasSet.forEach(pecaId => {
        (looksPorPeca.get(pecaId) || []).forEach(lookId => {
            candidatos.set(lookId, (candidatos.get(lookId) || 0) + 1);
        });
    });

    return [...candidatos.entries()]
        .filter(([lookId, totalEncontrado]) => totalEncontrado >= (totalPecasPorLook.get(lookId) || Infinity))
        .map(([lookId]) => idOriginalPorLook.get(lookId) || lookId)
        .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));
}

function obterLookIdsRegistroOuInferidos(registro) {
    const explicitos = obterLookIdsRegistro(registro);
    const ignorados = obterIdsLooksIgnoradosRegistro(registro);
    const inferidos = inferirLookIdsPelasPecas(registro?.pecas || [])
        .filter(id => !ignorados.has(normalizarTexto(id)));
    return [...new Set([...explicitos, ...inferidos])];
}

function obterLooksRegistroComOrigem(registro) {
    const origemExplicita = registroEhAgendamento(registro) ? 'agendado' : 'registrado';
    const origemInferida = registroEhAgendamento(registro) ? 'agendado' : 'inferido';
    const explicitos = new Map();
    obterLookIdsRegistro(registro).forEach(id => {
        const chave = normalizarTexto(id);
        if (chave && !explicitos.has(chave)) explicitos.set(chave, id);
    });
    const inferidos = new Map();
    const ignorados = obterIdsLooksIgnoradosRegistro(registro);
    inferirLookIdsPelasPecas(registro?.pecas || []).forEach(id => {
        const chave = normalizarTexto(id);
        if (chave && !ignorados.has(chave) && !explicitos.has(chave) && !inferidos.has(chave)) inferidos.set(chave, id);
    });
    const itens = [
        ...[...explicitos.values()].map(id => ({ id, origem: origemExplicita })),
        ...[...inferidos.values()].map(id => ({ id, origem: origemInferida })),
    ];

    return itens;
}

function obterUsosLooksAgrupadosPorDia(registros) {
    const grupos = agruparRegistrosPorDia(registros || []);

    return Object.entries(grupos).map(([dia, registrosDia]) => {
        const registrados = new Map();
        const inferidos = new Map();

        registrosDia.forEach(registro => {
            obterLookIdsRegistro(registro).forEach(id => {
                const chave = normalizarTexto(id);
                if (chave && !registrados.has(chave)) registrados.set(chave, id);
            });
        });

        registrosDia.forEach(registro => {
            const ignorados = obterIdsLooksIgnoradosRegistro(registro);
            inferirLookIdsPelasPecas(registro?.pecas || []).forEach(id => {
                const chave = normalizarTexto(id);
                if (!chave || ignorados.has(chave) || registrados.has(chave) || inferidos.has(chave)) return;
                inferidos.set(chave, id);
            });
        });

        return {
            dia,
            registrados: [...registrados.values()],
            inferidos: [...inferidos.values()],
        };
    });
}

function calcularMapaUsosLooks() {
    const mapa = new Map();

    obterUsosLooksAgrupadosPorDia(obterRegistrosUso(app.historico)).forEach(({ dia, registrados, inferidos }) => {
        registrados.forEach(id => incrementarUsoLookDetalhado(mapa, id, 'registrado', dia));
        inferidos.forEach(id => incrementarUsoLookDetalhado(mapa, id, 'inferido', dia));
    });

    return mapa;
}

function obterMapaUsosLooksAtual() {
    if (!app.mapaUsosLooksAtual) {
        app.mapaUsosLooksAtual = calcularMapaUsosLooks();
    }
    return app.mapaUsosLooksAtual;
}

function contarUsosLook(lookId) {
    return obterMapaUsosLooksAtual().get(normalizarTexto(lookId)) || criarResumoUsoLook(lookId);
}

function formatarTotalUsosLook(usos) {
    if (typeof usos === 'number') return `${usos} ${usos === 1 ? 'uso' : 'usos'}`;
    const registrados = Number(usos?.registrados || 0);
    const inferidos = Number(usos?.inferidos || 0);
    return `${registrados}(${inferidos}) usos`;
}

function formatarUsosLookCompacto(registrados, inferidos) {
    return `${Number(registrados || 0)}(${Number(inferidos || 0)})`;
}

function obterTamanhoLoteLooks() {
    return window.matchMedia('(max-width: 768px)').matches ? 24 : 60;
}

function renderLooks(looks) {
    const container = document.getElementById('lista-looks');
    container.innerHTML = '';
    app.indiceLooksPorPecasAtual = construirIndiceLooksPorPecas();
    app.mapaUsosLooksAtual = calcularMapaUsosLooks();
    app.looksEmExibicao = looks;
    app.limiteLooksExibidos = 0;
    atualizarResumoFiltrosLooks(looks);

    if (looks.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--cor-texto-cinza);">Nenhum look encontrado</p>';
        return;
    }

    adicionarLoteLooks();
}

function atualizarResumoFiltrosLooks(looks = app.looksEmExibicao || []) {
    const filtros = app.filtrosLooks || {};
    const ativos = Object.values(filtros)
        .filter(valor => (Array.isArray(valor) ? valor.length > 0 : Boolean(valor)))
        .length;

    const contador = document.getElementById('looks-filtros-contador');
    if (contador) contador.textContent = ativos ? String(ativos) : '';

    const resumo = document.getElementById('looks-resumo');
    if (!resumo) return;

    const total = looks.length;
    const emUso = looks.filter(look => {
        const situacao = typeof obterSituacaoLook === 'function'
            ? obterSituacaoLook(look)
            : look?.situacao || look?.basicos?.['situação'] || '';
        return normalizarTexto(situacao) === normalizarTexto('em uso');
    }).length;

    resumo.textContent = `${total} look${total === 1 ? '' : 's'} encontrado${total === 1 ? '' : 's'} · ${emUso} em uso`;
}

function alternarFiltrosLooks() {
    const secao = document.querySelector('#looks .secao-filtros-looks');
    const botao = document.getElementById('looks-filtros-toggle');
    if (!secao) return;

    const aberto = secao.classList.toggle('filtros-abertos');
    if (botao) botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
}

function adicionarLoteLooks() {
    const container = document.getElementById('lista-looks');
    if (!container) return;
    container.querySelector('.looks-paginacao')?.remove();

    const inicio = app.limiteLooksExibidos;
    const fim = Math.min(inicio + obterTamanhoLoteLooks(), app.looksEmExibicao.length);
    const fragmento = document.createDocumentFragment();
    app.looksEmExibicao.slice(inicio, fim).forEach(look => {
        fragmento.appendChild(criarCardLook(look));
    });
    container.appendChild(fragmento);
    app.limiteLooksExibidos = fim;

    const paginacao = document.createElement('div');
    paginacao.className = 'looks-paginacao';
    paginacao.innerHTML = `<span>Mostrando ${fim} de ${app.looksEmExibicao.length} looks</span>`;
    if (fim < app.looksEmExibicao.length) {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'btn-principal';
        botao.textContent = `Carregar mais ${Math.min(obterTamanhoLoteLooks(), app.looksEmExibicao.length - fim)}`;
        botao.addEventListener('click', adicionarLoteLooks);
        paginacao.appendChild(botao);
    }
    container.appendChild(paginacao);
}

function criarCardLook(look) {
    const card = document.createElement('div');
    card.className = 'look-card';

    const pecasTexto = (look.pecas || [])
        .map(id => escapeHtml(id))
        .join(' · ');
    const tags = normalizarOcasioesLook(look).map(ocasiao => `<span>${escapeHtml(ocasiao.descricao)}</span>`).join('');
    const lookId = look.id || look.nome || '';
    const utilizacao = obterUtilizacaoLook(look);
    const totalUsos = contarUsosLook(look.id);

    card.innerHTML = `
        <div class="look-card-foto-wrap">
            <img src="${getCaminhoFotoLook(look.id)}" alt="${escapeHtml(lookId)}" class="look-card-foto" loading="lazy" decoding="async"
                 data-img-fallback="fixed">
            <span class="look-card-id-badge">${escapeHtml(lookId)}</span>
        </div>
        <div class="look-card-usos">${formatarTotalUsosLook(totalUsos)}</div>
        <div class="look-card-info">
            <h3>${escapeHtml(lookId)}${valorVisivel(utilizacao) ? ` <em>${escapeHtml(utilizacao)}</em>` : ''}</h3>
            <p>${pecasTexto}</p>
            <div class="tags-look">${tags}</div>
            <div class="look-card-acoes">
                <button class="btn-secundario" type="button" onclick="mostrarDetalhesLook('${escapeJsString(look.id)}')">Ficha</button>
                <button class="btn-secundario" type="button" onclick="abrirEdicaoLook('${escapeJsString(look.id)}')">Editar</button>
                <button class="btn-principal" type="button" onclick="usarLookHoje('${escapeJsString(look.id)}')">Usar</button>
            </div>
        </div>
    `;

    return card;
}

function abrirEdicaoLook(lookId) {
    mostrarDetalhesLook(lookId, true);
}

function mostrarDetalhesLook(lookId, editando = false) {
    const look = obterLookPorId(lookId);
    if (!look) return;

    const modal = document.getElementById('modal-look-detalhes');
    modal.dataset.lookId = lookId;
    modal.dataset.editando = editando ? 'true' : 'false';

    document.getElementById('titulo-look-modal').textContent = look.nome || look.id;
    document.getElementById('foto-look-modal').src = getCaminhoFotoLook(look.id);
    document.getElementById('usar-look-modal').onclick = () => usarLookHoje(look.id);
    document.getElementById('datas-uso-look-modal').onclick = () => abrirDatasUsoLook(look.id);
    document.getElementById('editar-look-modal').onclick = () => mostrarDetalhesLook(lookId, true);
    document.getElementById('cancelar-edicao-look-modal').onclick = () => mostrarDetalhesLook(lookId, false);
    document.getElementById('salvar-look-modal').onclick = salvarEdicaoLook;
    document.getElementById('editar-look-modal').style.display = editando ? 'none' : '';
    document.getElementById('cancelar-edicao-look-modal').style.display = editando ? '' : 'none';
    document.getElementById('salvar-look-modal').style.display = editando ? '' : 'none';
    document.getElementById('usar-look-modal').style.display = editando ? 'none' : '';
    document.getElementById('datas-uso-look-modal').style.display = editando ? 'none' : '';
    document.getElementById('secao-sugestoes-look-modal').style.display = editando ? 'none' : '';

    const tags = document.getElementById('tags-look-modal');
    const ocasioesNormalizadas = normalizarOcasioesLook(look);
    tags.innerHTML = ocasioesNormalizadas.length
        ? ocasioesNormalizadas.map(ocasiao => `<span title="${escapeHtml(ocasiao.codigo)}">${escapeHtml(ocasiao.descricao)}</span>`).join('')
        : '<span>Sem ocasião definida</span>';

    const ficha = document.getElementById('ficha-look-modal');
    if (editando) {
        ficha.innerHTML = criarFormularioEdicaoLook(look);
    } else {
        renderFichaLookLeitura(look, ficha);
    }

    document.getElementById('pecas-look-modal').innerHTML = (look.pecas || [])
        .filter(id => app.pecas[id])
        .map(id => criarCardPecaHistorico(id, { semSeletor: true, compacto: true }))
        .join('') || '<p class="texto-ajuda">Nenhuma peça cadastrada.</p>';

    renderHistoricoEdicoesLook(look);

    document.getElementById('sugestoes-look-modal').innerHTML = ordenarSugestoesLookPorGrupo(look.pecas_sugeridas || [])
        .filter(item => app.pecas[item.id])
        .map(item => criarCardPecaLookSugerida(item))
        .join('') || '<p class="texto-ajuda">Nenhuma sugestão cadastrada.</p>';

    abrirModalEmpilhado(modal);
}

function renderFichaLookLeitura(look, ficha) {
    ficha.innerHTML = `
        <div class="campos-modal-peca campos-modal-look">
            ${criarCamposLookHtml(look)}
        </div>
    `;
}

function criarCamposLookHtml(look) {
    const calculados = obterCalculadosAtuaisLook(look) || {};
    const lookAtual = {
        ...look,
        ...calculados,
        local: calculados.local_calc || look.local,
        utilizacao: calculados.utilizacao_calc || look.utilizacao,
    };
    const campos = [
        ['ID', lookAtual.id, 'ficha-grupo-azul'],
        ['Data de atualização', formatarDataHoraFicha(obterDataAtualizacaoLook(lookAtual)), 'ficha-grupo-azul'],
        ['Peça 1', obterPecaLookPorIndice(lookAtual, 0), 'ficha-grupo-laranja'],
        ['Peça 2', obterPecaLookPorIndice(lookAtual, 1), 'ficha-grupo-laranja'],
        ['Peça 3', obterPecaLookPorIndice(lookAtual, 2), 'ficha-grupo-laranja'],
        ['Categoria', obterCategoriaLook(lookAtual), 'ficha-grupo-vermelho'],
        ['Indicador', obterIndicadorLook(lookAtual, lookAtual.id), 'ficha-grupo-vermelho'],
        ['Local', lookAtual.local_calc || lookAtual.local || obterCampoLookPorNomes(lookAtual, ['Local', 'local']), 'ficha-grupo-roxo'],
        ['Cor', obterCorLook(lookAtual), 'ficha-grupo-verde-claro'],
        ['Situação', obterSituacaoLook(lookAtual), 'ficha-grupo-verde'],
        ['Utilização', obterUtilizacaoLook(lookAtual), 'ficha-grupo-amarelo'],
        ['Clima', formatarClimaLook(lookAtual), 'ficha-grupo-amarelo'],
        ['Data criação', formatarDataLookFicha(obterDataCriacaoLook(lookAtual)), 'ficha-grupo-azul-claro'],
        ['Data última alteração', formatarDataLookFicha(obterDataUltimaAlteracaoLook(lookAtual)), 'ficha-grupo-azul-claro'],
        ['HTT', obterHttLook(lookAtual), 'ficha-grupo-rosa'],
        ['Data criação HTT', formatarDataLookFicha(obterCampoLookPorNomes(lookAtual, ['Data criação HTT', 'Data criacao HTT', 'Data HTT'])), 'ficha-grupo-rosa'],
        ['Data revisão HTT', formatarDataLookFicha(obterCampoLookPorNomes(lookAtual, ['Data revisão HTT', 'Data revisao HTT', 'Revisão HTT', 'Revisao HTT'])), 'ficha-grupo-rosa'],
        ['Local peças', formatarListaCampoLook(lookAtual.locais_pecas), 'ficha-grupo-laranja'],
        ['Utilização peças', formatarListaCampoLook(lookAtual.utilizacoes_pecas), 'ficha-grupo-laranja'],
        ['Nível aquecimento peças', formatarListaCampoLook(lookAtual.aquecimentos), 'ficha-grupo-laranja'],
    ];

    const usosLook = contarUsosLook(lookAtual.id);
    const totalUsosLook = Number(usosLook.total || 0);
    campos.splice(2, 0,
        ['Último uso', usosLook.ultimo ? formatarDataBR(usosLook.ultimo) : '-', 'ficha-grupo-azul'],
        ['Total de usos', `${totalUsosLook} ${totalUsosLook === 1 ? 'uso' : 'usos'}`, 'ficha-grupo-azul']
    );

    return campos
        .map(([label, valor, classe]) => criarCampoFichaHtml(label, valorVisivel(valor) ? valor : '-', classe))
        .join('');
}

function obterCampoLookPorNomes(look, nomes) {
    return obterCampoPorNomes(look, nomes)
        || obterCampoPorNomes(look?.basicos, nomes)
        || '';
}

function obterPecaLookPorIndice(look, indice) {
    return look?.pecas?.[indice]
        || obterCampoLookPorNomes(look, [`ID${indice + 1}`, `Peça ${indice + 1}`, `Peca ${indice + 1}`])
        || '';
}

function obterCorLook(look) {
    const peca1 = obterPecaLookPorIndice(look, 0);
    return app.pecas?.[String(peca1 || '').trim().toUpperCase()]?.cor_detalhe || '';
}

function obterDataUltimaAlteracaoLook(look) {
    return obterCampoLookPorNomes(look, ['Data última alteração', 'Data ultima alteracao', 'Data ult alt', 'Última alteração', 'Ultima alteracao'])
        || look?.dataUltimaAlteracao
        || look?.data_ultima_alteracao
        || '';
}

function obterHttLook(look) {
    const valor = look?.HTT ?? look?.htt ?? look?.basicos?.HTT ?? '';
    return valor === true ? 'true' : String(valor || '');
}

function formatarListaCampoLook(valores) {
    if (!Array.isArray(valores)) return valores || '';
    return valores.map(valor => valorVisivel(valor) ? valor : '-').join(' · ');
}

function formatarDataLookFicha(valor) {
    if (!valor && valor !== 0) return '';
    const data = normalizarDataHistorico(valor);
    if (data) return formatarDataBR(data.slice(0, 10));
    return String(valor);
}

function criarOptionsSituacaoLook(valorAtual) {
    const valores = [...new Set([
        ...(app.dimensoes?.situacoes_look || []).map(item => item.valor),
        ...obterTodosLooks().map(look => look.situacao || look.basicos?.['situação'] || look.basicos?.['situação']).filter(valorVisivel),
        valorAtual,
    ].filter(valorVisivel))];
    const atualNormalizado = normalizarTexto(valorAtual);

    return ordenarOpcoesLookPorCodigo('situacao', valores)
        .map(valor => `<option value="${escapeHtml(valor)}" ${normalizarTexto(valor) === atualNormalizado ? 'selected' : ''}>${escapeHtml(valor)}</option>`)
        .join('');
}

function criarOptionsIndicadorLook(valorAtual) {
    const atualNormalizado = normalizarTexto(valorAtual);
    const itens = [...(app.dimensoes?.categorias_look || [])];
    if (valorAtual && !itens.some(item => normalizarTexto(item.indicador) === atualNormalizado)) {
        itens.push({ indicador: valorAtual, categoria: 'Fora da aba Categorias' });
    }
    itens.sort((a, b) => String(a.codigo || '').localeCompare(String(b.codigo || ''), 'pt-BR', { numeric: true, sensitivity: 'base' }));
    return itens.map(item => {
        const selecionado = normalizarTexto(item.indicador) === atualNormalizado ? 'selected' : '';
        return `<option value="${escapeHtml(item.indicador)}" ${selecionado}>${escapeHtml(item.indicador)} - ${escapeHtml(item.categoria)}</option>`;
    }).join('');
}

function criarOptionsHttLook(valorAtual) {
    const atualNormalizado = normalizarTexto(valorAtual || 'false');
    return ['false', 'true']
        .map(valor => `<option value="${valor}" ${normalizarTexto(valor) === atualNormalizado ? 'selected' : ''}>${valor}</option>`)
        .join('');
}

function criarOptionsOcasioesLook(ocasioesSelecionadas) {
    const selecionadas = new Set((ocasioesSelecionadas || []).flatMap(item => [
        normalizarTexto(item.codigo),
        normalizarTexto(item.descricao),
    ]).filter(Boolean));

    return Object.entries(app.mapaOcasioes || {})
        .map(([codigo, info]) => ({
            codigo,
            descricao: info.descricao || codigo,
            tipo: info.tipo || '',
        }))
        .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true }))
        .map(item => {
            const selecionada = selecionadas.has(normalizarTexto(item.codigo)) || selecionadas.has(normalizarTexto(item.descricao));
            const label = `${item.codigo} - ${item.descricao}${item.tipo ? ` (${item.tipo})` : ''}`;
            return `<option value="${escapeHtml(item.codigo)}" ${selecionada ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        })
        .join('');
}

function obterOcasioesSelecionadasEdicaoLook() {
    const select = document.getElementById('edit-look-ocasioes');
    if (!select) return [];
    return [...select.selectedOptions].map(option => option.value);
}

function criarOptionsSugestoesLook(sugestoesSelecionadas) {
    const sugestoesMap = new Map((sugestoesSelecionadas || [])
        .filter(item => item?.id)
        .map(item => [String(item.id).toUpperCase(), item.grupo || '']));
    const tiposPermitidos = new Set(['calcado', 'cinto', 'bolsa']);

    return Object.values(app.pecas || {})
        .filter(peca => peca?.id)
        .filter(peca => tiposPermitidos.has(normalizarTexto(peca.tipo)))
        .filter(peca => normalizarTexto(peca.situacao) !== 'excluida')
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }))
        .map(peca => {
            const id = String(peca.id).toUpperCase();
            const selecionada = sugestoesMap.has(id);
            const grupo = sugestoesMap.get(id) || peca.tipo || '';
            const label = `${id} - ${peca.tipo || ''}${peca.subtipo ? ` / ${peca.subtipo}` : ''}`;
            return `<option value="${escapeHtml(id)}" data-grupo="${escapeHtml(grupo)}" ${selecionada ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        })
        .join('');
}

function normalizarGrupoSugestaoLook(tipo) {
    const normalizado = normalizarTexto(tipo);
    if (normalizado === 'calcado' || normalizado === 'calcados') return 'calcado';
    if (normalizado === 'bolsa' || normalizado === 'bolsas') return 'bolsa';
    if (normalizado === 'cinto' || normalizado === 'cintos') return 'cinto';
    return normalizado;
}

function ordenarSugestoesLookPorGrupo(sugestoes) {
    const ordem = { calcado: 0, bolsa: 1, cinto: 2 };
    return [...(sugestoes || [])].sort((a, b) => {
        const grupoA = normalizarGrupoSugestaoLook(app.pecas[a.id]?.tipo || a.grupo);
        const grupoB = normalizarGrupoSugestaoLook(app.pecas[b.id]?.tipo || b.grupo);
        return (ordem[grupoA] ?? 99) - (ordem[grupoB] ?? 99)
            || String(a.id || '').localeCompare(String(b.id || ''), 'pt-BR', { numeric: true });
    });
}

function rotuloGrupoSugestaoLook(grupo) {
    return {
        calcado: 'Calçados',
        bolsa: 'Bolsas',
        cinto: 'Cintos',
    }[grupo] || formatarLabelCampo(grupo);
}

function criarCardSugestaoLook(option, nomeInput = 'edit-look-sugestoes-card') {
    const id = String(option.value || '').toUpperCase();
    const peca = app.pecas[id] || {};
    const selecionada = option.selected;
    const descricao = [obterNomePeca(peca), peca.cor].filter(valorVisivel).join(' · ') || option.textContent;

    return `
        <label class="look-sugestao-opcao ${selecionada ? 'selecionada' : ''}">
            <input type="checkbox" name="${escapeHtml(nomeInput)}" value="${escapeHtml(id)}" ${selecionada ? 'checked' : ''}>
            ${criarImagem(getCaminhoFoto(id), id)}
            <span>
                <strong>${escapeHtml(id)}</strong>
                <small>${escapeHtml(descricao)}</small>
            </span>
        </label>
    `;
}

function renderSugestoesLookComFotos(selectId = 'edit-look-sugestoes') {
    const select = document.getElementById(selectId);
    if (!select) return;

    select.classList.add('select-nativo-oculto');
    const nomeInput = `${selectId}-card`;

    let container = select.parentElement.querySelector('.look-sugestoes-foto-select');
    if (!container) {
        container = document.createElement('div');
        container.className = 'look-sugestoes-foto-select';
        select.insertAdjacentElement('afterend', container);
    }

    const opcoes = [...select.options];
    const selecionadas = opcoes.filter(option => option.selected).length;
    const grupos = [
        ['calcado', opcoes.filter(option => normalizarGrupoSugestaoLook(app.pecas[option.value]?.tipo || option.dataset.grupo) === 'calcado')],
        ['bolsa', opcoes.filter(option => normalizarGrupoSugestaoLook(app.pecas[option.value]?.tipo || option.dataset.grupo) === 'bolsa')],
        ['cinto', opcoes.filter(option => normalizarGrupoSugestaoLook(app.pecas[option.value]?.tipo || option.dataset.grupo) === 'cinto')],
    ].filter(([, itens]) => itens.length > 0);

    container.innerHTML = `
        <div class="look-sugestoes-topo">
            <span>${selecionadas} selecionada${selecionadas === 1 ? '' : 's'}</span>
        </div>
        <div class="look-sugestoes-grupos">
            ${grupos.map(([grupo, itens]) => `
                <section class="look-sugestoes-grupo">
                    <h4>${rotuloGrupoSugestaoLook(grupo)}</h4>
                    <div class="look-sugestoes-grid">
                        ${itens.map(option => criarCardSugestaoLook(option, nomeInput)).join('')}
                    </div>
                </section>
            `).join('') || '<p class="texto-ajuda">Nenhuma peça disponível.</p>'}
        </div>
    `;

    container.querySelectorAll(`input[name="${nomeInput}"]`).forEach(input => {
        input.addEventListener('change', () => {
            const option = opcoes.find(item => String(item.value).toUpperCase() === String(input.value).toUpperCase());
            if (option) option.selected = input.checked;
            input.closest('.look-sugestao-opcao')?.classList.toggle('selecionada', input.checked);
            renderSugestoesLookComFotos(selectId);
        });
    });
}

function obterSugestoesSelecionadasEdicaoLook() {
    const select = document.getElementById('edit-look-sugestoes');
    if (!select) return [];

    return [...select.selectedOptions].map(option => ({
        id: String(option.value || '').toUpperCase(),
        grupo: option.dataset.grupo || app.pecas[option.value]?.tipo || '',
    })).filter(item => item.id);
}

function configurarControlesVisuaisEdicaoLook() {
    renderControleVisualMultiploEdicaoLook('edit-look-ocasioes', 'Pesquisar ocasião');
    renderSugestoesLookComFotos();
}

function renderControleVisualMultiploEdicaoLook(selectId, placeholder, opcoesRender = {}) {
    const select = document.getElementById(selectId);
    if (!select) return;

    select.classList.add('select-nativo-oculto');

    let container = select.parentElement.querySelector(`.edicao-chip-select[data-select-id="${selectId}"]`);
    if (!container) {
        container = document.createElement('div');
        container.className = 'edicao-chip-select';
        container.dataset.selectId = selectId;
        select.insertAdjacentElement('afterend', container);
    }

    const listaAnterior = container.querySelector('.edicao-chip-lista');
    const scrollAnterior = listaAnterior?.scrollTop || 0;
    const buscaAnterior = container.querySelector('input')?.value || '';
    const termo = normalizarTexto(buscaAnterior);
    const opcoes = [...select.options];
    const selecionadas = opcoes.filter(option => option.selected).length;

    container.innerHTML = `
        <div class="edicao-chip-select-topo">
            <input type="search" value="${escapeHtml(buscaAnterior)}" placeholder="${escapeHtml(placeholder)}">
            <span>${selecionadas}</span>
        </div>
        <div class="edicao-chip-lista"></div>
    `;

    const inputBusca = container.querySelector('input');
    const lista = container.querySelector('.edicao-chip-lista');
    inputBusca.addEventListener('input', () => renderControleVisualMultiploEdicaoLook(selectId, placeholder, { preservarScroll: false }));

    const opcoesFiltradas = opcoes.filter(option => {
        if (!termo) return true;
        return normalizarTexto(option.textContent).includes(termo) || normalizarTexto(option.value).includes(termo);
    });

    lista.innerHTML = opcoesFiltradas.length
        ? ''
        : '<p class="texto-ajuda">Nenhuma opcao encontrada.</p>';

    opcoesFiltradas.forEach(option => {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'edicao-chip-opcao';
        botao.classList.toggle('ativo', option.selected);
        botao.textContent = option.textContent;
        botao.addEventListener('click', () => {
            option.selected = !option.selected;
            renderControleVisualMultiploEdicaoLook(selectId, placeholder);
        });
        lista.appendChild(botao);
    });

    if (scrollAnterior && opcoesRender.preservarScroll !== false) {
        lista.scrollTop = scrollAnterior;
    }
}

function campoBasicoEditavelLook(campo) {
    const camposGerenciados = new Set([
        'id',
        'id1',
        'id2',
        'id3',
        'situacao',
        'indicador',
        'htt',
        'categoria',
        'local',
        'utilizacao',
        'clima',
        'data criacao',
        'data criação',
        'data ultima alteracao',
        'data última alteração',
        'ultima alteracao',
        'última alteração',
        'data criacao htt',
        'data criação htt',
        'data revisao htt',
        'data revisão htt',
        'col_5',
    ]);
    return !camposGerenciados.has(normalizarTexto(campo));
}

function criarFormularioEdicaoLook(look) {
    app.fotoMontadaEdicao = null;
    const basicos = look.basicos || {};
    const situacaoAtual = look.situacao || basicos['situação'] || basicos['situação'] || '';
    const httAtual = String(look.HTT || look.htt || basicos.HTT || '');
    const opcoesSituacao = criarOptionsSituacaoLook(situacaoAtual);
    const opcoesIndicador = criarOptionsIndicadorLook(obterIndicadorLook(look, look.id));
    const opcoesHtt = criarOptionsHttLook(httAtual);
    const opcoesOcasioes = criarOptionsOcasioesLook(look.ocasioes || []);
    const opcoesSugestoes = criarOptionsSugestoesLook(look.pecas_sugeridas || []);
    const opcoesPecas = criarOptionsPecasLook('');
    setTimeout(() => {
        configurarRecalculoEdicaoLook();
        configurarControlesVisuaisEdicaoLook();
    }, 0);

    return `
        <div id="form-edicao-look" class="form-edicao-look">
            <label class="campo-edicao-look ficha-grupo-azul">
                <span>ID do look</span>
                <input type="text" id="edit-look-id" value="${escapeHtml(look.id || '')}" disabled>
            </label>
            <label class="campo-edicao-look ficha-grupo-azul">
                <span>Data de atualização</span>
                <input type="text" value="${escapeHtml(formatarDataHoraFicha(obterDataAtualizacaoLook(look)) || '-')}" disabled>
            </label>
            ${[0, 1, 2].map(indice => `
                <label class="campo-edicao-look ficha-grupo-laranja">
                    <span>Peça ${indice + 1}</span>
                    <select id="edit-look-peca${indice + 1}">
                        <option value="">Sem peça</option>
                        ${criarOptionsPecasLook(obterPecaLookPorIndice(look, indice))}
                    </select>
                </label>
            `).join('')}
            <label class="campo-edicao-look ficha-grupo-vermelho">
                <span>Categoria</span>
                <input type="text" id="edit-look-categoria-calc" value="${escapeHtml(obterCategoriaLook(look) || '-')}" disabled>
            </label>
            <label class="campo-edicao-look ficha-grupo-vermelho">
                <span>Indicador</span>
                <select id="edit-look-indicador">${opcoesIndicador}</select>
            </label>
            <label class="campo-edicao-look ficha-grupo-roxo">
                <span>Local</span>
                <input type="text" id="edit-look-local-calc" value="${escapeHtml(look.local_calc || look.local || '')}" disabled>
            </label>
            <label class="campo-edicao-look ficha-grupo-verde-claro">
                <span>Cor</span>
                <input type="text" id="edit-look-cor-calc" value="${escapeHtml(obterCorLook(look) || '')}" disabled>
            </label>
            <label class="campo-edicao-look ficha-grupo-verde">
                <span>Situação</span>
                <select id="edit-look-situacao">${opcoesSituacao}</select>
            </label>
            <label class="campo-edicao-look ficha-grupo-amarelo">
                <span>Utilização</span>
                <input type="text" id="edit-look-utilizacao-calc" value="${escapeHtml(look.utilizacao_calc || look.utilizacao || '')}" disabled>
            </label>
            <label class="campo-edicao-look ficha-grupo-amarelo">
                <span>Clima</span>
                <input type="text" id="edit-look-clima-calc" value="${escapeHtml(look.clima_calc || look.clima || '')}" disabled>
            </label>
            <label class="campo-edicao-look ficha-grupo-azul-claro">
                <span>Data criação</span>
                <input type="date" data-basico="Data criação" value="${escapeHtml(formatarDataInputDetalhePeca(obterDataCriacaoLook(look)))}">
            </label>
            <label class="campo-edicao-look ficha-grupo-azul-claro">
                <span>Data última alteração</span>
                <input type="date" data-basico="Data última alteração" value="${escapeHtml(formatarDataInputDetalhePeca(obterDataUltimaAlteracaoLook(look)))}">
            </label>
            <label class="campo-edicao-look ficha-grupo-rosa">
                <span>HTT</span>
                <select id="edit-look-htt">${opcoesHtt}</select>
            </label>
            <label class="campo-edicao-look ficha-grupo-rosa">
                <span>Data criação HTT</span>
                <input type="date" data-basico="Data criação HTT" value="${escapeHtml(formatarDataInputDetalhePeca(obterCampoLookPorNomes(look, ['Data criação HTT', 'Data criacao HTT', 'Data HTT'])))}">
            </label>
            <label class="campo-edicao-look ficha-grupo-rosa">
                <span>Data revisão HTT</span>
                <input type="date" data-basico="Data revisão HTT" value="${escapeHtml(formatarDataInputDetalhePeca(obterCampoLookPorNomes(look, ['Data revisão HTT', 'Data revisao HTT', 'Revisão HTT', 'Revisao HTT'])))}">
            </label>
            <label class="campo-edicao-look ficha-grupo-outros">
                <span>Nome</span>
                <input type="text" id="edit-look-nome" value="${escapeHtml(look.nome || look.id || '')}">
            </label>
            <label class="campo-edicao-look ficha-grupo-outros">
                <span>Foto URL</span>
                <input type="text" id="edit-look-foto" value="${escapeHtml(look.foto || '')}">
            </label>
            <label class="campo-edicao-look campo-edicao-look-largo ficha-grupo-outros">
                <span>Nova foto</span>
                <input type="file" id="edit-look-foto-arquivo" accept="image/*">
            </label>
            <div class="campo-edicao-look campo-edicao-look-largo ficha-grupo-outros montador-campo-montado">
                <span>Ou monte com as peças</span>
                <button type="button" class="btn-secundario montador-abrir" onclick="abrirMontadorFotoLook('edicao')">Montar com as peças</button>
                <img id="edit-look-foto-montada" class="montador-preview" alt="Prévia da foto montada" style="display:none;">
            </div>
            <label class="campo-edicao-look campo-edicao-look-largo ficha-grupo-azul-claro">
                <span>Ocasiões</span>
                <select id="edit-look-ocasioes" multiple size="8">${opcoesOcasioes}</select>
            </label>
            <label class="campo-edicao-look campo-edicao-look-largo ficha-grupo-outros">
                <span>Acessórios e calçados sugeridos</span>
                <select id="edit-look-sugestoes" multiple size="10">${opcoesSugestoes}</select>
            </label>
        </div>
    `;
}

function configurarRecalculoEdicaoLook() {
    const camposPecas = [1, 2, 3]
        .map(numero => document.getElementById(`edit-look-peca${numero}`))
        .filter(Boolean);

    const atualizar = () => {
        const indicador = document.getElementById('edit-look-indicador')?.value || '';
        const calculados = calcularDadosLookPorPecas(obterPecasSelecionadasEdicaoLook(), indicador);
        const clima = document.getElementById('edit-look-clima-calc');
        const local = document.getElementById('edit-look-local-calc');
        const cor = document.getElementById('edit-look-cor-calc');
        const utilizacao = document.getElementById('edit-look-utilizacao-calc');
        const aquecimentos = document.getElementById('edit-look-aquecimentos');
        const locais = document.getElementById('edit-look-locais-pecas');
        const utilizacoes = document.getElementById('edit-look-utilizacoes-pecas');
        const categoria = document.getElementById('edit-look-categoria-calc');
        if (clima) clima.value = calculados.clima_calc || '';
        if (local) local.value = calculados.local_calc || '';
        if (cor) cor.value = calculados.cor || '';
        if (utilizacao) utilizacao.value = calculados.utilizacao_calc || '';
        if (aquecimentos) aquecimentos.value = formatarListaCampoLook(calculados.aquecimentos);
        if (locais) locais.value = formatarListaCampoLook(calculados.locais_pecas);
        if (utilizacoes) utilizacoes.value = formatarListaCampoLook(calculados.utilizacoes_pecas);
        if (categoria) categoria.value = obterCategoriaIndicadorLook(indicador) || '-';
    };

    camposPecas.forEach(campo => campo.addEventListener('change', atualizar));
    document.getElementById('edit-look-indicador')?.addEventListener('change', atualizar);
    atualizar();
}

function obterPecasSelecionadasEdicaoLook() {
    const camposIndividuais = [1, 2, 3]
        .map(numero => document.getElementById(`edit-look-peca${numero}`))
        .filter(Boolean);
    if (camposIndividuais.length) {
        return camposIndividuais
            .map(campo => String(campo.value || '').trim().toUpperCase())
            .filter(Boolean);
    }

    const pecasFixas = document.getElementById('edit-look-pecas-fixas')?.value || '';
    if (pecasFixas) {
        return parseListaIdsEdicaoLook(pecasFixas).map(id => id.toUpperCase());
    }

    return parseListaIdsEdicaoLook(document.getElementById('edit-look-pecas')?.value || '')
        .map(id => id.toUpperCase());
}

function calcularClimaLookPorRegras(indicador, aquecimento1, aquecimento2, aquecimento3) {
    const tipoLook = String(indicador || '').trim();
    const aquecimentos = [aquecimento1, aquecimento2, aquecimento3].map(valor => {
        const texto = String(valor ?? '').trim();
        return texto || null;
    });
    const [a1, a2, a3] = aquecimentos;
    const umDos = valores => valores.includes(a2);

    if (a1 === '1' && umDos(['1', null]) && a3 === null) return '1';

    if (a1 === '2' && umDos(['1', null]) && a3 === null) return '2';
    if (tipoLook !== 'TL' && ['1', '2'].includes(a1) && a2 === '2' && a3 === null) return '2';
    if (tipoLook !== 'TL' && ['1', '2'].includes(a1) && ['1', '2', null].includes(a2) && a3 === '2') return '2';
    if (tipoLook === 'TL' && a1 === '1' && a2 === '2' && a3 === null) return '2';

    if (tipoLook !== 'TL' && ['1', '2'].includes(a1) && ['1', '2', null].includes(a2) && a3 === '3') return '3';
    if (tipoLook === 'TL' && a1 === '1' && ['1', '2'].includes(a2) && a3 === '3') return '3';
    if (tipoLook === 'TL' && a1 === '2' && a2 === '2' && a3 === null) return '3';

    if (a1 === '3' && ['1', '2'].includes(a2) && ['3', null].includes(a3)) return '4';
    if (tipoLook !== 'TL' && ['1', '2'].includes(a1) && ['1', '2', null].includes(a2) && a3 === '4') return '4';
    if (tipoLook === 'TL' && a1 === '2' && ['1', '2'].includes(a2) && a3 === '3') return '4';

    if (a1 === '4' && ['2', '1'].includes(a2) && [null, '2', '3'].includes(a3)) return '5';
    if (tipoLook !== 'TL' && ['1', '2'].includes(a1) && ['1', '2', null].includes(a2) && a3 === '5') return '5';
    if (tipoLook !== 'TL' && a1 === '3' && ['1', '2', null].includes(a2) && a3 === '4') return '5';
    if (a1 === '3' && a2 === '5' && a3 === null) return '5';
    if (tipoLook === 'TL' && ['1', '2'].includes(a1) && a2 === '2' && a3 === '4') return '5';

    if (tipoLook !== 'TL' && a1 === '5' && ['1', '2'].includes(a2) && [null, '2', '3'].includes(a3)) return '6';
    if (tipoLook !== 'TL' && a1 === '3' && a2 === '2' && a3 === '5') return '6';
    if (tipoLook !== 'TL' && ['1', '2'].includes(a1) && a2 === '2' && a3 === '6') return '6';
    if (tipoLook !== 'TL' && ['4', '5'].includes(a1) && a2 === '2' && a3 === '4') return '6';
    if (tipoLook !== 'TL' && a1 === '4' && a2 === '5' && [null, '2'].includes(a3)) return '6';
    if (tipoLook === 'TL' && ['1', '2', '3'].includes(a1) && a2 === '2' && a3 === '5') return '6';
    if (tipoLook === 'TL' && a1 === '5' && a2 === '2' && a3 === null) return '6';
    if (tipoLook === 'TL' && a1 === '2' && a2 === '5' && ['3', null].includes(a3)) return '6';

    if (a1 === '6' && a2 === '2' && [null, '2'].includes(a3)) return '7';
    if (tipoLook !== 'TL' && a1 === '3' && a2 === '2' && a3 === '6') return '7';
    if (tipoLook !== 'TL' && ['4', '5'].includes(a1) && ['2', '5'].includes(a2) && a3 === '5') return '7';
    if (tipoLook !== 'TL' && a1 === '5' && a2 === '5' && [null, '2'].includes(a3)) return '7';
    if (tipoLook !== 'TL' && a1 === '3' && a2 === '5' && a3 === '5') return '7';
    if (tipoLook === 'TL' && a1 === '2' && a2 === '5' && a3 === '4') return '7';
    if (tipoLook === 'TL' && ['3', '4'].includes(a1) && a2 === '5' && a3 === null) return '7';

    if (tipoLook !== 'TL' && ['4', '5'].includes(a1) && ['2', '5'].includes(a2) && a3 === '6') return '8';
    if (tipoLook !== 'TL' && a1 === '6' && a2 === '5' && [null, '2'].includes(a3)) return '8';
    if (tipoLook !== 'TL' && a1 === '3' && a2 === '5' && a3 === '6') return '8';
    if (tipoLook === 'TL' && a1 === '2' && a2 === '5' && ['5', '6'].includes(a3)) return '8';
    if (tipoLook === 'TL' && ['5', '6'].includes(a1) && a2 === '5' && a3 === null) return '8';

    if (tipoLook === 'PRL' && a1 === '0' && ['0', '1', null].includes(a2) && ['1', '2', null].includes(a3)) return '1';

    return '';
}

function calcularDadosLookPorPecas(pecas, indicador = '') {
    const ids = (pecas || []).map(id => String(id || '').trim().toUpperCase()).filter(Boolean);
    const valoresPecas = ids.map(id => app.pecas[id] || null);
    const aquecimentos = valoresPecas.map(peca => valorVisivel(peca?.nivel_aquecimento) ? String(peca.nivel_aquecimento) : null);
    const locais = valoresPecas.map(peca => valorVisivel(peca?.local) ? String(peca.local) : null);
    const utilizacoes = valoresPecas.map(peca => valorVisivel(peca?.utilizacao) ? String(peca.utilizacao) : null);
    const cor = valoresPecas[0]?.cor_detalhe || '';
    const climaCalc = calcularClimaLookPorRegras(indicador, ...aquecimentos);
    const locaisValidos = locais.filter(Boolean);
    const utilizacoesValidas = utilizacoes.filter(Boolean);

    return {
        cor,
        clima_calc: climaCalc,
        clima_info: climaCalc && app.climas?.[String(climaCalc)] ? { ...app.climas[String(climaCalc)] } : {},
        aquecimentos: preencherAteTres(aquecimentos),
        local_calc: calcularValorComposto(locaisValidos, 'misto', { virtualPrioritario: true }),
        locais_pecas: preencherAteTres(locais),
        // Mantém a posição das peças: a regra de "casa" distingue a 2ª peça.
        utilizacao_calc: calcularUtilizacaoLookPorPecas(utilizacoes, locaisValidos),
        utilizacoes_pecas: preencherAteTres(utilizacoes),
    };
}

function atualizarCalculadosLook(look, pecas, dataAtualizacao, opcoes = {}) {
    const indicador = look?.indicador || look?.basicos?.Indicador || '';
    const calculados = calcularDadosLookPorPecas(pecas, indicador);
    const basicos = {
        ...(look.basicos || {}),
        ID: look.id,
        ID1: pecas[0] || '',
        ID2: pecas[1] || '',
        ID3: pecas[2] || '',
    };
    const atualizacoes = opcoes.preservarDataAtualizacao
        ? (valorVisivel(look.editadoEm) ? { editadoEm: look.editadoEm } : {})
        : { editadoEm: dataAtualizacao };

    return {
        ...look,
        pecas,
        cor: calculados.cor,
        clima_calc: calculados.clima_calc,
        clima_info: calculados.clima_info,
        aquecimentos: calculados.aquecimentos,
        local_calc: calculados.local_calc,
        local: calculados.local_calc,
        locais_pecas: calculados.locais_pecas,
        utilizacao_calc: calculados.utilizacao_calc,
        utilizacao: calculados.utilizacao_calc,
        utilizacoes_pecas: calculados.utilizacoes_pecas,
        basicos,
        editadoLocalmente: true,
        ...atualizacoes,
        substituiLookBase: Boolean(app.looks[look.id] || look.substituiLookBase) || undefined,
        id_original: undefined,
    };
}

function recalcularLooksAfetadosPorPeca(pecaIds, opcoes = {}) {
    const idsAfetados = new Set((pecaIds || []).map(id => String(id || '').trim().toUpperCase()).filter(Boolean));
    if (idsAfetados.size === 0) return 0;

    const idAntigo = String(opcoes.idAntigo || '').trim().toUpperCase();
    const idNovo = String(opcoes.idNovo || '').trim().toUpperCase();
    let total = 0;

    obterTodosLooks().forEach(look => {
        if (!look?.id || !Array.isArray(look.pecas)) return;

        let trocouId = false;
        const pecas = look.pecas.map(id => {
            const idNormalizado = String(id || '').trim().toUpperCase();
            if (idAntigo && idNovo && idAntigo !== idNovo && idNormalizado === idAntigo) {
                trocouId = true;
                return idNovo;
            }
            return idNormalizado;
        });

        const usaPecaAfetada = pecas.some(id => idsAfetados.has(id)) || (idAntigo && look.pecas.some(id => normalizarTexto(id) === normalizarTexto(idAntigo)));
        if (!usaPecaAfetada && !trocouId) return;

        const lookLocal = Boolean(app.looksFavoritos?.[look.id]);
        const devePersistir = lookLocal || trocouId;
        if (!devePersistir) return;

        const pecasUnicas = [...new Set(pecas.filter(Boolean))];
        const lookAtualizado = atualizarCalculadosLook(look, pecasUnicas, null, { preservarDataAtualizacao: true });
        app.looksFavoritos[look.id] = lookAtualizado;
        total += 1;
    });

    if (total > 0) {
        app.mapaUsosLooksAtual = null;
        app.indiceLooksPorPecasAtual = null;
    }

    return total;
}

function preencherAteTres(valores) {
    const resultado = [...(valores || [])];
    while (resultado.length < 3) resultado.push(null);
    return resultado.slice(0, 3);
}

function calcularValorComposto(valores, misto, opcoes = {}) {
    const validos = [...new Set((valores || []).filter(Boolean))];
    if (validos.length === 0) return '';
    if (opcoes.virtualPrioritario && validos.some(valor => normalizarTexto(valor) === 'virtual')) return 'virtual';
    return validos.length === 1 ? validos[0] : misto;
}

function calcularUtilizacaoLookPorPecas(utilizacoes, locais) {
    const usos = (utilizacoes || []).filter(Boolean);
    const locaisUnicos = [...new Set((locais || []).filter(Boolean).map(valor => normalizarTexto(valor)))];
    if (locaisUnicos.includes('virtual')) return 'mix';
    if (locaisUnicos.length > 1) return 'deslocado';
    if (usos.length === 0) return '';

    const usosNormalizados = usos.map(valor => normalizarTexto(valor));
    const usosUnicos = [...new Set(usosNormalizados)];
    if (usosUnicos.length === 1) {
        if (usosUnicos[0] === 'sair') return 'produzido';
        if (usosUnicos[0] === 'mista') return 'simples';
        return usos[0];
    }

    const total = usosNormalizados.length;
    const totalCasa = usosNormalizados.filter(valor => valor === 'casa').length;
    const totalMista = usosNormalizados.filter(valor => valor === 'mista').length;
    const totalSair = usosNormalizados.filter(valor => valor === 'sair').length;
    const segundaPecaEhCasa = normalizarTexto(utilizacoes?.[1]) === 'casa';

    if (totalCasa === 1 && totalMista === 1 && total === 2) return 'caseiro';
    if (totalCasa === 2 && totalMista === 1 && total === 3) return 'caseiro';
    if (totalCasa === 2 && totalSair === 1 && total === 3) return 'conforto';
    if (totalCasa === 1 && totalCasa < total) return segundaPecaEhCasa ? 'conforto' : 'desleixado';
    if ([1, 2].includes(totalMista) && totalMista + totalSair === total) return 'simples';

    return '';
}

async function salvarEdicaoLook() {
    const modal = document.getElementById('modal-look-detalhes');
    const lookId = modal.dataset.lookId;
    const lookOriginal = obterLookPorId(lookId);
    if (!lookOriginal) return;

    const basicos = { ...(lookOriginal.basicos || {}) };
    document.querySelectorAll('#form-edicao-look [data-basico]').forEach(input => {
        basicos[input.dataset.basico] = input.value.trim();
    });

    const nome = document.getElementById('edit-look-nome')?.value.trim() || lookId;
    const situacao = document.getElementById('edit-look-situacao')?.value.trim() || '';
    const indicador = document.getElementById('edit-look-indicador')?.value.trim() || obterIndicadorLook(lookOriginal, lookId);
    const htt = document.getElementById('edit-look-htt')?.value.trim() || '';
    const fotoArquivo = await lerFotoEdicaoLook();
    const previewMontada = document.getElementById('edit-look-foto-montada');
    const fotoMontada = app.fotoMontadaEdicao
        || (previewMontada && previewMontada.style.display !== 'none' ? previewMontada.src : '')
        || '';
    const fotoUrl = document.getElementById('edit-look-foto')?.value.trim() || '';
    const pecas = obterPecasSelecionadasEdicaoLook();
    const ocasioes = parseOcasioesEdicaoLook(obterOcasioesSelecionadasEdicaoLook());
    const calculados = calcularDadosLookPorPecas(pecas, indicador);
    const historicoEdicoes = registrarHistoricoEdicaoLook(lookOriginal, lookId, pecas, 'edicao');

    basicos.ID = lookId;
    basicos.ID1 = pecas[0] || '';
    basicos.ID2 = pecas[1] || '';
    basicos.ID3 = pecas[2] || '';
    basicos.Indicador = indicador;
    basicos['situação'] = situacao;
    basicos.HTT = htt;

    const lookEditado = {
        ...lookOriginal,
        id: lookId,
        nome,
        foto: fotoArquivo || fotoMontada || fotoUrl || lookOriginal.foto || getCaminhoFotoLook(lookId),
        situacao,
        indicador,
        categoria: obterCategoriaIndicadorLook(indicador),
        cor: calculados.cor,
        HTT: htt,
        htt,
        clima_calc: calculados.clima_calc,
        clima_info: calculados.clima_info,
        local_calc: calculados.local_calc,
        local: calculados.local_calc,
        utilizacao_calc: calculados.utilizacao_calc,
        utilizacao: calculados.utilizacao_calc,
        pecas,
        ocasioes,
        ocasiao: ocasioes.map(item => item.descricao).join(', '),
        aquecimentos: calculados.aquecimentos,
        locais_pecas: calculados.locais_pecas,
        utilizacoes_pecas: calculados.utilizacoes_pecas,
        pecas_sugeridas: obterSugestoesSelecionadasEdicaoLook(),
        historicoEdicoes: historicoEdicoes.length ? historicoEdicoes : undefined,
        basicos,
        editadoLocalmente: true,
        editadoEm: new Date().toISOString(),
        substituiLookBase: Boolean(app.looks[lookId] || lookOriginal.substituiLookBase) || undefined,
        id_original: undefined,
    };

    app.looksFavoritos[lookId] = lookEditado;
    salvarDados();
    preencherSelectLooks();
    preencherFiltrosOcasiao();
    renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
    mostrarDetalhesLook(lookId, false);
}

function parseListaValores(valor) {
    return String(valor || '')
        .split(/[\n,;]+/)
        .map(item => item.trim())
        .filter(Boolean);
}

function parseListaIdsEdicaoLook(valor) {
    return String(valor || '')
        .split(/[\s,;]+/)
        .map(item => item.trim())
        .filter(Boolean);
}

function parseOcasioesEdicaoLook(valor) {
    return parseListaValores(valor).map(item => {
        const encontrado = Object.entries(app.mapaOcasioes || {}).find(([codigo, info]) => {
            return normalizarTexto(codigo) === normalizarTexto(item)
                || normalizarTexto(info?.descricao) === normalizarTexto(item);
        });
        if (encontrado) {
            const [codigo, info] = encontrado;
            return { codigo, ...info };
        }
        return { codigo: normalizarTexto(item).toUpperCase() || item, descricao: item };
    });
}

function parseSugestoesEdicaoLook(valor) {
    return String(valor || '')
        .split(/\n+/)
        .map(linha => linha.trim())
        .filter(Boolean)
        .map(linha => {
            const [id, grupo = ''] = linha.split('|').map(parte => parte.trim());
            return id ? { id: id.toUpperCase(), grupo } : null;
        })
        .filter(Boolean);
}

function lerFotoEdicaoLook() {
    const arquivo = document.getElementById('edit-look-foto-arquivo')?.files?.[0];
    if (!arquivo) return Promise.resolve('');

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Não consegui ler a foto do look.'));
        reader.readAsDataURL(arquivo);
    });
}

function formatarClimaLook(look) {
    const info = look.clima_info || {};
    const codigo = obterCodigoClimaLook(look);
    if (!codigo) return '';

    const clima = app.climas?.[codigo] || info;
    const descricao = clima.descricao || codigo;
    const temperatura = clima.temperatura ? ` (${clima.temperatura})` : '';
    return `${codigo} - ${descricao}${temperatura}`;
}

function criarCardPecaLookSugerida(item) {
    const peca = app.pecas[item.id];
    return `
        <button type="button" class="historico-peca-card" onclick="mostrarDetalhesPeca('${escapeJsString(item.id)}')">
            <img src="${getCaminhoFoto(item.id)}" alt="${peca.tipo}" data-id="${item.id}"
                 data-img-fallback="fixed">
            <span>${item.grupo}: ${peca.tipo}</span>
            <small>${item.id}</small>
        </button>
    `;
}

function usarLookHoje(lookId) {
    const look = obterLookPorId(lookId);
    if (!look) return;

    app.pecasSelecionadasHoje = [...look.pecas];
    app.looksSelecionadosHoje = [lookId];

    mostrarPagina('usar-hoje');
    atualizarPecasSelecionadasHoje();
}

