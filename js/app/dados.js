/* ==================== MODULO: DADOS ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

/* ==================== CARREGAR DADOS DO JSON ====================
   Busca o arquivo JSON e coloca os dados no app */

async function carregarDadosJSON() {
    try {
        // fetch() = busca um arquivo da internet (ou local)
        const response = await fetch('dados_guarda_roupa.json?v=20260929-cor-detalhe-look', { cache: 'no-store' });
        
        // .json() = transforma texto em objeto JavaScript
        const dados = await response.json();

        // Atribui ao app
        app.pecas = dados.pecas;
        app.looks = Object.fromEntries(Object.entries(dados.looks || {}).map(([id, look]) => [
            id,
            { ...look, cor: obterCorLook(look) },
        ]));
        app.mapaOcasioesBase = dados.ocasioes || {};
        app.mapaOcasioes = { ...app.mapaOcasioesBase };
        app.climas = dados.climas || {};
        app.dimensoes = dados.dimensoes || {};
        app.validacaoDimensoes = dados.validacao_dimensoes || {};
        const tiposOcasiao = [...new Set(Object.values(app.mapaOcasioes).map(item => item.tipo).filter(Boolean))];
        if (tiposOcasiao.length > 0) app.ocasioes = tiposOcasiao;

        console.log(`✅ Carregados ${Object.keys(app.pecas).length} peças`);
        console.log(`✅ Carregados ${Object.keys(app.looks).length} looks`);
    } catch (erro) {
        console.error('❌ Erro ao carregar dados:', erro);
        alert('Erro ao carregar dados. Verifique se dados_guarda_roupa.json existe.');
    }
}

/* ==================== CARREGAR DADOS DO CELULAR ====================
   Busca dados salvos em localStorage (histórico, looks favoritos) */

async function carregarDados() {
    let precisaSalvar = false;

    try {
        app.pecasPersonalizadas = AppStorage.lerJSON(AppStorage.CHAVES.pecasPersonalizadas, {});
        if (!app.pecasPersonalizadas || Array.isArray(app.pecasPersonalizadas)) app.pecasPersonalizadas = {};
        aplicarPecasPersonalizadas();
        Object.values(app.pecas).forEach(normalizarDimensoesPeca);
    } catch (erro) {
        console.warn('Peças personalizadas inválidas. Ignorando alterações locais.', erro);
        app.pecasPersonalizadas = {};
    }

    try {
        app.historico = AppStorage.lerJSON(AppStorage.CHAVES.historico, []);
        if (!Array.isArray(app.historico)) app.historico = [];
        if (limparAgendamentosExpirados()) precisaSalvar = true;
    } catch (erro) {
        console.warn('Histórico salvo inválido. Iniciando vazio.', erro);
        app.historico = [];
    }

    try {
        app.fotosReais = AppStorage.lerJSON(AppStorage.CHAVES.fotosReais, []);
        if (!Array.isArray(app.fotosReais)) app.fotosReais = [];
        app.fotosReais = app.fotosReais.filter(foto => foto && typeof foto === 'object' && foto.id);
    } catch (erro) {
        console.warn('Fotos reais salvas inválidas. Iniciando vazio.', erro);
        app.fotosReais = [];
    }

    try {
        app.looksFavoritos = AppStorage.lerJSON(AppStorage.CHAVES.looksFavoritos, {});
        app.looksFavoritos = Object.fromEntries(Object.entries(app.looksFavoritos || {}).map(([id, look]) => [
            id,
            look && typeof look === 'object' ? { ...look, cor: obterCorLook(look) } : look,
        ]));
        if (garantirLooksFavoritosSemColisao()) precisaSalvar = true;
    } catch (erro) {
        console.warn('Looks favoritos salvos inválidos. Iniciando vazio.', erro);
        app.looksFavoritos = {};
    }

    try {
        app.ocasioesPersonalizadas = AppStorage.lerJSON(AppStorage.CHAVES.ocasioesPersonalizadas, {});
        if (!app.ocasioesPersonalizadas || Array.isArray(app.ocasioesPersonalizadas)) app.ocasioesPersonalizadas = {};
        aplicarOcasioesPersonalizadas();
    } catch (erro) {
        console.warn('Ocasiões personalizadas inválidas. Ignorando alterações locais.', erro);
        app.ocasioesPersonalizadas = {};
        aplicarOcasioesPersonalizadas();
    }

    // O localStorage guarda a versao compacta (sem fotos grandes). O snapshot
    // no IndexedDB devolve os data URLs que nao caberiam na cota local.
    const snapshot = await AppStorage.lerSnapshot();
    if (snapshot) {
        const restauradas = AppStorage.mesclarFotosDoSnapshot(app, snapshot.dados);
        if (restauradas.fotosReais || restauradas.looks || restauradas.edicoes) {
            console.log('🖼️ Fotos restauradas do snapshot local:', restauradas);
        }
    } else {
        precisaSalvar = true;
    }

    if (precisaSalvar
        || Object.keys(app.pecasPersonalizadas || {}).length > 0
        || Object.keys(app.ocasioesPersonalizadas || {}).length > 0) {
        salvarDadosLocal();
    }

    console.log(`✅ Carregados ${app.historico.length} registros do histórico`);
    console.log(`✅ Carregados ${Object.keys(app.looksFavoritos).length} looks favoritos`);
}

const VERSAO_HISTORICO_LOOKS_LEGADO = '20261207-legado-4';
const URL_HISTORICO_LOOKS_LEGADO = `historico_looks_legado.json?v=${VERSAO_HISTORICO_LOOKS_LEGADO}`;
const CHAVE_HISTORICO_LOOKS_LEGADO_IMPORTADO = 'historicoLooksLegadoImportado';

function historicoLegadoJaImportado() {
    try {
        return localStorage.getItem(CHAVE_HISTORICO_LOOKS_LEGADO_IMPORTADO) === VERSAO_HISTORICO_LOOKS_LEGADO;
    } catch (erro) {
        return false;
    }
}

function marcarHistoricoLegadoImportado() {
    try {
        localStorage.setItem(CHAVE_HISTORICO_LOOKS_LEGADO_IMPORTADO, VERSAO_HISTORICO_LOOKS_LEGADO);
    } catch (erro) {
        console.warn('Não foi possível marcar o histórico legado como importado.', erro);
    }
}

async function carregarHistoricoLegadoLooks() {
    try {
        const response = await fetch(URL_HISTORICO_LOOKS_LEGADO, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const dados = await response.json();
        app.historicoLegadoLooks = dados && typeof dados === 'object' ? dados : {};
        return true;
    } catch (erro) {
        app.historicoLegadoLooks = {};
        console.warn('Não foi possível carregar o histórico legado de looks.', erro);
        return false;
    }
}

function aplicarHistoricoLegadoLooks() {
    const mapa = app.historicoLegadoLooks?.looks;
    if (!mapa || typeof mapa !== 'object') return false;

    let alterouFavoritos = false;

    Object.entries(mapa).forEach(([lookId, entradas]) => {
        if (!Array.isArray(entradas) || !entradas.length) return;

        const lookBase = app.looks?.[lookId];
        const lookFavorito = app.looksFavoritos?.[lookId];

        [lookBase, lookFavorito]
            .filter(Boolean)
            .forEach(look => {
                const atuais = obterListaHistoricoEdicoesLook(look);
                const chaves = new Set(atuais.map(chaveEdicaoLook));
                const novas = entradas.filter(entrada => !chaves.has(chaveEdicaoLook(entrada)));
                if (!novas.length) return;

                look.historicoEdicoes = mesclarHistoricoEdicoesLooks(
                    { historicoEdicoes: atuais },
                    { historicoEdicoes: novas }
                );

                if (lookFavorito && look === lookFavorito) alterouFavoritos = true;
            });
    });

    return alterouFavoritos;
}

function criarFavoritosParaHistoricoLegado() {
    const mapa = app.historicoLegadoLooks?.looks;
    if (!mapa || typeof mapa !== 'object') return false;

    let alterou = false;

    Object.entries(mapa).forEach(([lookId, entradas]) => {
        if (!Array.isArray(entradas) || !entradas.length) return;
        if (app.looksFavoritos[lookId]) return;

        const lookBase = app.looks?.[lookId];
        if (!lookBase) return;

        const edicoes = obterListaHistoricoEdicoesLook(lookBase);
        app.looksFavoritos[lookId] = {
            ...lookBase,
            id: lookId,
            nome: lookBase.nome || lookId,
            pecas: [...(lookBase.pecas || [])],
            pecas_sugeridas: [...(lookBase.pecas_sugeridas || [])],
            ocasioes: [...(lookBase.ocasioes || [])],
            basicos: {
                ...(lookBase.basicos || {}),
                ID: lookId,
            },
            historicoEdicoes: edicoes.length ? edicoes : [...entradas],
            substituiLookBase: true,
            editadoLocalmente: true,
        };
        alterou = true;
    });

    return alterou;
}

function finalizarMigracaoHistoricoLegado() {
    if (historicoLegadoJaImportado()) return false;
    if (!Object.keys(app.historicoLegadoLooks?.looks || {}).length) return false;

    const aplicouNasFavoritas = aplicarHistoricoLegadoLooks();
    const criouFavoritas = criarFavoritosParaHistoricoLegado();

    try {
        salvarDados();
        marcarHistoricoLegadoImportado();
        return aplicouNasFavoritas || criouFavoritas;
    } catch (erro) {
        console.warn('Não foi possível finalizar a importação do histórico legado.', erro);
        return false;
    }
}

const VERSAO_FOTOS_REAIS_LEGADO = '20261205-fotos-reais-1';
const URL_FOTOS_REAIS_LEGADO = `fotos_reais_legado.json?v=${VERSAO_FOTOS_REAIS_LEGADO}`;
const CHAVE_FOTOS_REAIS_LEGADO_SINCRONIZADAS = 'fotosReaisLegadoSincronizadas';

function fotosReaisLegadoSincronizadas() {
    try {
        return localStorage.getItem(CHAVE_FOTOS_REAIS_LEGADO_SINCRONIZADAS) === VERSAO_FOTOS_REAIS_LEGADO;
    } catch (erro) {
        return false;
    }
}

function marcarFotosReaisLegadoSincronizadas() {
    try {
        localStorage.setItem(CHAVE_FOTOS_REAIS_LEGADO_SINCRONIZADAS, VERSAO_FOTOS_REAIS_LEGADO);
    } catch (erro) {
        console.warn('Não foi possível marcar o legado de fotos reais como sincronizado.', erro);
    }
}

function getCaminhoFotoReal(foto) {
    const valor = String(foto || '');
    if (!valor || /^data:/i.test(valor) || /^https?:/i.test(valor)) return valor;
    return encodeURI(valor);
}

function timestampFotoReal(foto) {
    return timestampValor(foto?.criadoEm || foto?.updatedAt || foto?.updated_at || foto?.data);
}

function normalizarFotoReal(foto) {
    if (!foto || typeof foto !== 'object' || !foto.id) return null;

    const pecas = normalizarPecasLookParaHistorico(foto.pecas);
    const lookIds = [...new Set([
        ...(Array.isArray(foto.lookIds) ? foto.lookIds : []),
        foto.lookId,
    ].map(id => String(id || '').trim().toUpperCase()).filter(Boolean))];

    return {
        ...foto,
        data: normalizarDataHistorico(foto.data)?.slice(0, 10) || String(foto.data || ''),
        pecas,
        lookId: foto.lookId || lookIds[0] || '',
        lookIds,
    };
}

function ordenarFotosReais(fotos = []) {
    return [...fotos].sort((a, b) => {
        const dataA = String(a?.data || '');
        const dataB = String(b?.data || '');
        if (dataA !== dataB) return dataB.localeCompare(dataA);
        return timestampFotoReal(b) - timestampFotoReal(a);
    });
}

function mesclarFotosReaisPorMaisRecente(local = [], nuvem = []) {
    const mapa = new Map();

    (local || []).forEach(foto => {
        const normalizada = normalizarFotoReal(foto);
        if (normalizada) mapa.set(normalizada.id, normalizada);
    });

    (nuvem || []).forEach(foto => {
        const normalizada = normalizarFotoReal(foto);
        if (!normalizada) return;

        const atual = mapa.get(normalizada.id);
        if (!atual) {
            mapa.set(normalizada.id, normalizada);
            return;
        }

        const usarNuvem = timestampFotoReal(normalizada) > timestampFotoReal(atual)
            || (!atual.foto && normalizada.foto);
        const vencedora = usarNuvem ? normalizada : atual;
        const perdedora = usarNuvem ? atual : normalizada;

        mapa.set(normalizada.id, {
            ...perdedora,
            ...vencedora,
            pecas: [...new Set([...(vencedora.pecas || []), ...(perdedora.pecas || [])])],
            lookIds: [...new Set([...(vencedora.lookIds || []), ...(perdedora.lookIds || [])])],
            foto: vencedora.foto || perdedora.foto || '',
        });
    });

    return ordenarFotosReais([...mapa.values()]);
}

async function carregarFotosReaisLegado() {
    try {
        const response = await fetch(URL_FOTOS_REAIS_LEGADO, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const dados = await response.json();
        app.fotosReaisLegado = Array.isArray(dados?.fotos) ? dados.fotos : [];
        return true;
    } catch (erro) {
        app.fotosReaisLegado = [];
        console.warn('Não foi possível carregar o legado de fotos reais.', erro);
        return false;
    }
}

function mesclarFotosReaisLegadoNoApp() {
    if (!Array.isArray(app.fotosReaisLegado) || !app.fotosReaisLegado.length) return false;

    const mapa = new Map(app.fotosReais.map(foto => [foto.id, foto]));
    let alterou = false;

    app.fotosReaisLegado.forEach(foto => {
        const normalizada = normalizarFotoReal(foto);
        if (!normalizada) return;

        const existente = mapa.get(normalizada.id);
        if (!existente) {
            mapa.set(normalizada.id, normalizada);
            alterou = true;
            return;
        }

        if (!existente.foto && normalizada.foto) {
            mapa.set(normalizada.id, { ...existente, foto: normalizada.foto });
            alterou = true;
        }
    });

    if (alterou) app.fotosReais = ordenarFotosReais([...mapa.values()]);
    return alterou;
}

function finalizarSincronizacaoFotosReaisLegado() {
    if (app.supabaseSuportaFotosReais === false) return false;
    if (fotosReaisLegadoSincronizadas()) return false;
    if (!app.fotosReais.some(foto => foto.origem === 'legado')) return false;

    try {
        salvarDados();
        marcarFotosReaisLegadoSincronizadas();
        return true;
    } catch (erro) {
        console.warn('Não foi possível sincronizar o legado de fotos reais.', erro);
        return false;
    }
}

function prepararFotosReaisParaArmazenamentoLocal(fotos = [], opcoes = {}) {
    const incluirFotos = opcoes.incluirFotos !== false;
    return (fotos || []).map(foto => {
        if (!foto || typeof foto !== 'object') return foto;
        const copia = { ...foto };
        if (!incluirFotos && valorEhFotoBase64(copia.foto)) delete copia.foto;
        return copia;
    });
}

/* ==================== SALVAR DADOS NO CELULAR ====================
   Persiste dados em localStorage (sobrevive ao fechar a app) */

function clonarEstado(valor, fallback) {
    if (!valor || typeof valor !== 'object') return JSON.parse(JSON.stringify(fallback));
    return JSON.parse(JSON.stringify(valor));
}

function valorEhFotoBase64(valor) {
    return typeof valor === 'string' && /^data:image\//i.test(valor);
}

function prepararMapaParaArmazenamentoLocal(mapa = {}, opcoes = {}) {
    const incluirFotosHistorico = opcoes.incluirFotosHistorico !== false;

    return Object.fromEntries(Object.entries(mapa || {}).map(([id, item]) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return [id, item];

        const copia = { ...item };
        if (valorEhFotoBase64(copia.foto)) delete copia.foto;

        if (!incluirFotosHistorico && Array.isArray(copia.historicoEdicoes)) {
            copia.historicoEdicoes = copia.historicoEdicoes.map(edicao => {
                if (!edicao || typeof edicao !== 'object') return edicao;
                const copiaEdicao = { ...edicao };
                if (valorEhFotoBase64(copiaEdicao.fotoAntes)) copiaEdicao.fotoAntes = '';
                if (valorEhFotoBase64(copiaEdicao.foto_antes)) copiaEdicao.foto_antes = '';
                return copiaEdicao;
            });
        }

        return [id, copia];
    }));
}

function normalizarMapaFiltrosArrays(filtros, campos) {
    return Object.fromEntries(campos.map(campo => [
        campo,
        Array.isArray(filtros?.[campo]) ? filtros[campo].filter(Boolean) : [],
    ]));
}

function normalizarFiltrosHojeGrupos(filtrosGrupos) {
    return Object.fromEntries(GRUPOS_REGISTRO_PECAS.map(grupo => {
        const filtrosGrupo = filtrosGrupos?.[grupo.id] || {};
        return [grupo.id, {
            tipo: Array.isArray(filtrosGrupo.tipo) ? filtrosGrupo.tipo.filter(Boolean) : [],
            subtipo: Array.isArray(filtrosGrupo.subtipo) ? filtrosGrupo.subtipo.filter(Boolean) : [],
        }];
    }));
}

function carregarEstadoFiltros() {
    try {
        const estado = AppStorage.lerJSON(ESTADO_FILTROS_STORAGE_KEY, null);
        if (!estado) return;

        app.filtrosHome = normalizarMapaFiltrosArrays(estado.filtrosHome, CAMPOS_FILTROS_PECAS);
        app.filtrosHoje = normalizarMapaFiltrosArrays(estado.filtrosHoje, CAMPOS_FILTROS_GERAIS_HOJE);
        app.filtrosHojeGrupos = normalizarFiltrosHojeGrupos(estado.filtrosHojeGrupos);
        app.filtrosLooks = {
            ...normalizarMapaFiltrosArrays(estado.filtrosLooks, CAMPOS_FILTROS_LOOKS_MULTIPLOS),
            pecas: Array.isArray(estado.filtrosLooks?.pecas) ? estado.filtrosLooks.pecas.filter(Boolean) : [],
        };
        app.filtrosOcasioes = {
            tipo: Array.isArray(estado.filtrosOcasioes?.tipo) ? estado.filtrosOcasioes.tipo.filter(Boolean) : [],
            clima: Array.isArray(estado.filtrosOcasioes?.clima) ? estado.filtrosOcasioes.clima.filter(Boolean) : [],
            ocasiao: Array.isArray(estado.filtrosOcasioes?.ocasiao) ? estado.filtrosOcasioes.ocasiao.filter(Boolean) : [],
            lookId: estado.filtrosOcasioes?.lookId || '',
            eixoGrafico: estado.filtrosOcasioes?.eixoGrafico === 'ocasioes' ? 'ocasioes' : 'climas',
        };
        app.filtroHistoricoAtivo = estado.filtroHistoricoAtivo || app.filtroHistoricoAtivo;
        app.filtrosResumoHistorico = {
            categoria: estado.filtrosResumoHistorico?.categoria || '',
            utilizacao: estado.filtrosResumoHistorico?.utilizacao || '',
        };
        app.ordenacaoResumoHistorico = {
            campo: estado.ordenacaoResumoHistorico?.campo || 'periodo',
            direcao: estado.ordenacaoResumoHistorico?.direcao === 'asc' ? 'asc' : 'desc',
        };
        app.mesCalendarioHistorico = estado.mesCalendarioHistorico || app.mesCalendarioHistorico;
        app.filtrosSemUso = {
            tipo: estado.filtrosSemUso?.tipo || '',
            local: estado.filtrosSemUso?.local || '',
            situacao: estado.filtrosSemUso?.situacao || '',
            tempo: estado.filtrosSemUso?.tempo || '',
        };
        app.filtroPesquisaPecas = estado.filtroPesquisaPecas || '';
        app.filtroDataUsoPecas = {
            inicio: estado.filtroDataUsoPecas?.inicio || '',
            fim: estado.filtroDataUsoPecas?.fim || '',
        };
    } catch (erro) {
        console.warn('Filtros salvos invalidos. Mantendo filtros padrao.', erro);
    }
}

function salvarEstadoFiltros() {
    try {
        const pesquisa = document.getElementById('filtro-pesquisa')?.value ?? app.filtroPesquisaPecas ?? '';
        app.filtroPesquisaPecas = pesquisa;
        AppStorage.gravarJSON(ESTADO_FILTROS_STORAGE_KEY, {
            filtrosHome: clonarEstado(app.filtrosHome, {}),
            filtroPesquisaPecas: pesquisa,
            filtrosHoje: clonarEstado(app.filtrosHoje, {}),
            filtrosHojeGrupos: clonarEstado(app.filtrosHojeGrupos, {}),
            filtrosLooks: clonarEstado(app.filtrosLooks, {}),
            filtrosOcasioes: clonarEstado(app.filtrosOcasioes, {}),
            filtroHistoricoAtivo: clonarEstado(app.filtroHistoricoAtivo, null),
            filtrosResumoHistorico: clonarEstado(app.filtrosResumoHistorico, {}),
            ordenacaoResumoHistorico: clonarEstado(app.ordenacaoResumoHistorico, {}),
            mesCalendarioHistorico: app.mesCalendarioHistorico || '',
            filtrosSemUso: clonarEstado(app.filtrosSemUso, {}),
            filtroDataUsoPecas: clonarEstado(app.filtroDataUsoPecas, {}),
        });
    } catch (erro) {
        console.warn('Nao foi possivel salvar os filtros.', erro);
    }
}

function aplicarPesquisaPecasSalva() {
    const input = document.getElementById('filtro-pesquisa');
    const dataInicio = document.getElementById('pecas-data-uso-inicio');
    const dataFim = document.getElementById('pecas-data-uso-fim');
    if (input) input.value = app.filtroPesquisaPecas || '';
    if (dataInicio) dataInicio.value = app.filtroDataUsoPecas.inicio || '';
    if (dataFim) dataFim.value = app.filtroDataUsoPecas.fim || '';
    atualizarResumoDataUsoPecas();
    filtrarPecas();
}

function gravarDadosLocaisNoNavegador({ incluirLooks = true, incluirOcasioes = false, incluirFotosHistorico = true, incluirFotosReais = true } = {}) {
    const pecasPersonalizadasLocais = prepararMapaParaArmazenamentoLocal(
        compactarMapaPecasPersonalizadas(app.pecasPersonalizadas)
    );
    const looksFavoritosLocais = prepararMapaParaArmazenamentoLocal(app.looksFavoritos, { incluirFotosHistorico });
    const fotosReaisLocais = prepararFotosReaisParaArmazenamentoLocal(app.fotosReais, { incluirFotos: incluirFotosReais });

    // O snapshot guarda o estado completo (com fotos) no IndexedDB antes de
    // compactar o localStorage. A gravacao e assincrona e nunca bloqueia a UI.
    AppStorage.salvarSnapshot({
        historico: app.historico,
        looksFavoritos: app.looksFavoritos,
        pecasPersonalizadas: app.pecasPersonalizadas,
        fotosReais: app.fotosReais,
        ocasioesPersonalizadas: app.ocasioesPersonalizadas,
    });

    AppStorage.gravarJSON(AppStorage.CHAVES.historico, app.historico);
    if (incluirLooks) AppStorage.gravarJSON(AppStorage.CHAVES.looksFavoritos, looksFavoritosLocais);
    AppStorage.gravarJSON(AppStorage.CHAVES.pecasPersonalizadas, pecasPersonalizadasLocais);
    AppStorage.gravarJSON(AppStorage.CHAVES.fotosReais, fotosReaisLocais);
    if (incluirOcasioes) AppStorage.gravarJSON(AppStorage.CHAVES.ocasioesPersonalizadas, app.ocasioesPersonalizadas);
}

function salvarDados(opcoes = {}) {
    // localStorage.setItem() = salva um valor
    // JSON.stringify() = transforma objeto em texto
    const incluirLooks = opcoes.incluirLooks !== false;

    limparAgendamentosExpirados();
    app.mapaUsosLooksAtual = null;
    app.indiceLooksPorPecasAtual = null;

    try {
        gravarDadosLocaisNoNavegador({ incluirLooks });
    } catch (erro) {
        if (erro?.name === 'QuotaExceededError' || String(erro?.message || '').toLowerCase().includes('quota')) {
            try {
                gravarDadosLocaisNoNavegador({ incluirLooks, incluirFotosHistorico: false, incluirFotosReais: false });
                console.warn('Espaço local cheio. As fotos do histórico e as fotos reais foram mantidas apenas na nuvem.');
            } catch (erroCompacto) {
                throw new Error('Não foi possível salvar no armazenamento do navegador porque o espaço local está cheio. Tente sincronizar com a nuvem e limpar dados antigos do navegador.');
            }
        } else {
            throw erro;
        }
    }

    console.log('💾 Dados salvos!');
    agendarEnvioSupabase();
}

function normalizarDimensoesPeca(peca) {
    const detalhes = new Map((peca?.detalhes || []).map(item => [normalizarTexto(item.campo), item.valor]));
    const campos = {
        formalidade: ['formalidade'],
        tendencia: ['tendencia'],
        alocacao: ['alocacao'],
        conservacao: ['conservacao'],
        reposicao: ['repor', 'reposicao'],
    };
    Object.entries(campos).forEach(([campo, aliases]) => {
        if (valorVisivel(peca[campo])) return;
        peca[campo] = aliases.map(alias => detalhes.get(alias)).find(valorVisivel) || '';
    });
    if (!valorVisivel(peca.cor)) {
        peca.cor = (app.dimensoes?.cores_detalhe || []).find(item =>
            normalizarTexto(item.cor_detalhe) === normalizarTexto(peca.cor_detalhe)
        )?.cor || '';
    }
    return peca;
}

