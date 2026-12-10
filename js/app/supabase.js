/* ==================== MODULO: SUPABASE ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

/* ==================== IMPORTAR HISTÓRICO ====================
   Lê arquivos .xlsm, .xlsx, .csv ou .json e mescla com os registros já salvos */

function supabaseConfigurado() {
    const config = window.SUPABASE_CONFIG || {};
    return Boolean(config.url && config.anonKey && window.supabase?.createClient);
}

async function inicializarSupabase() {
    configurarEventosSupabase();

    if (!supabaseConfigurado()) {
        atualizarStatusSupabase('Configure js/supabase-config.js para ativar a sincronização.');
        atualizarUISupabase(null);
        return false;
    }

    const config = window.SUPABASE_CONFIG;

    // O link de recuperação chega com os tokens no hash da URL. O cliente Supabase
    // consome esses tokens sozinho e cria uma sessão válida. Precisamos detectar o
    // fluxo de recuperação ANTES de o cliente processar a URL; senão o app abre
    // como se a pessoa tivesse feito login normal.
    if (urlIndicaRecuperacaoSenha() || recuperacaoSenhaPendente()) {
        app.recuperandoSenhaSupabase = true;
        marcarRecuperacaoSenhaPendente(true);
    }

    app.supabase = window.supabase.createClient(config.url, config.anonKey);

    // Registrar o listener antes de getSession(): o evento PASSWORD_RECOVERY é
    // disparado durante a inicialização do cliente e se perde se o listener for
    // adicionado depois.
    app.supabase.auth.onAuthStateChange(async (event, session) => {
        app.usuarioSupabase = session?.user || null;
        if (event === 'PASSWORD_RECOVERY') {
            app.recuperandoSenhaSupabase = true;
            marcarRecuperacaoSenhaPendente(true);
            atualizarStatusSupabase('Link de recuperação validado. Digite sua nova senha.', 'sucesso');
        }
        atualizarUISupabase(app.usuarioSupabase);
        if (app.usuarioSupabase && !app.recuperandoSenhaSupabase) {
            const baixou = await baixarDadosSupabase({ silencioso: true });
            if (baixou && !historicoLegadoJaImportado()) {
                const importou = finalizarMigracaoHistoricoLegado();
                if (importou) atualizarTelasAposSync();
            }
            if (baixou) finalizarSincronizacaoFotosReaisLegado();
            if (baixou && app.supabaseSuportaPecas && app.supabaseSuportaOcasioes) {
                atualizarStatusSupabase('Conta conectada e dados atualizados.', 'sucesso');
            } else if (baixou) {
                atualizarStatusSupabase('Conta conectada, mas falta atualizar o schema para sincronizar todas as edições.', 'erro');
            }
        } else if (!app.recuperandoSenhaSupabase) {
            atualizarStatusSupabase('Entre na sua conta para sincronizar peças, looks e histórico.');
        }
    });

    const { data, error } = await app.supabase.auth.getSession();
    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return false;
    }

    app.usuarioSupabase = data.session?.user || null;
    atualizarUISupabase(app.usuarioSupabase);

    if (app.recuperandoSenhaSupabase) {
        atualizarStatusSupabase('Link de recuperação validado. Digite sua nova senha.', 'sucesso');
    } else if (app.usuarioSupabase) {
        const baixou = await baixarDadosSupabase({ silencioso: true });
        if (baixou && !historicoLegadoJaImportado()) {
            const importou = finalizarMigracaoHistoricoLegado();
            if (importou) atualizarTelasAposSync();
        }
        if (baixou) finalizarSincronizacaoFotosReaisLegado();
        if (baixou && app.supabaseSuportaPecas && app.supabaseSuportaOcasioes) {
            atualizarStatusSupabase('Conectado. Dados do app atualizados pela nuvem.', 'sucesso');
        } else if (baixou) {
            atualizarStatusSupabase('Conectado, mas falta atualizar o schema para sincronizar todas as edições.', 'erro');
        }
    } else {
        atualizarStatusSupabase('Entre na sua conta para sincronizar peças, looks e histórico.');
    }
}

function configurarEventosSupabase() {
    const eventos = [
        ['supabase-entrar', entrarSupabase],
        ['supabase-criar-conta', criarContaSupabase],
        ['supabase-sair', sairSupabase],
        ['supabase-sincronizar', sincronizarSupabase],
        ['supabase-baixar', confirmarBaixarDadosSupabase],
        ['supabase-enviar', confirmarEnviarDadosSupabase],
        ['supabase-recuperar-senha', solicitarRecuperacaoSenhaSupabase],
        ['supabase-atualizar-senha', atualizarSenhaSupabase],
        ['supabase-cancelar-reset', cancelarRecuperacaoSenhaSupabase],
    ];

    eventos.forEach(([id, acao]) => {
        const botao = document.getElementById(id);
        if (!botao || botao.dataset.eventoConfigurado === 'true') return;
        botao.addEventListener('click', acao);
        botao.dataset.eventoConfigurado = 'true';
    });
}

function atualizarStatusSupabase(mensagem, tipo = '') {
    app.statusSupabaseAtual = tipo || (app.usuarioSupabase ? 'conectado' : 'desconectado');
    const status = document.getElementById('supabase-status');
    if (status) {
        status.textContent = mensagem;
        status.className = `texto-ajuda ${tipo}`.trim();
    }

    const botao = document.getElementById('supabase-global-toggle');
    if (botao) {
        botao.dataset.status = app.statusSupabaseAtual;
        botao.title = mensagem;
    }

    atualizarResumoSupabase(mensagem, app.statusSupabaseAtual);
}

function obterHojeISO() {
    return formatarDataInput(new Date());
}

function registroEhAgendamento(registro) {
    return registro?.tipo === TIPO_REGISTRO_AGENDAMENTO || registro?.agendamento === true;
}

function agendamentoExpirado(registro) {
    const dia = obterDiaRegistro(registro);
    return registroEhAgendamento(registro) && dia && dia < obterHojeISO();
}

function limparAgendamentosExpirados() {
    const totalAntes = app.historico.length;
    app.historico = app.historico.filter(registro => !agendamentoExpirado(registro));
    return app.historico.length !== totalAntes;
}

function obterRegistrosUso(registros = app.historico) {
    return (registros || []).filter(registro => !registroEhAgendamento(registro));
}

function obterRegistrosHistoricoAtivos(registros = app.historico) {
    return (registros || []).filter(registro => !agendamentoExpirado(registro));
}

async function confirmarBaixarDadosSupabase() {
    const confirmado = await confirmar(
        'Baixar da nuvem vai conferir os dados salvos no Supabase e mesclar com este aparelho. Quer continuar?'
    );
    if (!confirmado) return;
    baixarDadosSupabase();
}

async function confirmarEnviarDadosSupabase() {
    const confirmado = await confirmar(
        'Enviar para nuvem vai conferir o Supabase primeiro e depois gravar os dados deste aparelho. Quer continuar?'
    );
    if (!confirmado) return;
    enviarDadosSupabase();
}

function obterLabelEstadoSupabase(tipo) {
    if (!supabaseConfigurado()) return 'Indisponível';
    if (tipo === 'erro') return 'Atenção';
    if (tipo === 'sincronizando') return 'Sincronizando';
    if (tipo === 'sucesso' || tipo === 'conectado') return app.usuarioSupabase ? 'Conectada' : 'Pronta';
    return app.usuarioSupabase ? 'Conectada' : 'Desconectada';
}

function formatarUltimaSincronizacaoSupabase(data = app.ultimaSincronizacaoSupabase) {
    if (!data) return 'Ainda não confirmada';
    const dataObj = data instanceof Date ? data : new Date(data);
    if (Number.isNaN(dataObj.getTime())) return String(data);
    return dataObj.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function atualizarResumoSupabase(mensagem = '', tipo = app.statusSupabaseAtual) {
    const estado = document.getElementById('supabase-estado-resumo');
    const ultima = document.getElementById('supabase-ultima-sync');
    const dados = document.getElementById('supabase-dados-resumo');

    if (estado) estado.textContent = obterLabelEstadoSupabase(tipo);
    if (ultima) ultima.textContent = formatarUltimaSincronizacaoSupabase();
    if (dados) {
        const partes = ['histórico', 'looks'];
        partes.push(app.supabaseSuportaPecas === false ? 'peças pendentes de schema' : 'peças');
        partes.push(app.supabaseSuportaOcasioes === false ? 'ocasiões pendentes de schema' : 'ocasiões');
        partes.push(app.supabaseSuportaFotosReais === false ? 'fotos reais pendentes de schema' : 'fotos reais');
        dados.textContent = partes.join(', ');
    }

    const labelGlobal = document.getElementById('supabase-global-label');
    if (labelGlobal && mensagem && tipo === 'sincronizando') {
        labelGlobal.textContent = 'Sincronizando';
    }
}

function atualizarUISupabase(usuario) {
    const login = document.getElementById('supabase-login');
    const logado = document.getElementById('supabase-logado');
    const resetSenha = document.getElementById('supabase-reset-senha');
    const usuarioEl = document.getElementById('supabase-usuario');

    if (!login || !logado) return;

    const botaoGlobal = document.getElementById('supabase-global-toggle');
    const labelGlobal = document.getElementById('supabase-global-label');
    const configurado = supabaseConfigurado();
    if (botaoGlobal) {
        botaoGlobal.classList.toggle('conectado', Boolean(usuario));
        botaoGlobal.classList.toggle('indisponivel', !configurado);
    }
    if (labelGlobal) {
        labelGlobal.textContent = !configurado ? 'Nuvem indisponível' : (usuario ? 'Nuvem conectada' : 'Conectar nuvem');
    }
    atualizarResumoSupabase('', app.statusSupabaseAtual);

    if (app.recuperandoSenhaSupabase) {
        login.style.display = 'none';
        logado.style.display = 'none';
        if (resetSenha) resetSenha.style.display = 'grid';

        const painel = document.getElementById('supabase-global-panel');
        if (painel) {
            if (painel.style.display === 'none') painel.style.display = 'grid';
            document.getElementById('supabase-global-toggle')?.setAttribute('aria-expanded', 'true');
            if (painel.dataset.recoveryFocado !== 'true') {
                painel.dataset.recoveryFocado = 'true';
                window.setTimeout(() => document.getElementById('supabase-nova-senha')?.focus(), 0);
            }
        }
        return;
    }

    login.style.display = usuario ? 'none' : 'grid';
    logado.style.display = usuario ? 'grid' : 'none';
    if (resetSenha) resetSenha.style.display = 'none';
    if (usuarioEl) usuarioEl.textContent = usuario ? `Conectado como ${usuario.email}` : '';
}

function alternarPainelSupabase() {
    const painel = document.getElementById('supabase-global-panel');
    if (!painel) return;
    const abrir = painel.style.display === 'none';
    painel.style.display = abrir ? 'grid' : 'none';
    document.getElementById('supabase-global-toggle')?.setAttribute('aria-expanded', String(abrir));
    if (abrir && !app.usuarioSupabase) {
        window.setTimeout(() => document.getElementById('supabase-email')?.focus(), 0);
    }
}

function fecharPainelSupabase() {
    const painel = document.getElementById('supabase-global-panel');
    if (painel) painel.style.display = 'none';
    document.getElementById('supabase-global-toggle')?.setAttribute('aria-expanded', 'false');
}

document.addEventListener('click', evento => {
    const painel = document.getElementById('supabase-global-panel');
    if (!painel || painel.style.display === 'none') return;
    if (evento.target.closest('#supabase-global-panel, #supabase-global-toggle')) return;
    fecharPainelSupabase();
});

function obterCredenciaisSupabase() {
    const email = document.getElementById('supabase-email')?.value?.trim();
    const password = document.getElementById('supabase-senha')?.value || '';

    if (!email || !password) {
        avisar('Preencha email e senha.');
        return null;
    }

    return { email, password };
}

function obterUrlRedirectSupabase() {
    return `${window.location.origin}${window.location.pathname}`;
}

function urlIndicaRecuperacaoSenha() {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
        const hashParams = new URLSearchParams(hash);
        if (hashParams.get('error') || hashParams.get('error_description')) return false;
        if ((hashParams.get('type') || '').toLowerCase() === 'recovery') return true;
    }

    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('error') || searchParams.get('error_description')) return false;
    if ((searchParams.get('type') || '').toLowerCase() === 'recovery') return true;

    return false;
}

const CHAVE_RECUPERACAO_SENHA = 'supabase-recuperacao-senha-pendente';

function marcarRecuperacaoSenhaPendente(pendente) {
    try {
        if (pendente) {
            sessionStorage.setItem(CHAVE_RECUPERACAO_SENHA, '1');
        } else {
            sessionStorage.removeItem(CHAVE_RECUPERACAO_SENHA);
        }
    } catch (erro) {
        // sessionStorage pode estar bloqueado (modo privado); seguimos só com o estado em memória.
    }
}

function recuperacaoSenhaPendente() {
    try {
        return sessionStorage.getItem(CHAVE_RECUPERACAO_SENHA) === '1';
    } catch (erro) {
        return false;
    }
}

async function solicitarRecuperacaoSenhaSupabase() {
    if (!app.supabase) {
        atualizarStatusSupabase('Configure o Supabase antes de recuperar senha.', 'erro');
        return;
    }

    const email = document.getElementById('supabase-email')?.value?.trim();
    if (!email) {
        avisar('Digite seu email para receber o link de recuperação.');
        return;
    }

    atualizarStatusSupabase('Enviando email de recuperação...');
    const { error } = await app.supabase.auth.resetPasswordForEmail(email, {
        redirectTo: obterUrlRedirectSupabase(),
    });

    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return;
    }

    atualizarStatusSupabase('Email de recuperação enviado. Abra o link no mesmo app para definir a nova senha.', 'sucesso');
}

async function atualizarSenhaSupabase() {
    if (!app.supabase) return;

    const novaSenha = document.getElementById('supabase-nova-senha')?.value || '';
    const confirmarSenha = document.getElementById('supabase-confirmar-senha')?.value || '';

    if (novaSenha.length < 6) {
        avisar('A nova senha precisa ter pelo menos 6 caracteres.');
        return;
    }
    if (novaSenha !== confirmarSenha) {
        avisar('As senhas não conferem.');
        return;
    }

    atualizarStatusSupabase('Atualizando senha...');
    const { data, error } = await app.supabase.auth.updateUser({ password: novaSenha });

    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return;
    }

    app.recuperandoSenhaSupabase = false;
    marcarRecuperacaoSenhaPendente(false);
    app.usuarioSupabase = data.user || app.usuarioSupabase;
    document.getElementById('supabase-nova-senha').value = '';
    document.getElementById('supabase-confirmar-senha').value = '';
    atualizarUISupabase(app.usuarioSupabase);
    atualizarStatusSupabase('Senha atualizada. Você já está conectada.', 'sucesso');
    await baixarDadosSupabase({ silencioso: true });
}

async function cancelarRecuperacaoSenhaSupabase() {
    app.recuperandoSenhaSupabase = false;
    marcarRecuperacaoSenhaPendente(false);
    app.usuarioSupabase = null;
    document.getElementById('supabase-nova-senha').value = '';
    document.getElementById('supabase-confirmar-senha').value = '';
    // A sessão de recuperação já está autenticada; sem sair, a pessoa continuaria
    // "logada" mesmo tendo cancelado a troca de senha.
    if (app.supabase) {
        await app.supabase.auth.signOut();
    }
    atualizarUISupabase(null);
    atualizarStatusSupabase('Recuperação de senha cancelada.');
}

async function entrarSupabase() {
    if (!app.supabase) {
        atualizarStatusSupabase('Configure o Supabase antes de entrar.', 'erro');
        return;
    }

    const credenciais = obterCredenciaisSupabase();
    if (!credenciais) return;

    atualizarStatusSupabase('Entrando...');
    const { data, error } = await app.supabase.auth.signInWithPassword(credenciais);
    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return false;
    }

    app.usuarioSupabase = data.session?.user || data.user;
    app.recuperandoSenhaSupabase = false;
    marcarRecuperacaoSenhaPendente(false);
    atualizarUISupabase(app.usuarioSupabase);
    await baixarDadosSupabase();
}

async function criarContaSupabase() {
    if (!app.supabase) {
        atualizarStatusSupabase('Configure o Supabase antes de criar conta.', 'erro');
        return;
    }

    const credenciais = obterCredenciaisSupabase();
    if (!credenciais) return;

    atualizarStatusSupabase('Criando conta...');
    const { data, error } = await app.supabase.auth.signUp(credenciais);
    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return;
    }

    if (!data.session) {
        app.usuarioSupabase = null;
        atualizarUISupabase(null);
        atualizarStatusSupabase('Conta criada. Confirme o email se o Supabase pediu confirmação, depois volte aqui e clique em Entrar.', 'sucesso');
        return;
    }

    app.usuarioSupabase = data.session.user;
    atualizarUISupabase(app.usuarioSupabase);
    const enviou = await enviarDadosSupabase({ silencioso: true });
    atualizarStatusSupabase('Conta criada. Se o Supabase pedir confirmação de email, confirme antes do próximo login.', 'sucesso');
    atualizarStatusSupabase(
        enviou ? 'Conta criada e sincronizada com a nuvem.' : 'Conta criada, mas ainda não consegui gravar na tabela. Clique em Sincronizar novamente.',
        enviou ? 'sucesso' : 'erro'
    );
}

async function sairSupabase() {
    if (!app.supabase) return;
    await app.supabase.auth.signOut();
    app.usuarioSupabase = null;
    app.recuperandoSenhaSupabase = false;
    marcarRecuperacaoSenhaPendente(false);
    atualizarUISupabase(null);
    atualizarStatusSupabase('Desconectado.');
}

async function sincronizarSupabase() {
    const sessao = await obterSessaoSupabase();
    if (!sessao?.user) {
        app.usuarioSupabase = null;
        atualizarUISupabase(null);
        avisar('Entre na sua conta primeiro.');
        atualizarStatusSupabase('Entre com email e senha antes de sincronizar. Se acabou de criar a conta, confirme o email primeiro.', 'erro');
        return;
    }

    app.usuarioSupabase = sessao.user;
    atualizarUISupabase(app.usuarioSupabase);
    atualizarStatusSupabase('Sincronizando...');
    const baixou = await baixarDadosSupabase({ silencioso: true });
    if (!baixou) {
        atualizarStatusSupabase('Não consegui baixar os dados atuais da nuvem antes de sincronizar.', 'erro');
        return;
    }

    const enviou = await enviarDadosSupabase({ silencioso: false, mesclarAntes: false });
    if (enviou) {
        atualizarStatusSupabase('Sincronizado com a nuvem. Atualize a tabela wardrobe_sync no Supabase para ver a linha.', 'sucesso');
    }
}

async function obterSessaoSupabase() {
    if (!app.supabase) return null;

    const { data, error } = await app.supabase.auth.getSession();
    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return null;
    }

    return data.session || null;
}

async function baixarDadosSupabase({ silencioso = false } = {}) {
    if (!app.supabase || !app.usuarioSupabase) return false;
    if (!silencioso) atualizarStatusSupabase('Baixando dados da nuvem...');

    let { data, error } = await app.supabase
        .from('wardrobe_sync')
        .select('historico, looks_favoritos, pecas_personalizadas, ocasioes_personalizadas, fotos_reais')
        .eq('user_id', app.usuarioSupabase.id)
        .maybeSingle();

    const textoErroSelect = `${error?.message || ''} ${error?.details || ''}`;
    app.supabaseSuportaPecas = !/pecas_personalizadas/i.test(textoErroSelect);
    app.supabaseSuportaOcasioes = !/ocasioes_personalizadas/i.test(textoErroSelect);
    app.supabaseSuportaFotosReais = !/fotos_reais/i.test(textoErroSelect);
    if (!app.supabaseSuportaPecas || !app.supabaseSuportaOcasioes || !app.supabaseSuportaFotosReais) {
        const colunas = ['historico', 'looks_favoritos'];
        if (app.supabaseSuportaPecas) colunas.push('pecas_personalizadas');
        if (app.supabaseSuportaOcasioes) colunas.push('ocasioes_personalizadas');
        if (app.supabaseSuportaFotosReais) colunas.push('fotos_reais');
        ({ data, error } = await app.supabase
            .from('wardrobe_sync')
            .select(colunas.join(', '))
            .eq('user_id', app.usuarioSupabase.id)
            .maybeSingle());
    }

    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return false;
    }

    if (data) {
        mesclarDadosNuvem(data);
        salvarDadosLocal();
        atualizarTelasAposSync();
    }

    app.ultimaSincronizacaoSupabase = new Date();
    if (!silencioso) atualizarStatusSupabase('Dados baixados e mesclados.', 'sucesso');
    else atualizarResumoSupabase('', 'sucesso');
    return true;
}

async function enviarDadosSupabaseAntigo({ silencioso = false, mesclarAntes = true } = {}) {
    if (!app.supabase || !app.usuarioSupabase || app.sincronizando) return false;

    app.sincronizando = true;
    if (!silencioso) atualizarStatusSupabase('Enviando dados para a nuvem...');

    if (mesclarAntes) {
        const baixou = await baixarDadosSupabase({ silencioso: true });
        if (!baixou) {
            app.sincronizando = false;
            if (!silencioso) atualizarStatusSupabase('Não enviei porque não consegui conferir a nuvem primeiro.', 'erro');
            return false;
        }
    }

    const { error } = await app.supabase
        .from('wardrobe_sync')
        .upsert({
            user_id: app.usuarioSupabase.id,
            historico: app.historico,
            looks_favoritos: app.looksFavoritos,
            pecas_personalizadas: app.pecasPersonalizadas,
            ocasioes_personalizadas: app.ocasioesPersonalizadas,
            updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });

    app.sincronizando = false;

    if (error) {
        atualizarStatusSupabase(error.message, 'erro');
        return;
    }

    if (!silencioso) atualizarStatusSupabase('Dados enviados para a nuvem.', 'sucesso');
    return true;
}

async function enviarDadosSupabase({ silencioso = false, mesclarAntes = true } = {}) {
    if (!app.supabase || !app.usuarioSupabase) {
        atualizarStatusSupabase('Entre na sua conta antes de enviar para a nuvem.', 'erro');
        return false;
    }

    if (app.sincronizando) return false;

    app.sincronizando = true;
    if (!silencioso) atualizarStatusSupabase('Enviando dados para a nuvem...');

    try {
        app.pecasPersonalizadas = compactarMapaPecasPersonalizadas(app.pecasPersonalizadas);

        if (mesclarAntes) {
            const baixou = await baixarDadosSupabase({ silencioso: true });
            if (!baixou) {
                if (!silencioso) atualizarStatusSupabase('Não enviei porque não consegui conferir a nuvem primeiro.', 'erro');
                return false;
            }
        }

        app.pecasPersonalizadas = compactarMapaPecasPersonalizadas(app.pecasPersonalizadas);

        const montarPayload = (incluirPecas, incluirOcasioes, incluirFotosReais) => ({
            user_id: app.usuarioSupabase.id,
            historico: app.historico,
            looks_favoritos: app.looksFavoritos,
            ...(incluirPecas ? { pecas_personalizadas: app.pecasPersonalizadas } : {}),
            ...(incluirOcasioes ? { ocasioes_personalizadas: app.ocasioesPersonalizadas } : {}),
            ...(incluirFotosReais ? { fotos_reais: app.fotosReais } : {}),
            updated_at: new Date().toISOString(),
        });

        const enviarPayload = (incluirPecas, incluirOcasioes, incluirFotosReais) => app.supabase
            .from('wardrobe_sync')
            .upsert(montarPayload(incluirPecas, incluirOcasioes, incluirFotosReais), { onConflict: 'user_id' })
            .select('updated_at')
            .single();

        let { data, error } = await enviarPayload(
            app.supabaseSuportaPecas !== false,
            app.supabaseSuportaOcasioes !== false,
            app.supabaseSuportaFotosReais !== false
        );

        if (error && /pecas_personalizadas|ocasioes_personalizadas|fotos_reais/i.test(`${error.message || ''} ${error.details || ''}`)) {
            const textoErro = `${error.message || ''} ${error.details || ''}`;
            if (/pecas_personalizadas/i.test(textoErro)) app.supabaseSuportaPecas = false;
            if (/ocasioes_personalizadas/i.test(textoErro)) app.supabaseSuportaOcasioes = false;
            if (/fotos_reais/i.test(textoErro)) app.supabaseSuportaFotosReais = false;
            ({ data, error } = await enviarPayload(
                app.supabaseSuportaPecas !== false,
                app.supabaseSuportaOcasioes !== false,
                app.supabaseSuportaFotosReais !== false
            ));
        }

        if (error) {
            console.error('Erro ao enviar para Supabase:', error);
            atualizarStatusSupabase(`Erro ao enviar: ${error.message}`, 'erro');
            return false;
        }

        if (!silencioso) {
            const avisoPecas = app.supabaseSuportaPecas === false
                ? ' Peças personalizadas ainda não foram enviadas porque falta atualizar o schema do Supabase.'
                : '';
            const avisoOcasioes = app.supabaseSuportaOcasioes === false
                ? ' Ocasiões editadas ainda não foram enviadas porque falta atualizar o schema do Supabase.'
                : '';
            const avisoFotosReais = app.supabaseSuportaFotosReais === false
                ? ' Fotos reais ainda não foram enviadas porque falta atualizar o schema do Supabase.'
                : '';
            atualizarStatusSupabase(
                `Dados enviados para a nuvem (${app.historico.length} registros, ${Object.keys(app.looksFavoritos).length} looks criados). Última gravação: ${formatarDataHoraSupabase(data?.updated_at)}.${avisoPecas}${avisoOcasioes}${avisoFotosReais}`,
                'sucesso'
            );
        }
        app.ultimaSincronizacaoSupabase = data?.updated_at ? new Date(data.updated_at) : new Date();
        atualizarResumoSupabase('', 'sucesso');
        return true;
    } catch (erro) {
        console.error('Falha inesperada ao enviar para Supabase:', erro);
        atualizarStatusSupabase(`Falha inesperada ao enviar: ${erro.message}`, 'erro');
        return false;
    } finally {
        app.sincronizando = false;
    }
}

function agendarEnvioSupabase() {
    if (!app.supabase || !app.usuarioSupabase || app.sincronizando) return;
    window.clearTimeout(app.timeoutSyncSupabase);
    const mesclarAntes = !app.forcarEnvioLocalSupabase;
    app.forcarEnvioLocalSupabase = false;
    atualizarStatusSupabase('Alterações locais aguardando sincronização.', 'sincronizando');
    app.timeoutSyncSupabase = window.setTimeout(async () => {
        atualizarStatusSupabase('Sincronizando alterações com a nuvem...', 'sincronizando');
        const enviou = await enviarDadosSupabase({ silencioso: true, mesclarAntes });
        if (enviou) {
            app.ultimaSincronizacaoSupabase = new Date();
            atualizarStatusSupabase(
                `Sincronizado automaticamente às ${app.ultimaSincronizacaoSupabase.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`,
                'sucesso'
            );
        }
    }, 800);
}

function formatarDataHoraSupabase(valor) {
    if (!valor) return 'confirmada';

    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return valor;

    return data.toLocaleString('pt-BR');
}

function formatarDataHoraFicha(valor) {
    if (!valor) return '';
    const texto = String(valor).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return formatarDataBR(texto);
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return String(valor);
    return data.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function obterCampoPorNomes(objeto, nomes) {
    const nomesNormalizados = new Set(nomes.map(normalizarTexto));
    const entrada = Object.entries(objeto || {}).find(([campo, valor]) =>
        nomesNormalizados.has(normalizarTexto(campo)) && valorVisivel(valor)
    );
    return entrada?.[1] || '';
}

function detalhesParaObjeto(detalhes) {
    return Object.fromEntries((detalhes || []).map(item => [item.campo, item.valor]));
}

function obterDetalhePorAliases(detalhes, aliases) {
    const aliasesNormalizados = new Set((aliases || []).map(normalizarTexto));
    return (detalhes || []).find(item => aliasesNormalizados.has(normalizarTexto(item?.campo)));
}

function obterValorCampoImportadoPeca(peca, definicao) {
    const valorAtual = peca?.[definicao.prop]
        || obterCampoPorNomes(peca, definicao.aliases)
        || obterCampoPorNomes(detalhesParaObjeto(peca?.detalhes), definicao.aliases)
        || '';
    if (valorVisivel(valorAtual)) return valorAtual;

    const base = app.pecasBase?.[peca?.id];
    if (!base) return '';

    return base?.[definicao.prop]
        || obterCampoPorNomes(base, definicao.aliases)
        || obterCampoPorNomes(detalhesParaObjeto(base?.detalhes), definicao.aliases)
        || '';
}

function preservarDetalhesImportadosPeca(origem, detalhesEditados) {
    const detalhes = Array.isArray(detalhesEditados) ? [...detalhesEditados] : [];
    const camposExistentes = new Set(detalhes.map(item => normalizarTexto(item?.campo)));

    CAMPOS_IMPORTADOS_PECA.forEach(definicao => {
        if (definicao.aliases.some(alias => camposExistentes.has(normalizarTexto(alias)))) return;

        const valor = obterValorCampoImportadoPeca(origem, definicao);
        if (!valorVisivel(valor)) return;

        detalhes.push({
            campo: definicao.aliases[0],
            valor,
        });
    });

    return detalhes;
}

function mesclarPecaPersonalizadaComBase(pecaBase = {}, pecaPersonalizada = {}) {
    const peca = {
        ...pecaBase,
        ...pecaPersonalizada,
    };

    CAMPOS_IMPORTADOS_PECA.forEach(definicao => {
        const detalhePersonalizado = obterDetalhePorAliases(pecaPersonalizada?.detalhes, definicao.aliases);
        if (detalhePersonalizado) {
            if (valorVisivel(detalhePersonalizado.valor)) {
                peca[definicao.prop] = detalhePersonalizado.valor;
            } else {
                delete peca[definicao.prop];
            }
            return;
        }

        const valor = obterValorCampoImportadoPeca(pecaPersonalizada, definicao)
            || obterValorCampoImportadoPeca(pecaBase, definicao);
        if (valorVisivel(valor)) peca[definicao.prop] = valor;
    });

    peca.detalhes = preservarDetalhesImportadosPeca(
        peca,
        Array.isArray(pecaPersonalizada.detalhes) ? pecaPersonalizada.detalhes : pecaBase.detalhes
    );

    return peca;
}

function compactarPecaPersonalizada(peca = {}, pecaBase = {}) {
    const compacta = {
        id: peca.id || pecaBase.id || '',
        editadaLocalmente: true,
        editadaEm: peca.editadaEm || new Date().toISOString(),
    };
    const temBase = Boolean(pecaBase && Object.keys(pecaBase).length);

    CAMPOS_PECA_PERSONALIZADA.forEach(campo => {
        if (
            Object.prototype.hasOwnProperty.call(peca, campo)
            && (!temBase || String(peca[campo] ?? '') !== String(pecaBase[campo] ?? ''))
        ) {
            compacta[campo] = peca[campo] ?? '';
        }
    });

    if ((peca.foto || '') !== (pecaBase.foto || '')) {
        compacta.foto = peca.foto || '';
    }

    if (
        Array.isArray(peca.detalhes)
        && (!temBase || JSON.stringify(peca.detalhes || []) !== JSON.stringify(pecaBase.detalhes || []))
    ) {
        compacta.detalhes = peca.detalhes
            .map(item => ({ campo: item?.campo || '', valor: item?.valor || '' }))
            .filter(item => valorVisivel(item.campo) || valorVisivel(item.valor));
    }

    const idsAcessorios = obterIdsAcessoriosPeca(peca);
    const idsAcessoriosBase = obterIdsAcessoriosPeca(pecaBase);
    if (!temBase || JSON.stringify(idsAcessorios) !== JSON.stringify(idsAcessoriosBase)) {
        compacta.acessorios = idsAcessorios.map(criarItemAcessorio);
    }

    const idsRestricoes = obterIdsRestricoesPeca(peca);
    const idsRestricoesBase = obterIdsRestricoesPeca(pecaBase);
    if (!temBase || JSON.stringify(idsRestricoes) !== JSON.stringify(idsRestricoesBase)) {
        compacta.combinacoes_nao_permitidas = idsRestricoes.map(criarItemRestricao);
    }

    return compacta;
}

function compactarMapaPecasPersonalizadas(pecasPersonalizadas = {}) {
    return Object.fromEntries(Object.entries(pecasPersonalizadas || {})
        .filter(([id, peca]) => peca && typeof peca === 'object')
        .map(([id, peca]) => {
            const pecaCompleta = app.pecas?.[id] || mesclarPecaPersonalizadaComBase(app.pecasBase?.[id], peca);
            return [id, compactarPecaPersonalizada(pecaCompleta, app.pecasBase?.[id] || {})];
        }));
}

function restaurarCamposVaziosDaBasePeca(peca, pecaBase) {
    return AppUtils.restaurarCamposVazios(peca, pecaBase, CAMPOS_PECA_PERSONALIZADA);
}

function aplicarPecasPersonalizadas() {
    const pecasBase = Object.keys(app.pecasBase || {}).length
        ? { ...app.pecasBase }
        : { ...app.pecas };
    const personalizadas = {};
    const personalizadasCompactas = {};

    app.pecasBase = pecasBase;

    Object.entries(app.pecasPersonalizadas || {}).forEach(([id, pecaPersonalizada]) => {
        personalizadas[id] = restaurarCamposVaziosDaBasePeca(
            mesclarPecaPersonalizadaComBase(pecasBase[id], pecaPersonalizada),
            pecasBase[id]
        );
        personalizadasCompactas[id] = compactarPecaPersonalizada(personalizadas[id], pecasBase[id]);
    });

    app.pecasPersonalizadas = personalizadasCompactas;
    app.pecas = { ...pecasBase, ...personalizadas };
}

function aplicarOcasioesPersonalizadas() {
    const base = { ...(app.mapaOcasioesBase || app.mapaOcasioes || {}) };
    Object.entries(app.ocasioesPersonalizadas || {}).forEach(([codigo, ocasiao]) => {
        if (!ocasiao || typeof ocasiao !== 'object') return;
        if (ocasiao.removida) {
            delete base[codigo];
            return;
        }
        base[codigo] = {
            ...(base[codigo] || {}),
            ...ocasiao,
            codigo,
        };
    });
    app.mapaOcasioes = base;
    const tiposOcasiao = [...new Set(Object.values(app.mapaOcasioes).map(item => item.tipo).filter(Boolean))];
    if (tiposOcasiao.length > 0) app.ocasioes = tiposOcasiao;
}

function obterDataAtualizacaoLook(look) {
    if (valorVisivel(look?.editadoEm)) return look.editadoEm;

    const dataUltimaAlteracao = obterDataUltimaAlteracaoLook(look);
    if (valorVisivel(dataUltimaAlteracao)) return dataUltimaAlteracao;

    return obterDataCriacaoLook(look);
}

function obterDataAtualizacaoPeca(peca) {
    return obterDataAtualizacaoTabelaPeca(peca);
}

function obterDataRevisaoPeca(peca) {
    if (valorVisivel(peca?.data_revisao)) return peca.data_revisao;
    if (valorVisivel(peca?.dataRevisao)) return peca.dataRevisao;

    return obterCampoPorNomes(
        Object.fromEntries((peca?.detalhes || []).map(item => [item.campo, item.valor])),
        ['Data revisão', 'Data revisao']
    );
}

function obterDataAtualizacaoTabelaPeca(peca) {
    if (valorVisivel(peca?.editadaEm)) return peca.editadaEm;
    if (valorVisivel(peca?.updatedAt)) return peca.updatedAt;
    if (valorVisivel(peca?.updated_at)) return peca.updated_at;
    if (valorVisivel(peca?.data_atualizacao)) return peca.data_atualizacao;
    if (valorVisivel(peca?.dataAtualizacao)) return peca.dataAtualizacao;

    return obterCampoPorNomes(
        Object.fromEntries((peca?.detalhes || []).map(item => [item.campo, item.valor])),
        ['Data atualização', 'Data atualizacao', 'Data última alteração', 'Data ultima alteracao', 'Última atualização', 'Ultima atualizacao']
    );
}

function salvarDadosLocal() {
    try {
        gravarDadosLocaisNoNavegador({ incluirOcasioes: true });
    } catch (erro) {
        if (erro?.name === 'QuotaExceededError' || String(erro?.message || '').toLowerCase().includes('quota')) {
            try {
                gravarDadosLocaisNoNavegador({ incluirOcasioes: true, incluirFotosHistorico: false, incluirFotosLooks: false, incluirFotosReais: false });
                console.warn('Espaço local cheio. As fotos do histórico e as fotos reais foram mantidas apenas na nuvem.');
            } catch (erroCompacto) {
                throw new Error('Não foi possível salvar no armazenamento do navegador porque o espaço local está cheio. Tente sincronizar com a nuvem e limpar dados antigos do navegador.');
            }
        } else {
            throw erro;
        }
    }
}

function timestampValor(valor) {
    if (!valor && valor !== 0) return 0;
    const direto = new Date(valor);
    if (!Number.isNaN(direto.getTime())) return direto.getTime();
    const normalizado = normalizarDataHistorico(valor);
    const data = normalizado ? new Date(normalizado) : new Date(0);
    const tempo = data.getTime();
    return Number.isFinite(tempo) ? tempo : 0;
}

function timestampRegistroHistorico(registro) {
    return timestampValor(registro?.alteradoEm || registro?.updatedAt || registro?.updated_at || registro?.criadoEm || registro?.data);
}

function timestampLookSync(look) {
    return timestampValor(look?.editadoEm || look?.updatedAt || look?.updated_at || obterDataAtualizacaoLook(look));
}

function timestampPecaSync(peca) {
    return timestampValor(peca?.editadaEm || peca?.updatedAt || peca?.updated_at || obterDataAtualizacaoPeca(peca));
}

function timestampOcasiaoSync(ocasiao) {
    return timestampValor(ocasiao?.editadaEm || ocasiao?.updatedAt || ocasiao?.updated_at || ocasiao?.data_revisao);
}

function mesclarMapaPorMaisRecente(local = {}, nuvem = {}, obterTimestamp) {
    return AppUtils.mesclarMapaPorMaisRecente(local, nuvem, obterTimestamp);
}

function chaveEdicaoLook(edicao) {
    if (!edicao || typeof edicao !== 'object') return '';
    if (edicao.id) return String(edicao.id);
    const pecas = [...(edicao.pecasAntes || edicao.pecas_antes || [])].sort().join(',');
    return `${edicao.editadoEm || edicao.editado_em || ''}|${pecas}|${edicao.fotoAntes || edicao.foto_antes || ''}`;
}

function mesclarHistoricoEdicoesLooks(localLook, nuvemLook) {
    const porChave = new Map();

    [...obterListaHistoricoEdicoesLook(nuvemLook), ...obterListaHistoricoEdicoesLook(localLook)]
        .forEach(edicao => {
            const chave = chaveEdicaoLook(edicao);
            if (!chave || porChave.has(chave)) return;
            porChave.set(chave, edicao);
        });

    return [...porChave.values()]
        .sort((a, b) => timestampValor(b.editadoEm || b.editado_em) - timestampValor(a.editadoEm || a.editado_em))
        .slice(0, LIMITE_HISTORICO_EDICOES_LOOK);
}

function mesclarLooksPorMaisRecente(local = {}, nuvem = {}) {
    const resultado = { ...(local || {}) };

    Object.entries(nuvem || {}).forEach(([id, itemNuvem]) => {
        const itemLocal = resultado[id];
        if (!itemLocal) {
            resultado[id] = itemNuvem;
            return;
        }

        const timestampLocal = timestampLookSync(itemLocal);
        const timestampNuvem = timestampLookSync(itemNuvem);
        const vencedor = timestampNuvem > timestampLocal ? itemNuvem : itemLocal;
        const edicoes = mesclarHistoricoEdicoesLooks(itemLocal, itemNuvem);
        const mesmoMomento = timestampLocal === timestampNuvem;
        const foto = vencedor.foto
            || (mesmoMomento ? (itemLocal.foto || itemNuvem.foto || '') : '');

        resultado[id] = {
            ...vencedor,
            ...(foto ? { foto } : {}),
            ...(edicoes.length ? { historicoEdicoes: edicoes } : {}),
        };
    });

    return resultado;
}

function chaveConjuntoRegistrosHistorico(registros) {
    return (registros || []).map(chaveRegistroHistorico).sort().join('||');
}

function mesclarHistoricoPorMaisRecente(historicoNuvem) {
    const locais = agruparRegistrosPorDia((app.historico || []).map(normalizarRegistroUso).filter(Boolean));
    const nuvem = agruparRegistrosPorDia((historicoNuvem || []).map(normalizarRegistroUso).filter(Boolean));
    const dias = [...new Set([...Object.keys(locais), ...Object.keys(nuvem)])].sort();
    const resultado = [];

    dias.forEach(dia => {
        const registrosLocais = locais[dia] || [];
        const registrosNuvem = nuvem[dia] || [];

        if (registrosLocais.length === 0) {
            resultado.push(...registrosNuvem);
            return;
        }

        if (registrosNuvem.length === 0) {
            resultado.push(...registrosLocais);
            return;
        }

        if (chaveConjuntoRegistrosHistorico(registrosLocais) === chaveConjuntoRegistrosHistorico(registrosNuvem)) {
            resultado.push(...registrosLocais);
            return;
        }

        const tsLocal = Math.max(...registrosLocais.map(timestampRegistroHistorico));
        const tsNuvem = Math.max(...registrosNuvem.map(timestampRegistroHistorico));
        resultado.push(...(tsNuvem > tsLocal ? registrosNuvem : registrosLocais));
    });

    app.historico = resultado;
}

function mesclarDadosNuvem(data) {
    const historicoNuvem = Array.isArray(data.historico) ? data.historico : [];

    mesclarHistoricoPorMaisRecente(historicoNuvem);

    app.looksFavoritos = mesclarLooksPorMaisRecente(app.looksFavoritos, data.looks_favoritos || {});
    app.pecasPersonalizadas = mesclarMapaPorMaisRecente(app.pecasPersonalizadas, data.pecas_personalizadas || {}, timestampPecaSync);
    app.ocasioesPersonalizadas = mesclarMapaPorMaisRecente(app.ocasioesPersonalizadas, data.ocasioes_personalizadas || {}, timestampOcasiaoSync);
    if (Array.isArray(data.fotos_reais)) {
        app.fotosReais = mesclarFotosReaisPorMaisRecente(app.fotosReais, data.fotos_reais);
    }
    aplicarPecasPersonalizadas();
    aplicarOcasioesPersonalizadas();
    app.mapaUsosLooksAtual = null;
    app.indiceLooksPorPecasAtual = null;
    garantirLooksFavoritosSemColisao();
}

function atualizarTelasAposSync() {
    renderGaleria();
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
    if (document.getElementById('modal-fotos-reais')?.style.display !== 'none') {
        renderGaleriaFotosReais();
    }
}

function atualizarStatusImportacao(mensagem, tipo = '') {
    const status = document.getElementById('status-importacao-historico');
    if (!status) return;

    status.textContent = mensagem;
    status.className = `texto-ajuda ${tipo}`.trim();
}

