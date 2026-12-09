/* ==================== MODULO: CORE ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

﻿/* ==================== OBJETO PRINCIPAL DA APP ====================
   Tudo sobre o estado da aplicação fica aqui. 
   É como um "banco de dados em memória" */

const CAMPOS_FILTROS_PECAS = ['tipo', 'funcao', 'subtipo', 'local', 'alocacao', 'situacao', 'conservacao', 'reposicao', 'utilizacao', 'formalidade', 'nivel_aquecimento', 'padronagem', 'modelagem', 'tom', 'cor_detalhe', 'cor', 'tendencia', 'info_fotos', 'combinacoes'];
const CAMPOS_FILTROS_LOOKS = ['lookId', 'pecas', 'categoria', 'indicador', 'local', 'situacao', 'utilizacao', 'cor', 'clima', 'htt', 'ocasiao', 'usos'];
const DIMENSAO_POR_CAMPO_PECA = {
    tipo: ['tipos_peca', 'tipo'],
    funcao: ['funcoes_peca', 'valor'],
    subtipo: ['tipos_subtipos_peca', 'subtipo'],
    padronagem: ['padronagens_peca', 'valor'],
    cor_detalhe: ['cores_detalhe', 'cor_detalhe'],
    cor: ['cores_peca', 'valor'],
    tom: ['tons_peca', 'valor'],
    nivel_aquecimento: ['aquecimentos_peca', 'valor'],
    formalidade: ['formalidades_peca', 'valor'],
    tendencia: ['tendencias_peca', 'valor'],
    utilizacao: ['utilizacoes_peca', 'valor'],
    local: ['locais', 'valor'],
    alocacao: ['alocacoes_peca', 'valor'],
    situacao: ['situacoes_peca', 'valor'],
    conservacao: ['conservacoes_peca', 'valor'],
    reposicao: ['reposicoes_peca', 'valor'],
};
const CAMPOS_FILTROS_GERAIS_HOJE = CAMPOS_FILTROS_PECAS.filter(campo => !['tipo', 'subtipo'].includes(campo));
const CAMPOS_FILTROS_LOOKS_MULTIPLOS = CAMPOS_FILTROS_LOOKS.filter(campo => campo !== 'pecas');
const TEMA_VISUAL_STORAGE_KEY = 'temaVisualGuardaRoupa';
const ESTADO_FILTROS_STORAGE_KEY = 'estadoFiltrosGuardaRoupa';
const TEMAS_VISUAIS = ['sistema', 'claro', 'escuro'];
const TIPO_REGISTRO_AGENDAMENTO = 'agendamento';
const MODAL_Z_INDEX_BASE = 200;
const MODAL_Z_INDEX_STEP = 40;
const CAMPOS_IMPORTADOS_PECA = [
    {
        prop: 'info_fotos',
        aliases: ['Info e fotos', 'Info/fotos', 'Info fotos', 'Fotos'],
    },
    {
        prop: 'combinacoes',
        aliases: ['Combinação', 'Combinacao', 'Combinações', 'Combinacoes'],
    },
    {
        prop: 'data_revisao',
        aliases: ['Data revisão', 'Data revisao'],
    },
    {
        prop: 'no_lugar_de',
        aliases: ['No lugar de', 'no lugar de'],
    },
    {
        prop: 'substituida_por',
        aliases: ['Substituída por', 'Substituida por', 'substituida por'],
    },
];
const GRUPOS_FICHA_PECA = [
    {
        classe: 'ficha-grupo-azul',
        campos: [
            { chave: 'id', label: 'ID', prop: 'id', sempre: true },
            { chave: 'data_atualizacao', label: 'Data de atualização', tipo: 'dataHoraAtualizacao' },
        ],
    },
    {
        classe: 'ficha-grupo-vermelho',
        campos: [
            { chave: 'tipo', label: 'Tipo', prop: 'tipo' },
            { chave: 'funcao', label: 'Função', prop: 'funcao' },
            { chave: 'subtipo', label: 'Subtipo', prop: 'subtipo' },
        ],
    },
    {
        classe: 'ficha-grupo-roxo',
        campos: [
            { chave: 'local', label: 'Local', prop: 'local' },
            { chave: 'alocacao', label: 'Alocação', prop: 'alocacao' },
        ],
    },
    {
        classe: 'ficha-grupo-verde',
        campos: [
            { chave: 'situacao', label: 'Situação', prop: 'situacao' },
            { chave: 'conservacao', label: 'Conservação', prop: 'conservacao' },
            { chave: 'repor', label: 'Repor', prop: 'reposicao', aliases: ['Repor', 'Reposição', 'Reposicao'] },
        ],
    },
    {
        classe: 'ficha-grupo-amarelo',
        campos: [
            { chave: 'utilizacao', label: 'Utilização', prop: 'utilizacao' },
            { chave: 'formalidade', label: 'Formalidade', prop: 'formalidade' },
            { chave: 'nivel_aquecimento', label: 'Nível de aquecimento', prop: 'nivel_aquecimento' },
        ],
    },
    {
        classe: 'ficha-grupo-verde-claro',
        campos: [
            { chave: 'padronagem', label: 'Padronagem', prop: 'padronagem' },
            { chave: 'modelagem', label: 'Modelagem', aliases: ['Modelagem'] },
            { chave: 'tom', label: 'Tom', prop: 'tom' },
            { chave: 'cor_detalhe', label: 'Cor detalhe', prop: 'cor_detalhe' },
            { chave: 'cor', label: 'Cor', prop: 'cor' },
            { chave: 'tendencia', label: 'Tendência', prop: 'tendencia' },
        ],
    },
    {
        classe: 'ficha-grupo-azul-claro',
        campos: [
            { chave: 'data_aquisicao', label: 'Data aquisição', aliases: ['Data aquisição', 'Data aquisicao'], tipo: 'data' },
            { chave: 'data_revisao', label: 'Data revisão', prop: 'data_revisao', aliases: ['Data revisão', 'Data revisao'], tipo: 'data' },
            { chave: 'data_descarte', label: 'Data descarte', aliases: ['Data descarte'], tipo: 'data' },
        ],
    },
    {
        classe: 'ficha-grupo-laranja',
        campos: [
            { chave: 'info_fotos', label: 'Info e fotos', prop: 'info_fotos', aliases: ['Info e fotos', 'Info/fotos', 'Info fotos', 'Fotos'] },
            { chave: 'combinacoes', label: 'Combinação', prop: 'combinacoes', aliases: ['Combinação', 'Combinacao', 'Combinações', 'Combinacoes'] },
        ],
    },
    {
        classe: 'ficha-grupo-rosa',
        campos: [
            { chave: 'marca', label: 'Marca', aliases: ['Marca'] },
            { chave: 'loja', label: 'Loja', aliases: ['Loja'] },
            { chave: 'tamanho', label: 'Tamanho', aliases: ['Tamanho'] },
            { chave: 'custo', label: 'Custo', aliases: ['Custo'], tipo: 'moeda' },
        ],
    },
    {
        classe: 'ficha-grupo-marrom',
        campos: [
            { chave: 'no_lugar_de', label: 'No lugar de', prop: 'no_lugar_de', aliases: ['No lugar de', 'no lugar de'] },
            { chave: 'substituida_por', label: 'Substituída por', prop: 'substituida_por', aliases: ['Substituída por', 'Substituida por', 'substituida por'] },
        ],
    },
];
const CAMPOS_PECA_PERSONALIZADA = [...new Set(GRUPOS_FICHA_PECA
    .flatMap(grupo => grupo.campos)
    .map(campo => campo.prop || campo.chave)
    .filter(campo => campo && !['id', 'data_atualizacao'].includes(campo)))];
const GRUPOS_REGISTRO_PECAS = [
    { id: 'blusas-inteiros', titulo: 'Blusas e inteiros', tipos: ['blusa', 'inteiro'] },
    { id: 'calcas', titulo: 'Calças', tipos: ['calça'] },
    { id: 'casacos', titulo: 'Casacos', tipos: ['casaco'] },
    { id: 'intimas-funcionais', titulo: 'Sutiãs, calcinhas, modeladores, tops e segunda pele', tipos: ['sutien', 'calcinha', 'modelador', 'top', 'segunda-pele'] },
    { id: 'pijamas', titulo: 'Pijamas', tipos: ['pijama'] },
    { id: 'meias', titulo: 'Meias', tipos: ['meia'] },
    { id: 'calcados', titulo: 'Calçados', tipos: ['calçado'] },
    { id: 'bijus', titulo: 'Bijus', tipos: ['biju'] },
    { id: 'acessorios', titulo: 'Bolsas, cintos, para a cabeça e para o pescoço', tipos: ['bolsa', 'cinto', 'pra cabeça', 'pro pescoço'] },
    { id: 'praia', titulo: 'Roupa de praia', tipos: ['roupa de praia'] },
];

const app = {
    // Dados carregados do JSON (nunca mudam)
    pecas: {},
    pecasBase: {},
    pecasPersonalizadas: {},
    looks: {},
    mapaOcasioesBase: {},
    ocasioesPersonalizadas: {},
    mapaOcasioes: {},
    climas: {},
    dimensoes: {},
    validacaoDimensoes: {},
    ocasioes: ['Trabalho', 'Casual', 'Festa', 'Treino', 'Casa', 'Sair'],

    // Dados do usuário (salvos em localStorage)
    historico: [],           // Lista de {data, pecas, lookId?}
    looksFavoritos: {},      // Meus próprios looks criados {id: {nome, pecas, ocasiao}}
    looksEmExibicao: [],
    limiteLooksExibidos: 0,
    timeoutFiltroPecasLooks: null,

    // Estado temporário (mudam conforme usuário interage)
    pecasSelecionadasHoje: [],
    looksSelecionadosHoje: [],
    pecasSelecionadasLookHistorico: {},
    diaCriacaoLookHistorico: null,
    fotoNovoLookHistorico: null,
    historicoLegadoLooks: {},
    fotosReais: [],
    fotosReaisLegado: [],
    pecasSelecionadasFotoReal: [],
    fotoRealTemporaria: null,
    fotoRealTelaOrigem: '',
    fotoRealDetalheId: null,
    filtroFotosReais: null,
    supabaseSuportaFotosReais: true,
    pecaEmDetalhes: null,
    mesCalendarioHistorico: null,
    mesCalendarioRegistro: null,
    filtroHistoricoAtivo: null,
    resumoHistoricoTipo: 'looks',
    filtrosResumoHistorico: { categoria: '', utilizacao: '' },
    ordenacaoResumoHistorico: { campo: 'periodo', direcao: 'desc' },
    registrosHistoricoPeriodo: [],
    importacaoHistoricoPendente: null,
    supabase: null,
    usuarioSupabase: null,
    sincronizando: false,
    ultimaSincronizacaoSupabase: null,
    supabaseSuportaPecas: true,
    supabaseSuportaOcasioes: true,
    forcarEnvioLocalSupabase: false,
    recuperandoSenhaSupabase: false,
    statusSupabaseAtual: '',
    
    // Filtros da página Home
    filtrosHome: Object.fromEntries(CAMPOS_FILTROS_PECAS.map(campo => [campo, []])),
    
    // Filtros da aba "Usar Hoje"
    filtrosHoje: Object.fromEntries(CAMPOS_FILTROS_GERAIS_HOJE.map(campo => [campo, []])),
    filtrosHojeGrupos: Object.fromEntries(GRUPOS_REGISTRO_PECAS.map(grupo => [grupo.id, { tipo: [], subtipo: [] }])),

    // Filtros da página Looks
    filtrosLooks: {
        ...Object.fromEntries(CAMPOS_FILTROS_LOOKS_MULTIPLOS.map(campo => [campo, []])),
        situacao: ['em uso'],
        pecas: [],
    },

    filtrosOcasioes: {
        tipo: [],
        clima: [],
        ocasiao: [],
        lookId: '',
        eixoGrafico: 'climas',
    },
    editandoOcasiao: false,
    looksOcasioesSelecionados: [],
    dropdownOcasioesAberto: null,

    // Filtros do card "Não uso há..." no histórico
    filtrosSemUso: {
        tipo: '',
        local: '',
        situacao: '',
        tempo: '',
    },
    filtroDataUsoPecas: {
        inicio: '',
        fim: '',
    },
    ordenacaoTabelaPecas: {
        campo: 'id',
        direcao: 'asc',
    },
    filtrosLooksPeca: {
        htt: 'todos',
        utilizacao: '',
        categoria: '',
        peca1: '',
        peca2: '',
        peca3: '',
    },
    looksPecaSelecionados: [],
};

/* ==================== INICIALIZAR A APP ====================
   Chamado quando a página carrega. É o "ponto de entrada" */

async function inicializar() {
    configurarTemaVisual();
    console.log('🚀 Inicializando aplicação...');

    // 1. Carregar dados do Excel (JSON)
    await carregarDadosJSON();

    // 2. Migrar/ler dados salvos no celular
    const migracao = AppStorage.migrar();
    if (migracao.migradas.length > 0) {
        console.log(`🔄 Dados locais migrados para o schema v${AppStorage.SCHEMA_VERSION}.`, migracao.migradas);
    }
    if (migracao.invalidas.length > 0) {
        console.warn('Dados locais inválidos foram preservados em backup e reiniciados.', migracao.invalidas);
    }
    await carregarDados();
    carregarEstadoFiltros();
    if (!historicoLegadoJaImportado()) {
        await carregarHistoricoLegadoLooks();
        aplicarHistoricoLegadoLooks();
    }
    if (!fotosReaisLegadoSincronizadas() || !app.fotosReais.some(foto => foto.origem === 'legado')) {
        await carregarFotosReaisLegado();
        mesclarFotosReaisLegadoNoApp();
    }

    // 3. Montar a interface
    preencherFiltrosHome();
    renderGaleriaFiltrada();
    aplicarPesquisaPecasSalva();
    preencherSelectLooks();
    preencherFiltrosOcasiao();
    renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
    preencherFiltrosHoje();
    configurarEventosRegistro();
    configurarEventosHistorico();
    inicializarPaginaOcasioes();
    await inicializarSupabase();
    atualizarDataHoje();

    console.log('✅ App inicializada!');
}

/* ==================== FUNÇÃO HELPER: OBTER CAMINHO DA FOTO ====================
   Carrega imagens em formato WebP */

function configurarTemaVisual() {
    const temaSalvo = obterTemaVisualSalvo();
    aplicarTemaVisual(temaSalvo, { salvar: false });
    atualizarBotaoTemaVisual(temaSalvo);
}

function obterTemaVisualSalvo() {
    try {
        const tema = localStorage.getItem(TEMA_VISUAL_STORAGE_KEY) || 'sistema';
        return TEMAS_VISUAIS.includes(tema) ? tema : 'sistema';
    } catch (erro) {
        return 'sistema';
    }
}

function aplicarTemaVisual(tema, opcoes = {}) {
    const temaValido = TEMAS_VISUAIS.includes(tema) ? tema : 'sistema';

    if (temaValido === 'claro') {
        document.documentElement.dataset.theme = 'light';
    } else if (temaValido === 'escuro') {
        document.documentElement.dataset.theme = 'dark';
    } else {
        document.documentElement.removeAttribute('data-theme');
    }

    if (opcoes.salvar !== false) {
        try {
            localStorage.setItem(TEMA_VISUAL_STORAGE_KEY, temaValido);
        } catch (erro) {
            console.warn('Nao foi possivel salvar o tema visual.', erro);
        }
    }

    atualizarBotaoTemaVisual(temaValido);
}

function alternarTemaVisual() {
    const temaAtual = obterTemaVisualSalvo();
    const indiceAtual = TEMAS_VISUAIS.indexOf(temaAtual);
    const proximoTema = TEMAS_VISUAIS[(indiceAtual + 1) % TEMAS_VISUAIS.length];
    aplicarTemaVisual(proximoTema);
}

function atualizarBotaoTemaVisual(tema) {
    const botao = document.getElementById('botao-tema');
    if (!botao) return;

    const labels = {
        sistema: 'Sistema',
        claro: 'Claro',
        escuro: 'Escuro',
    };
    const label = labels[tema] || labels.sistema;

    botao.textContent = `Tema: ${label}`;
    botao.title = 'Alternar tema: sistema, claro ou escuro';
    botao.setAttribute('aria-label', `Tema atual: ${label}. Clique para alternar.`);
}

function getCaminhoFoto(id) {
    if (app.pecas?.[id]?.foto) return app.pecas[id].foto;
    return `fotos/${id}.webp`;
}

function getCaminhoFotoLook(id) {
    const look = obterLookPorId(id);
    if (look?.foto) return look.foto;

    const prefixo = String(id || '').replace(/\d+$/, '');
    return `fotos/${prefixo}/${id}.webp`;
}

function obterLookPorId(id) {
    return app.looksFavoritos[id] || app.looks[id] || null;
}

function escapeHtml(valor) {
    return AppUtils.escapeHtml(valor);
}

function escapeJsString(valor) {
    return AppUtils.escapeJsString(valor);
}

function valorVisivel(valor) {
    return AppUtils.valorVisivel(valor);
}

function formatarLabelCampo(campo) {
    return String(campo || '')
        .replace(/_/g, ' ')
        .split(' ')
        .map(palavra => palavra ? palavra[0].toUpperCase() + palavra.slice(1).toLowerCase() : '')
        .join(' ');
}

function imagemFallback() {
    return 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect fill=%22%23f1f5f9%22 width=%22100%22 height=%22100%22/><text x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 dy=%22.3em%22 fill=%22%2394a3b8%22>sem foto</text></svg>';
}

function tratarErroImagem(evento) {
    const imagem = evento.target;
    if (!(imagem instanceof HTMLImageElement)) return;

    if (imagem.hasAttribute('data-img-hide-on-error')) {
        imagem.removeAttribute('data-img-hide-on-error');
        imagem.style.display = 'none';
        return;
    }

    const modo = imagem.dataset.imgFallback;
    if (!modo) return;

    if (modo === 'fixed') {
        imagem.removeAttribute('data-img-fallback');
        if (imagem.src !== imagemFallback()) imagem.src = imagemFallback();
        return;
    }

    if (modo !== 'auto') return;

    const extensoes = (imagem.dataset.imgExtensoes || 'jpg,png')
        .split(',')
        .map(extensao => extensao.trim())
        .filter(Boolean);
    const urlSemQuery = imagem.src.replace(/[?#].*$/, '');
    const extensaoAtual = (urlSemQuery.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
    const base = urlSemQuery.replace(/\.[^.]+$/, '');
    let indice = Number(imagem.dataset.imgFallbackIndex || 0);

    while (indice < extensoes.length && extensoes[indice].toLowerCase() === extensaoAtual) indice++;

    if (indice < extensoes.length) {
        imagem.dataset.imgFallbackIndex = String(indice + 1);
        imagem.src = `${base}.${extensoes[indice]}`;
        return;
    }

    imagem.removeAttribute('data-img-fallback');
    imagem.removeAttribute('data-img-fallback-index');
    imagem.src = imagemFallback();
}

document.addEventListener('error', tratarErroImagem, true);

function criarImagem(src, alt, classe = '', opcoes = {}) {
    const loading = opcoes.loading || 'lazy';
    const fetchPriority = opcoes.fetchPriority ? ` fetchpriority="${escapeHtml(opcoes.fetchPriority)}"` : '';
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="${escapeHtml(classe)}" loading="${escapeHtml(loading)}" decoding="async"${fetchPriority} data-img-fallback="auto">`;
}

function atualizarFotoModalPeca(src) {
    const imagem = document.getElementById('foto-modal');
    if (!imagem) return;
    imagem.onerror = () => {
        imagem.onerror = null;
        imagem.src = imagemFallback();
    };
    imagem.src = src || imagemFallback();
}

function obterDetalhePeca(peca, campo) {
    return (peca.detalhes || []).find(item => String(item.campo || '').toLowerCase() === campo.toLowerCase())?.valor || '';
}

function obterValorCampoPeca(peca, campo) {
    if (valorVisivel(peca?.[campo])) return peca[campo];

    // Alguns registros personalizados antigos gravaram campos vazios por cima
    // da base. Nesses casos, a ficha e a tabela devem continuar mostrando o
    // valor original do catálogo em vez de "-".
    const base = app.pecasBase?.[peca?.id];
    if (valorVisivel(base?.[campo])) return base[campo];

    return '';
}

function formatarValorCampoFichaPeca(valor, tipo) {
    if (!valorVisivel(valor)) return '';
    if (tipo === 'dataHoraAtualizacao') return formatarDataHoraFicha(valor);
    if (tipo === 'data') return formatarDataBR(valor);
    if (tipo === 'moeda') return AppUtils.formatarMoeda(valor) || String(valor);
    return valor;
}

function obterValorCampoFichaPeca(peca, campo, dataAtualizacao) {
    if (campo.tipo === 'dataHoraAtualizacao') return dataAtualizacao || '';

    const aliases = campo.aliases || [campo.label];
    const valorAtual = peca?.[campo.prop]
        || obterCampoPorNomes(peca, aliases)
        || obterCampoPorNomes(detalhesParaObjeto(peca?.detalhes), aliases)
        || '';
    if (valorVisivel(valorAtual)) return valorAtual;

    const base = app.pecasBase?.[peca?.id];
    if (!base) return '';

    return base?.[campo.prop]
        || obterCampoPorNomes(base, aliases)
        || obterCampoPorNomes(detalhesParaObjeto(base?.detalhes), aliases)
        || '';
}

function criarCampoFichaHtml(label, valor, classeGrupo = '') {
    return `
        <div class="campo-card-peca ${classeGrupo}">
            <span>${escapeHtml(label)}</span>
            <strong>${escapeHtml(valor)}</strong>
        </div>
    `;
}

function obterClasseGrupoFichaPecaPorLabel(label) {
    const labelNormalizado = normalizarTexto(label);
    const grupo = GRUPOS_FICHA_PECA.find(item =>
        item.campos.some(campo =>
            normalizarTexto(campo.label) === labelNormalizado
            || normalizarTexto(campo.prop) === labelNormalizado
            || (campo.aliases || []).some(alias => normalizarTexto(alias) === labelNormalizado)
        )
    );
    return grupo?.classe || 'ficha-grupo-outros';
}

function obterDefinicoesCamposEdicaoPeca() {
    const camposEditaveis = new Map([
        ['tipo', { campo: 'tipo', label: 'Tipo', obrigatorio: true }],
        ['funcao', { campo: 'funcao', label: 'Função' }],
        ['subtipo', { campo: 'subtipo', label: 'Subtipo' }],
        ['local', { campo: 'local', label: 'Local' }],
        ['alocacao', { campo: 'alocacao', label: 'Alocação' }],
        ['situacao', { campo: 'situacao', label: 'Situação' }],
        ['conservacao', { campo: 'conservacao', label: 'Conservação' }],
        ['reposicao', { campo: 'reposicao', label: 'Reposição' }],
        ['utilizacao', { campo: 'utilizacao', label: 'Utilização' }],
        ['formalidade', { campo: 'formalidade', label: 'Formalidade' }],
        ['nivel_aquecimento', { campo: 'nivel_aquecimento', label: 'Nível de aquecimento' }],
        ['padronagem', { campo: 'padronagem', label: 'Padronagem' }],
        ['tom', { campo: 'tom', label: 'Tom' }],
        ['cor_detalhe', { campo: 'cor_detalhe', label: 'Cor detalhe' }],
        ['cor', { campo: 'cor', label: 'Cor' }],
        ['tendencia', { campo: 'tendencia', label: 'Tendência' }],
    ]);

    return GRUPOS_FICHA_PECA
        .flatMap(grupo => grupo.campos
            .filter(campoGrupo => !['id', 'data_atualizacao'].includes(campoGrupo.chave))
            .map(campoGrupo => {
                const campoEditavel = camposEditaveis.get(campoGrupo.chave) || camposEditaveis.get(campoGrupo.prop);
                if (campoEditavel) {
                    return {
                        ...campoEditavel,
                        tipoEdicao: 'campo',
                        classe: grupo.classe,
                    };
                }

                return {
                    campo: campoGrupo.aliases?.[0] || campoGrupo.label,
                    label: campoGrupo.label,
                    prop: campoGrupo.prop,
                    aliases: campoGrupo.aliases || [],
                    tipo: campoGrupo.tipo,
                    tipoEdicao: 'detalhe',
                    classe: grupo.classe,
                };
            }));
}

function criarCamposPecaHtml(peca, compacto = false, dataAtualizacao = obterDataAtualizacaoPeca(peca)) {
    const camposUsados = new Set();
    const camposOrdenados = [];

    GRUPOS_FICHA_PECA.forEach(grupo => {
        grupo.campos.forEach(campo => {
            camposUsados.add(normalizarTexto(campo.label));
            (campo.aliases || []).forEach(alias => camposUsados.add(normalizarTexto(alias)));

            const valor = formatarValorCampoFichaPeca(
                obterValorCampoFichaPeca(peca, campo, dataAtualizacao),
                campo.tipo
            );

            camposOrdenados.push([campo.label, valor || '-', grupo.classe]);
        });
    });

    const ultimoUsoPeca = obterUltimoUsoPorPeca()[peca.id];
    const totalUsosPeca = obterTotalUsosPorPeca()[peca.id] || 0;
    camposOrdenados.push(
        ['Último uso', ultimoUsoPeca ? formatarDataBR(formatarDataInput(ultimoUsoPeca)) : '-', 'ficha-grupo-azul'],
        ['Total de usos', `${totalUsosPeca} ${totalUsosPeca === 1 ? 'uso' : 'usos'}`, 'ficha-grupo-azul']
    );

    const extras = (peca.detalhes || [])
        .filter(item => valorVisivel(item?.campo) || valorVisivel(item?.valor))
        .filter(item => !camposUsados.has(normalizarTexto(item?.campo)))
        .map(item => {
            const tipo = normalizarTexto(item.campo) === 'custo' ? 'moeda' : '';
            return [formatarLabelCampo(item.campo), formatarValorCampoFichaPeca(item.valor, tipo) || '-', 'ficha-grupo-outros'];
        });

    const campos = [...camposOrdenados, ...extras];
    const limite = compacto ? 6 : campos.length;

    return campos.slice(0, limite)
        .map(([label, valor, classeGrupo]) => criarCampoFichaHtml(label, valor, classeGrupo))
        .join('');
}

function normalizarListaPeca(valor) {
    if (!valor) return [];
    return Array.isArray(valor) ? valor : [valor];
}

function criarMiniaturaPeca(item, opcoes = {}) {
    const id = item.id || item.codigo || '';
    const descricao = item.descricao || item.grupo || id;
    const foto = opcoes.foto || item.foto || (app.pecas[id] ? getCaminhoFoto(id) : '');
    const conteudo = foto
        ? criarImagem(foto, descricao)
        : `<span class="miniatura-sem-foto">${escapeHtml(id || 'sem foto')}</span>`;

    return `
        <span class="miniatura-peca ${opcoes.classe || ''}" title="${escapeHtml(descricao)}">
            ${conteudo}
            <small>${escapeHtml(opcoes.mostrarDescricao ? descricao : id)}</small>
        </span>
    `;
}

function criarAcessoriosHtml(peca) {
    const acessorios = normalizarListaPeca(peca.acessorios);
    if (!acessorios.length) return '';

    return `
        <div class="bloco-card-peca">
            <h4>Acessórios</h4>
            <div class="miniaturas-peca">
                ${acessorios.map(item => criarMiniaturaPeca(item)).join('')}
            </div>
        </div>
    `;
}

function criarRestricoesHtml(peca) {
    const restricoes = normalizarListaPeca(peca.combinacoes_nao_permitidas);
    if (!restricoes.length) return '';

    return `
        <div class="bloco-card-peca">
            <h4>Não combinar</h4>
            <div class="miniaturas-peca miniaturas-restricoes">
                ${restricoes.map(item => criarMiniaturaPeca(item, {
                    foto: `fotos/combinacoes/${item.codigo}.webp`,
                    mostrarDescricao: true,
                })).join('')}
            </div>
        </div>
    `;
}

function criarCardPeca(peca, indice = 0) {
    const card = document.createElement('div');
    card.className = 'card-peca';
    const textoBusca = obterTextoBuscaPeca(peca);
    const imagemPrioritaria = indice < 9;

    card.dataset.textoBusca = textoBusca.toLowerCase();
    card.innerHTML = `
        ${criarImagem(getCaminhoFoto(peca.id), peca.tipo || peca.id, 'foto-card-peca', {
            loading: imagemPrioritaria ? 'eager' : 'lazy',
            fetchPriority: imagemPrioritaria ? 'high' : 'low',
        })}
        <div class="card-peca-corpo">
            <div class="card-peca-titulo">
                <strong>${escapeHtml(peca.id)}</strong>
            </div>
        </div>
    `;
    card.onclick = () => abrirDetalhsPeca(peca.id);
    return card;
}

function obterTextoBuscaPeca(peca) {
    return [
        peca.id,
        peca.tipo,
        peca.funcao,
        peca.subtipo,
        peca.padronagem,
        peca.cor_detalhe,
        peca.cor,
        peca.tom,
        peca.nivel_aquecimento,
        peca.utilizacao,
        peca.local,
        peca.situacao,
        obterInfoFotosPeca(peca),
        obterCombinacoesPeca(peca),
        ...(peca.detalhes || []).flatMap(item => [item.campo, item.valor]),
        ...(peca.acessorios || []).flatMap(item => [item.grupo, item.id]),
        ...(peca.combinacoes_nao_permitidas || []).flatMap(item => [item.codigo, item.descricao]),
    ].filter(valorVisivel).join(' ');
}

function obterDataCriacaoLook(look) {
    return look?.basicos?.['Data criação'] || look?.dataCriacao || look?.data_criacao || '';
}

function formatarDataLook(valor) {
    if (!valor) return 'sem data';
    return /^\d{4}-\d{2}-\d{2}/.test(valor) ? formatarDataBR(valor) : valor;
}

function obterLooksCompativeis(pecasSelecionadas, opcoes = {}) {
    const selecionadas = [...new Set((pecasSelecionadas || []).filter(Boolean))];
    if (selecionadas.length === 0) return [];
    const selecionadasSet = new Set(selecionadas);
    const pecasInteirasSelecionadas = selecionadas.filter(id => ehPecaInteiraParaRegistro(id));
    const pecasInteirasSet = new Set(pecasInteirasSelecionadas);

    return obterTodosLooks()
        .filter(look => opcoes.incluirExcluidos || !ehLookExcluido(look))
        .map(look => ({
            ...look,
            pecasCompativeis: (look.pecas || []).filter(id => selecionadasSet.has(id)),
            pecasInteirasCompativeis: (look.pecas || []).filter(id => pecasInteirasSet.has(id)),
        }))
        .filter(look => look.pecasCompativeis.length >= 2 || look.pecasInteirasCompativeis.length > 0)
        .sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'pt-BR', { numeric: true }));
}

function ehLookExcluido(look) {
    return normalizarTexto(look?.situacao || look?.basicos?.['situação'] || look?.basicos?.situacao) === 'excluido';
}

function ehPecaInteiraParaRegistro(id) {
    return ['pijama', 'inteiro', 'inteiros'].includes(normalizarTexto(app.pecas[id]?.tipo));
}

function obterTiposPecasInteirasCompativeis(look) {
    return [...new Set((look.pecasInteirasCompativeis || [])
        .map(id => normalizarTexto(app.pecas[id]?.tipo))
        .filter(Boolean))];
}

function formatarNomeFiltro(campo) {
    const nomes = {
        tipo: 'Tipo',
        funcao: 'Função',
        subtipo: 'Subtipo',
        padronagem: 'Padronagem',
        tom: 'Tom',
        cor_detalhe: 'Cor detalhe',
        info_fotos: 'Info e fotos',
        combinacoes: 'Combinação',
        modelagem: 'Modelagem',
        nivel_aquecimento: 'Aquecimento',
        situacao: 'Situação',
        utilizacao: 'Utilização',
        cor: 'Cor',
        indicador: 'Tipo',
        clima: 'Clima',
        local: 'Local',
        htt: 'HTT',
        ocasiao: 'Ocasião',
        usos: 'Número de usos'
    };
    if (nomes[campo]) return nomes[campo];
    return campo.toUpperCase().replace('_', ' ');
}

function criarFiltroMultiplo(container, campo, valores, selecionados, aoAlterar, opcoesFiltro = {}) {
    const filtro = document.createElement('div');
    filtro.className = ['filtro-multiplo', opcoesFiltro.classeGrupo || obterClasseGrupoFiltroPeca(campo)].filter(Boolean).join(' ');

    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'filtro-multiplo-toggle';
    botao.innerHTML = `
        <span class="filtro-multiplo-label">${formatarNomeFiltro(campo)}</span>
        <span class="filtro-multiplo-contador"></span>
        <span class="filtro-multiplo-seta">v</span>
    `;

    const opcoes = document.createElement('div');
    opcoes.className = 'filtro-multiplo-opcoes';

    const cabecalho = document.createElement('div');
    cabecalho.className = 'filtro-multiplo-cabecalho';
    cabecalho.innerHTML = `
        <strong>${formatarNomeFiltro(campo)}</strong>
        <button type="button" class="filtro-multiplo-fechar" aria-label="Fechar filtro">x</button>
    `;
    cabecalho.querySelector('button').addEventListener('click', event => {
        event.stopPropagation();
        filtro.classList.remove('aberto');
    });
    opcoes.appendChild(cabecalho);

    const linhaSelecionarTodos = document.createElement('label');
    linhaSelecionarTodos.className = 'filtro-selecionar-todos';
    const checkboxSelecionarTodos = document.createElement('input');
    checkboxSelecionarTodos.type = 'checkbox';
    checkboxSelecionarTodos.checked = valores.length > 0 && selecionados.length === valores.length;
    const textoSelecionarTodos = document.createElement('span');
    textoSelecionarTodos.textContent = 'Selecionar todos';
    linhaSelecionarTodos.appendChild(checkboxSelecionarTodos);
    linhaSelecionarTodos.appendChild(textoSelecionarTodos);
    opcoes.appendChild(linhaSelecionarTodos);

    const atualizarResumo = () => {
        const total = opcoes.querySelectorAll('.filtro-chip input:checked').length;
        const contador = botao.querySelector('.filtro-multiplo-contador');
        contador.textContent = total > 0 ? total : '';
        filtro.classList.toggle('tem-selecao', total > 0);
        checkboxSelecionarTodos.checked = valores.length > 0 && total === valores.length;
    };

    checkboxSelecionarTodos.addEventListener('change', () => {
        const selecionar = checkboxSelecionarTodos.checked;
        opcoes.querySelectorAll('.filtro-chip input').forEach(checkbox => {
            checkbox.checked = selecionar;
            checkbox.closest('.filtro-chip')?.classList.toggle('selecionado', selecionar);
        });
        atualizarResumo();
        aoAlterar(selecionar ? [...valores] : []);
    });

    botao.addEventListener('click', () => {
        const estavaAberto = filtro.classList.contains('aberto');
        document.querySelectorAll('.filtro-multiplo.aberto').forEach(item => {
            item.classList.remove('aberto');
        });
        filtro.classList.toggle('aberto', !estavaAberto);
    });

    const valoresOrdenados = campo === 'usos'
        ? [...valores].sort((a, b) => Number(a) - Number(b))
        : [...valores];

    valoresOrdenados.forEach(valor => {
        const label = document.createElement('label');
        label.className = 'filtro-chip';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = valor;
        checkbox.checked = selecionados.includes(valor);
        label.classList.toggle('selecionado', checkbox.checked);

        checkbox.addEventListener('change', () => {
            const novosValores = [...opcoes.querySelectorAll('input:checked')].map(input => input.value);
            label.classList.toggle('selecionado', checkbox.checked);
            atualizarResumo();
            aoAlterar(novosValores);
        });

        label.appendChild(checkbox);
        const marcador = document.createElement('span');
        marcador.className = 'filtro-chip-marcador';
        const texto = document.createElement('span');
        texto.className = 'filtro-chip-texto';
        const textoExibido = campo === 'usos' ? formatarOpcaoUsosFiltro(valor) : corrigirTextoMojibake(valor);
        texto.textContent = textoExibido.charAt(0).toUpperCase() + textoExibido.slice(1);
        label.appendChild(marcador);
        label.appendChild(texto);
        opcoes.appendChild(label);
    });

    filtro.appendChild(botao);
    filtro.appendChild(opcoes);
    container.appendChild(filtro);
    atualizarResumo();
    return filtro;
}

function obterClasseGrupoFiltroPeca(campo) {
    if (campo === 'cor') return 'ficha-grupo-verde-claro';
    if (campo === 'modelagem') return 'ficha-grupo-verde-claro';
    if (campo === 'info_fotos' || campo === 'combinacoes') return 'ficha-grupo-laranja';
    return obterClasseGrupoFichaPecaPorLabel(campo);
}

function obterClasseGrupoFiltroLook(campo) {
    return {
        pecas: 'ficha-grupo-laranja',
        categoria: 'ficha-grupo-vermelho',
        indicador: 'ficha-grupo-vermelho',
        local: 'ficha-grupo-roxo',
        situacao: 'ficha-grupo-verde',
        utilizacao: 'ficha-grupo-amarelo',
        cor: 'ficha-grupo-verde-claro',
        clima: 'ficha-grupo-amarelo',
        htt: 'ficha-grupo-rosa',
        ocasiao: 'ficha-grupo-azul-claro',
    }[campo] || 'ficha-grupo-outros';
}

document.addEventListener('click', evento => {
    const botaoEditarLoteLooks = evento.target.closest('[data-editar-lote-looks]');
    if (botaoEditarLoteLooks) {
        evento.preventDefault();
        abrirEdicaoLoteLooksPeca();
        return;
    }

    if (!evento.target.closest('.filtro-multiplo')) {
        document.querySelectorAll('.filtro-multiplo.aberto').forEach(item => {
            item.classList.remove('aberto');
        });
    }
    if (!evento.target.closest('.ocasioes-dropdown-multiplo')) {
        app.dropdownOcasioesAberto = null;
        document.querySelectorAll('.ocasioes-dropdown-multiplo.aberto').forEach(item => {
            item.classList.remove('aberto');
            item.querySelector('.ocasioes-dropdown-toggle')?.setAttribute('aria-expanded', 'false');
        });
    }

    if (!evento.target.closest('.looks-peca-filtro') && typeof fecharFiltrosPecaAbertos === 'function') {
        fecharFiltrosPecaAbertos();
    }

    if (evento.target?.id === 'overlay-confirmacao') {
        fecharConfirmacao(false);
        return;
    }

    const modal = evento.target.closest?.('.modal');
    if (modal && evento.target === modal && modal === obterModalTopoAberto()) {
        fecharModalPeloElemento(modal);
    }
});

document.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape') return;

    if (fecharConfirmacao(false)) return;

    const painelSupabase = document.getElementById('supabase-global-panel');
    if (painelSupabase && painelSupabase.style.display !== 'none'
        && typeof fecharPainelSupabase === 'function') {
        fecharPainelSupabase();
        return;
    }

    if (typeof fecharFiltrosPecaAbertos === 'function' && fecharFiltrosPecaAbertos()) return;

    const modal = obterModalTopoAberto();
    if (modal) fecharModalPeloElemento(modal);
});

function pecaPassaNosFiltros(peca, filtros) {
    for (let campo in filtros) {
        const valores = filtros[campo];

        const corresponde = Array.isArray(valores) && valores.some(valor =>
            normalizarTexto(valor) === normalizarTexto(peca[campo])
        );
        if (Array.isArray(valores) && valores.length > 0 && !corresponde) {
            return false;
        }
    }

    return true;
}

/* ==================== MODAIS: ESC E CLIQUE NO FUNDO ==================== */

function obterModalTopoAberto() {
    const abertos = [...document.querySelectorAll('.modal')]
        .filter(modal => modal.style.display !== 'none');

    return abertos
        .sort((a, b) => {
            const zA = Number(a.style.zIndex) || MODAL_Z_INDEX_BASE;
            const zB = Number(b.style.zIndex) || MODAL_Z_INDEX_BASE;
            return zA - zB;
        })
        .pop() || null;
}

function fecharModalPeloElemento(modal) {
    if (!modal) return;

    const acoes = {
        'modal-peca': () => fecharModalEspecifico(modal),
        'modal-looks-peca': () => fecharModalLooksPeca(),
        'modal-edicao-lote-looks': () => fecharModalEdicaoLoteLooks(),
        'modal-edicao-lote-ocasioes': () => fecharModalEdicaoLoteLooksOcasioes(),
        'modal-look-detalhes': () => fecharModalLookDetalhes(),
        'modal-datas-uso-look': () => fecharModalDatasUsoLook(),
        'modal-dia-registro': () => fecharModalDiaRegistro(),
        'modal-conflitos-historico': () => cancelarImportacaoHistoricoComConflitos(),
        'modal-criar-look-historico': () => fecharModalEspecifico(modal),
        'modal-fotos-reais': () => fecharGaleriaFotosReais(),
        'modal-nova-foto-real': () => fecharNovaFotoReal(),
        'modal-foto-real-detalhe': () => fecharDetalheFotoReal(),
        'modal-montar-foto': () => fecharMontadorFotoLook(),
    };

    (acoes[modal.id] || (() => fecharModalEspecifico(modal)))();
}

/* ==================== AVISOS (TOASTS) ==================== */

const AVISO_DURACAO_MS = 4200;

function avisar(mensagem, tipo = 'info') {
    const container = document.getElementById('avisos-container');
    if (!container) return;

    const aviso = document.createElement('div');
    aviso.className = `aviso aviso-${tipo}`;

    const texto = document.createElement('span');
    texto.className = 'aviso-texto';
    texto.textContent = mensagem;

    const fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'aviso-fechar';
    fechar.setAttribute('aria-label', 'Fechar aviso');
    fechar.textContent = 'x';
    fechar.addEventListener('click', () => removerAviso(aviso));

    aviso.appendChild(texto);
    aviso.appendChild(fechar);
    container.appendChild(aviso);

    const duracao = Math.min(12000, Math.max(AVISO_DURACAO_MS, String(mensagem).length * 55));
    setTimeout(() => removerAviso(aviso), duracao);
}

function removerAviso(aviso) {
    if (!aviso?.isConnected) return;

    aviso.classList.add('aviso-saindo');
    setTimeout(() => aviso.remove(), 180);
}

/* ==================== CONFIRMACAO INTERNA ==================== */

let resolverConfirmacaoAtual = null;
let focoAntesDaConfirmacao = null;
let overflowAntesDaConfirmacao = '';

function confirmar(mensagem, opcoes = {}) {
    const overlay = document.getElementById('overlay-confirmacao');
    if (!overlay) return Promise.resolve(window.confirm(mensagem));

    if (resolverConfirmacaoAtual) {
        fecharConfirmacao(false);
    }

    document.getElementById('confirmacao-mensagem').textContent = mensagem;
    document.getElementById('confirmacao-ok').textContent = opcoes.textoConfirmar || 'Confirmar';
    document.getElementById('confirmacao-cancelar').textContent = opcoes.textoCancelar || 'Cancelar';

    focoAntesDaConfirmacao = document.activeElement;
    overflowAntesDaConfirmacao = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    overlay.style.display = 'flex';

    return new Promise(resolve => {
        resolverConfirmacaoAtual = resolve;
        document.getElementById('confirmacao-ok').focus();
    });
}

function fecharConfirmacao(resultado) {
    const overlay = document.getElementById('overlay-confirmacao');
    if (!overlay || overlay.style.display === 'none') return false;

    overlay.style.display = 'none';
    document.body.style.overflow = overflowAntesDaConfirmacao;
    overflowAntesDaConfirmacao = '';

    const resolver = resolverConfirmacaoAtual;
    resolverConfirmacaoAtual = null;

    if (focoAntesDaConfirmacao && typeof focoAntesDaConfirmacao.focus === 'function') {
        focoAntesDaConfirmacao.focus();
    }
    focoAntesDaConfirmacao = null;

    if (resolver) resolver(Boolean(resultado));
    return true;
}

document.getElementById('confirmacao-ok')?.addEventListener('click', () => fecharConfirmacao(true));
document.getElementById('confirmacao-cancelar')?.addEventListener('click', () => fecharConfirmacao(false));

