/* ==================== MODULO: FOTOS ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

function abrirGaleriaFotosReais(origemTela = '', filtro = null) {
    app.fotoRealTelaOrigem = origemTela;
    app.filtroFotosReais = filtro;
    const modal = document.getElementById('modal-fotos-reais');
    if (!modal) return;

    const busca = document.getElementById('fotos-reais-busca');
    if (busca) busca.value = '';
    renderGaleriaFotosReais();
    abrirModalEmpilhado(modal);
}

function abrirFotosReaisDaPeca() {
    const pecaId = app.pecaEmDetalhes;
    if (!pecaId) return;
    abrirGaleriaFotosReais('pecas', { tipo: 'peca', id: pecaId });
}

function abrirFotosReaisDoLook() {
    const lookId = document.getElementById('modal-look-detalhes')?.dataset.lookId;
    if (!lookId) return;
    abrirGaleriaFotosReais('looks', { tipo: 'look', id: lookId });
}

function limparFiltroFotosReais() {
    app.filtroFotosReais = null;
    const busca = document.getElementById('fotos-reais-busca');
    if (busca) busca.value = '';
    renderGaleriaFotosReais();
}

function fecharGaleriaFotosReais() {
    fecharModalEspecifico(document.getElementById('modal-fotos-reais'));
}

function formatarDataFotoReal(data) {
    const normalizada = normalizarDataHistorico(data);
    return normalizada ? formatarDataBR(normalizada.slice(0, 10)) : (data || 'Sem data');
}

function renderGaleriaFotosReais() {
    const container = document.getElementById('fotos-reais-grid');
    if (!container) return;

    const filtro = app.filtroFotosReais;
    const busca = normalizarTexto(document.getElementById('fotos-reais-busca')?.value || '');
    const fotosContexto = app.fotosReais.filter(foto => {
        if (!filtro) return true;
        if (filtro.tipo === 'peca') return (foto.pecas || []).includes(filtro.id);
        if (filtro.tipo === 'look') {
            return foto.lookId === filtro.id || (foto.lookIds || []).includes(filtro.id);
        }
        return true;
    });

    const fotos = ordenarFotosReais(fotosContexto).filter(foto => {
        if (!busca) return true;
        const texto = normalizarTexto([
            foto.data,
            foto.origem,
            foto.lookId,
            ...(foto.lookIds || []),
            ...(foto.pecas || []),
        ].join(' '));
        return texto.includes(busca);
    });

    const titulo = document.getElementById('titulo-fotos-reais');
    if (titulo) {
        titulo.textContent = filtro?.tipo === 'peca'
            ? `Fotos reais da peça ${filtro.id}`
            : filtro?.tipo === 'look'
                ? `Fotos reais do look ${filtro.id}`
                : 'Fotos reais';
    }

    const limparFiltro = document.getElementById('fotos-reais-limpar-filtro');
    if (limparFiltro) limparFiltro.style.display = filtro ? '' : 'none';

    const resumo = document.getElementById('fotos-reais-resumo');
    if (resumo) {
        const total = fotosContexto.length;
        const palavraFoto = total === 1 ? 'foto real' : 'fotos reais';
        const palavraStatus = total === 1
            ? (filtro ? 'encontrada' : 'cadastrada')
            : (filtro ? 'encontradas' : 'cadastradas');
        resumo.textContent = busca
            ? `${fotos.length} de ${total} ${palavraFoto}`
            : `${total} ${palavraFoto} ${palavraStatus}`;
    }

    if (!fotos.length) {
        const mensagem = filtro?.tipo === 'peca'
            ? `Nenhuma foto real encontrada para a peça ${escapeHtml(filtro.id)}.`
            : filtro?.tipo === 'look'
                ? `Nenhuma foto real encontrada para o look ${escapeHtml(filtro.id)}.`
                : 'Nenhuma foto real encontrada. Use “+ Adicionar foto” para tirar ou escolher uma foto.';
        container.innerHTML = `<p class="texto-ajuda fotos-reais-vazio">${mensagem}</p>`;
        return;
    }

    container.innerHTML = fotos.map(foto => {
        const totalPecas = (foto.pecas || []).length;
        const look = foto.lookId ? `Look ${foto.lookId}` : 'Sem look vinculado';
        return `
            <button type="button" class="foto-real-card" onclick="abrirDetalheFotoReal('${escapeJsString(foto.id)}')">
                <img src="${escapeHtml(getCaminhoFotoReal(foto.foto) || imagemFallback())}"
                     alt="Foto real de ${escapeHtml(formatarDataFotoReal(foto.data))}" loading="lazy"
                     data-img-fallback="fixed">
                <span class="foto-real-card-info">
                    <strong>${escapeHtml(formatarDataFotoReal(foto.data))}</strong>
                    <small>${totalPecas} peça${totalPecas === 1 ? '' : 's'} · ${escapeHtml(look)}</small>
                    ${foto.origem === 'legado' ? '<small class="foto-real-legado">Legado</small>' : ''}
                </span>
            </button>
        `;
    }).join('');
}

function abrirDetalheFotoReal(id) {
    const foto = app.fotosReais.find(item => item.id === id);
    if (!foto) return;

    app.fotoRealDetalheId = id;
    const modal = document.getElementById('modal-foto-real-detalhe');
    const imagem = document.getElementById('foto-real-detalhe-img');
    const titulo = document.getElementById('foto-real-detalhe-data');
    const resumo = document.getElementById('foto-real-detalhe-resumo');
    const pecas = document.getElementById('foto-real-detalhe-pecas');
    const botaoLook = document.getElementById('foto-real-detalhe-look');
    const botaoExcluir = document.getElementById('foto-real-detalhe-excluir');

    if (imagem) {
        imagem.src = getCaminhoFotoReal(foto.foto) || imagemFallback();
        imagem.onerror = () => { imagem.src = imagemFallback(); };
    }
    if (titulo) titulo.textContent = `Foto de ${formatarDataFotoReal(foto.data)}`;
    if (resumo) {
        const look = foto.lookId ? `Look ${foto.lookId}` : 'Sem look vinculado';
        resumo.textContent = `${(foto.pecas || []).length} peça${(foto.pecas || []).length === 1 ? '' : 's'} · ${look}`;
    }
    if (pecas) pecas.innerHTML = criarPecasHistoricoEdicaoLookHtml(foto.pecas || []);

    if (botaoLook) {
        const lookExiste = Boolean(foto.lookId && obterLookPorId(foto.lookId));
        botaoLook.style.display = lookExiste ? '' : 'none';
        botaoLook.onclick = () => {
            fecharModalEspecifico(modal);
            mostrarDetalhesLook(foto.lookId);
        };
    }

    if (botaoExcluir) {
        botaoExcluir.style.display = foto.origem === 'legado' ? 'none' : '';
        botaoExcluir.onclick = () => excluirFotoReal(foto.id);
    }

    abrirModalEmpilhado(modal);
}

function fecharDetalheFotoReal() {
    fecharModalEspecifico(document.getElementById('modal-foto-real-detalhe'));
}

async function excluirFotoReal(id) {
    const foto = app.fotosReais.find(item => item.id === id);
    if (!foto || foto.origem === 'legado') return;

    const confirmado = await confirmar(`Excluir a foto de ${formatarDataFotoReal(foto.data)}?`);
    if (!confirmado) return;

    app.fotosReais = app.fotosReais.filter(item => item.id !== id);
    try {
        salvarDados();
    } catch (erro) {
        console.warn('Não foi possível excluir a foto real.', erro);
    }
    fecharDetalheFotoReal();
    renderGaleriaFotosReais();
}

function abrirNovaFotoReal() {
    app.fotoRealTemporaria = null;
    app.pecasSelecionadasFotoReal = [];

    const modal = document.getElementById('modal-nova-foto-real');
    if (!modal) return;

    const arquivo = document.getElementById('foto-real-arquivo');
    const data = document.getElementById('foto-real-data');
    const busca = document.getElementById('foto-real-busca-peca');
    const previewWrap = document.getElementById('foto-real-preview-wrap');
    const preview = document.getElementById('foto-real-preview');

    if (arquivo) arquivo.value = '';
    if (data) data.value = obterHojeISO();
    if (busca) busca.value = '';
    if (previewWrap) previewWrap.style.display = 'none';
    if (preview) preview.removeAttribute('src');

    renderSeletorPecasFotoReal();
    atualizarLooksInferidosFotoReal();
    abrirModalEmpilhado(modal);
}

function fecharNovaFotoReal() {
    fecharModalEspecifico(document.getElementById('modal-nova-foto-real'));
}

function lerArquivoComoDataUrl(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(leitor.result);
        leitor.onerror = () => reject(new Error('Não foi possível ler a foto selecionada.'));
        leitor.readAsDataURL(arquivo);
    });
}

function redimensionarFotoReal(dataUrl, maximo = 1280, qualidade = 0.72) {
    return new Promise((resolve, reject) => {
        const imagem = new Image();
        imagem.onload = () => {
            try {
                const escala = Math.min(1, maximo / Math.max(imagem.width || 1, imagem.height || 1));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round((imagem.width || 1) * escala));
                canvas.height = Math.max(1, Math.round((imagem.height || 1) * escala));
                const contexto = canvas.getContext('2d');
                contexto.fillStyle = '#ffffff';
                contexto.fillRect(0, 0, canvas.width, canvas.height);
                contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', qualidade));
            } catch (erro) {
                reject(new Error('Não foi possível preparar a foto.'));
            }
        };
        imagem.onerror = () => reject(new Error('Não foi possível abrir a foto selecionada.'));
        imagem.src = dataUrl;
    });
}

async function carregarFotoRealSelecionada(input) {
    const arquivo = input?.files?.[0];
    if (!arquivo) return;

    try {
        const original = await lerArquivoComoDataUrl(arquivo);
        app.fotoRealTemporaria = await redimensionarFotoReal(original);
        const previewWrap = document.getElementById('foto-real-preview-wrap');
        const preview = document.getElementById('foto-real-preview');
        if (preview) preview.src = app.fotoRealTemporaria;
        if (previewWrap) previewWrap.style.display = '';
    } catch (erro) {
        app.fotoRealTemporaria = null;
        avisar(erro?.message || 'Não foi possível carregar a foto.');
    }
}

function renderSeletorPecasFotoReal() {
    const container = document.getElementById('foto-real-pecas');
    if (!container) return;

    const busca = normalizarTexto(document.getElementById('foto-real-busca-peca')?.value || '');
    const selecionadas = new Set(app.pecasSelecionadasFotoReal);
    const pecas = Object.values(app.pecas || {})
        .filter(peca => peca?.id)
        .filter(peca => {
            if (!busca) return true;
            return normalizarTexto([
                peca.id,
                peca.tipo,
                peca.subtipo,
                peca.cor_detalhe,
                peca.cor,
                peca.padronagem,
            ].join(' ')).includes(busca);
        })
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));

    container.innerHTML = pecas.map(peca => {
        const marcada = selecionadas.has(peca.id);
        const detalhe = [peca.tipo, peca.subtipo, peca.cor_detalhe].filter(valorVisivel).join(' · ');
        return `
            <button type="button" class="foto-real-peca-card ${marcada ? 'selecionada' : ''}"
                    data-id="${escapeHtml(peca.id)}" onclick="alternarPecaFotoReal('${escapeHtml(peca.id)}')">
                <span class="foto-real-peca-check">${marcada ? '✓' : ''}</span>
                <img src="${escapeHtml(getCaminhoFoto(peca.id))}" alt="${escapeHtml(peca.tipo || peca.id)}"
                     loading="lazy" data-img-fallback="fixed">
                <span>${escapeHtml(peca.id)}</span>
                <small>${escapeHtml(detalhe || 'Peça')}</small>
            </button>
        `;
    }).join('') || '<p class="texto-ajuda">Nenhuma peça encontrada.</p>';
}

function alternarPecaFotoReal(id) {
    if (!app.pecas?.[id]) return;

    const indice = app.pecasSelecionadasFotoReal.indexOf(id);
    if (indice >= 0) {
        app.pecasSelecionadasFotoReal.splice(indice, 1);
    } else {
        app.pecasSelecionadasFotoReal.push(id);
    }

    const card = document.querySelector(`.foto-real-peca-card[data-id="${id}"]`);
    if (card) {
        const marcada = app.pecasSelecionadasFotoReal.includes(id);
        card.classList.toggle('selecionada', marcada);
        const check = card.querySelector('.foto-real-peca-check');
        if (check) check.textContent = marcada ? '✓' : '';
    }

    atualizarLooksInferidosFotoReal();
}

function inferirLooksPorPecasFotoReal(pecas) {
    const alvo = new Set((pecas || []).filter(Boolean));
    if (!alvo.size) return [];

    return obterTodosLooks()
        .map(look => {
            const lookPecas = [...new Set((look.pecas || []).filter(Boolean))];
            const comuns = lookPecas.filter(id => alvo.has(id)).length;
            if (!comuns) return null;
            const faltando = [...alvo].filter(id => !lookPecas.includes(id)).length;
            const extras = lookPecas.filter(id => !alvo.has(id)).length;
            return {
                look,
                comuns,
                faltando,
                extras,
                exato: faltando === 0 && extras === 0,
            };
        })
        .filter(Boolean)
        .sort((a, b) => (
            Number(b.exato) - Number(a.exato)
            || a.faltando - b.faltando
            || a.extras - b.extras
            || b.comuns - a.comuns
            || String(a.look.id).localeCompare(String(b.look.id), 'pt-BR', { numeric: true })
        ))
        .slice(0, 30);
}

function atualizarLooksInferidosFotoReal() {
    const select = document.getElementById('foto-real-look');
    if (!select) return;

    const valorAnterior = select.value;
    const pecas = app.pecasSelecionadasFotoReal || [];
    const candidatos = inferirLooksPorPecasFotoReal(pecas);
    const texto = document.getElementById('foto-real-inferencia');

    select.innerHTML = '<option value="">Não vincular a um look</option>' + candidatos.map(item => {
        const look = item.look;
        const detalhe = item.exato ? 'peças exatas' : `${item.comuns} peça${item.comuns === 1 ? '' : 's'} em comum`;
        return `<option value="${escapeHtml(look.id)}">${escapeHtml(look.id)} · ${escapeHtml(detalhe)}</option>`;
    }).join('');

    const candidatoExato = candidatos.find(item => item.exato);
    if (candidatoExato) {
        select.value = candidatoExato.look.id;
    } else if (valorAnterior && candidatos.some(item => String(item.look.id) === String(valorAnterior))) {
        select.value = valorAnterior;
    }

    if (texto) {
        if (!pecas.length) {
            texto.textContent = 'Marque as peças da foto para inferir o look automaticamente.';
        } else if (!candidatos.length) {
            texto.textContent = 'Nenhum look encontrado com essas peças. Você pode salvar a foto sem vincular.';
        } else if (candidatos[0].exato) {
            texto.textContent = `Look inferido: ${candidatos[0].look.id} (peças exatas).`;
        } else {
            texto.textContent = `${candidatos.length} look${candidatos.length === 1 ? '' : 's'} encontrado${candidatos.length === 1 ? '' : 's'}; escolha o mais adequado.`;
        }
    }
}

function salvarFotoReal() {
    if (!app.fotoRealTemporaria) {
        avisar('Tire ou escolha uma foto primeiro.');
        return;
    }

    const data = document.getElementById('foto-real-data')?.value || obterHojeISO();
    const lookId = document.getElementById('foto-real-look')?.value || '';
    const pecas = [...new Set(app.pecasSelecionadasFotoReal || [])];
    const id = `foto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const foto = {
        id,
        data,
        pecas,
        lookId,
        lookIds: lookId ? [lookId] : [],
        foto: app.fotoRealTemporaria,
        origem: 'app',
        criadoEm: new Date().toISOString(),
    };

    app.fotosReais = ordenarFotosReais([foto, ...app.fotosReais]);

    try {
        salvarDados();
    } catch (erro) {
        app.fotosReais = app.fotosReais.filter(item => item.id !== id);
        avisar(erro?.message || 'Não foi possível salvar a foto real.');
        return;
    }

    app.fotoRealTemporaria = null;
    app.pecasSelecionadasFotoReal = [];
    fecharNovaFotoReal();
    renderGaleriaFotosReais();
}

async function salvarLookHistorico() {
    try {
        await salvarLookHistoricoInterno();
    } catch (erro) {
        console.error('Nao foi possivel salvar o look.', erro);
        avisar(erro?.message || 'Nao foi possivel salvar o look.');
    }
}

async function salvarLookHistoricoInterno() {
    const dia = app.diaCriacaoLookHistorico;
    const pecas = app.pecasSelecionadasLookHistorico[dia] || [];
    const modo = obterModoLookHistorico();
    const lookExistenteId = document.getElementById('look-historico-look-existente')?.value || '';
    const lookExistente = modo === 'substituir' ? obterLookPorId(lookExistenteId) : null;
    const indicador = modo === 'substituir'
        ? obterIndicadorLook(lookExistente, lookExistenteId)
        : document.getElementById('look-historico-indicador').value;

    if (pecas.length < 2) {
        avisar('Selecione pelo menos 2 peças.');
        return;
    }
    if (modo === 'substituir' && !lookExistente) {
        avisar('Selecione o look existente que sera substituido.');
        return;
    }
    if (!indicador) {
        avisar('Selecione o indicador.');
        return;
    }

    const id = modo === 'substituir' ? lookExistenteId : gerarProximoIdLook(indicador);
    const lookFavoritoAnterior = app.looksFavoritos[id];
    const registroHistorico = app.historico.find(registro => {
        const mesmoDia = obterDiaRegistro(registro) === dia;
        const pecasRegistro = new Set(registro.pecas || []);
        return mesmoDia && pecas.every(pecaId => pecasRegistro.has(pecaId));
    });
    const registroHistoricoAnterior = registroHistorico ? {
        ...registroHistorico,
        lookIds: [...(registroHistorico.lookIds || [])],
        looksIgnorados: [...(registroHistorico.looksIgnorados || [])],
    } : null;
    const dataCriacao = modo === 'substituir'
        ? (normalizarDataHistorico(obterDataCriacaoLook(lookExistente))?.slice(0, 10) || '')
        : (document.getElementById('look-historico-data').value || dia);
    const dataAlteracao = modo === 'substituir'
        ? (document.getElementById('look-historico-data-alteracao').value || dia)
        : '';
    const situacao = document.getElementById('look-historico-situacao').value;
    const htt = document.getElementById('look-historico-htt').value;
    const codigosOcasiao = [...document.getElementById('look-historico-ocasiao').selectedOptions].map(option => option.value);
    const previewMontada = document.getElementById('look-historico-foto-montada');
    const fotoMontada = app.fotoMontadaLookHistorico
        || (previewMontada && previewMontada.style.display !== 'none' ? previewMontada.src : '')
        || '';
    const foto = (await lerFotoLookHistorico()) || fotoMontada || '';
    const ocasioes = codigosOcasiao
        .map(codigo => app.mapaOcasioes[codigo] ? { codigo, ...app.mapaOcasioes[codigo] } : null)
        .filter(Boolean);
    const basicosOriginais = lookExistente?.basicos || {};
    const calculados = calcularDadosLookPorPecas(pecas, indicador);
    const historicoEdicoes = modo === 'substituir'
        ? registrarHistoricoEdicaoLook(lookExistente, id, pecas, 'historico')
        : obterListaHistoricoEdicoesLook(lookExistente);
    const editadoEm = modo === 'substituir' ? new Date().toISOString() : lookExistente?.editadoEm;

    app.looksFavoritos[id] = {
        ...(lookExistente || {}),
        id,
        nome: id,
        pecas: [...pecas],
        pecas_sugeridas: lookExistente?.pecas_sugeridas || [],
        ocasioes,
        ocasiao: ocasioes.map(item => item.descricao).join(', '),
        situacao,
        indicador,
        HTT: htt,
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
        foto: foto || lookExistente?.foto || `fotos/${indicador}/${id}.webp`,
        historicoEdicoes: historicoEdicoes.length ? historicoEdicoes : undefined,
        editadoEm,
        editadoLocalmente: modo === 'substituir' ? true : lookExistente?.editadoLocalmente,
        substituiLookBase: modo === 'substituir' || undefined,
        substituidoEm: dataAlteracao || undefined,
        basicos: {
            ...basicosOriginais,
            ID: id,
            ID1: pecas[0] || '',
            ID2: pecas[1] || '',
            ID3: pecas[2] || '',
            'situação': situacao,
            Indicador: indicador,
            'Data criação': dataCriacao,
            'Data ult alt': dataAlteracao || basicosOriginais['Data ult alt'] || '',
            HTT: htt,
        },
    };

    vincularLookAoHistorico(dia, id, pecas);

    try {
        salvarDados();
    } catch (erro) {
        if (lookFavoritoAnterior) {
            app.looksFavoritos[id] = lookFavoritoAnterior;
        } else {
            delete app.looksFavoritos[id];
        }
        if (registroHistorico && registroHistoricoAnterior) {
            Object.assign(registroHistorico, registroHistoricoAnterior);
        }
        throw erro;
    }
    preencherSelectLooks();
    preencherFiltrosOcasiao();
    renderLooks(obterTodosLooks().filter(lookPassaNosFiltros));
    app.pecasSelecionadasLookHistorico[dia] = [];
    renderDetalheHistorico(obterRegistrosHistoricoEntre(dia, dia));

    avisar(modo === 'substituir'
        ? `Look ${id} atualizado localmente. Essa alteracao nao sera sobrescrita ao recarregar a base.`
        : `Look ${id} criado com sucesso.`, 'sucesso');
    fecharModal();
}

function vincularLookAoHistorico(dia, lookId, pecasLook) {
    const alvo = app.historico.find(registro => {
        const mesmoDia = obterDiaRegistro(registro) === dia;
        const pecasRegistro = new Set(registro.pecas || []);
        return mesmoDia && pecasLook.every(id => pecasRegistro.has(id));
    });

    if (!alvo) return;

    const lookIds = new Set([alvo.lookId, ...(alvo.lookIds || [])].filter(Boolean));
    lookIds.add(lookId);
    alvo.lookId = alvo.lookId || lookId;
    alvo.lookIds = [...lookIds];
    alvo.looksIgnorados = [...obterIdsLooksIgnoradosRegistro(alvo)]
        .filter(id => normalizarTexto(id) !== normalizarTexto(lookId));
    alvo.alteradoEm = new Date().toISOString();
}

function lerFotoLookHistorico() {
    const arquivo = document.getElementById('look-historico-foto')?.files?.[0];
    if (!arquivo) return Promise.resolve('');

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Não consegui ler a foto do look.'));
        reader.readAsDataURL(arquivo);
    });
}

function obterLookIdsRegistro(registro) {
    const ignorados = obterIdsLooksIgnoradosRegistro(registro);
    return [...new Set([registro.lookId, ...(registro.lookIds || [])]
        .filter(Boolean)
        .filter(id => !ignorados.has(normalizarTexto(id))))];
}

function obterIdsLooksIgnoradosRegistro(registro) {
    return new Set([
        ...(Array.isArray(registro?.looksIgnorados) ? registro.looksIgnorados : []),
        ...(Array.isArray(registro?.looks_ignorados) ? registro.looks_ignorados : []),
    ].map(id => normalizarTexto(id)).filter(Boolean));
}

function agruparRegistrosPorDia(registros) {
    return registros.reduce((grupos, reg) => {
        const dia = obterDiaRegistro(reg);
        if (!dia) return grupos;
        grupos[dia] = grupos[dia] || [];
        grupos[dia].push(reg);
        return grupos;
    }, {});
}

function obterRegistrosHistoricoEntre(inicio, fim) {
    return obterRegistrosHistoricoAtivos(app.historico).filter(reg => {
        const dia = obterDiaRegistro(reg);
        return dia && dia >= inicio && dia <= fim;
    });
}

function obterDiaRegistro(registro) {
    return normalizarDataHistorico(registro.data)?.slice(0, 10) || null;
}

function obterDataReferenciaHistorico() {
    const dias = obterRegistrosHistoricoAtivos(app.historico)
        .map(obterDiaRegistro)
        .filter(Boolean)
        .sort();

    if (dias.length === 0) return null;

    const ultimoDia = dias[dias.length - 1];
    return new Date(`${ultimoDia}T12:00:00`);
}

function obterIntervaloCompletoHistorico() {
    const dias = obterRegistrosHistoricoAtivos(app.historico)
        .map(obterDiaRegistro)
        .filter(Boolean)
        .sort();

    if (dias.length === 0) return null;

    return {
        inicio: dias[0],
        fim: dias[dias.length - 1],
    };
}

function preencherDatasHistorico(inicio, fim) {
    const campoInicio = document.getElementById('historico-data-inicio');
    const campoFim = document.getElementById('historico-data-fim');

    if (campoInicio) campoInicio.value = inicio || '';
    if (campoFim) campoFim.value = fim || '';
}

function atualizarResumoPeriodo(registros, inicio, fim) {
    const resumo = document.getElementById('resumo-periodo-historico');
    if (!resumo) return;

    if (!inicio || !fim) {
        resumo.textContent = 'Nenhum histórico carregado ainda.';
        return;
    }

    const totalUsos = obterRegistrosUso(registros).length;
    const totalAgendamentos = registros.filter(registroEhAgendamento).length;
    const complementoAgendamentos = totalAgendamentos ? ` e ${totalAgendamentos} agendamento(s)` : '';
    resumo.textContent = `${totalUsos} uso(s)${complementoAgendamentos} entre ${formatarDataBR(inicio)} e ${formatarDataBR(fim)}.`;
}

function marcarFiltroPeriodoHistorico(valor) {
    const botoes = document.querySelectorAll('#historico .filtro-btn');
    botoes.forEach(botao => botao.classList.remove('ativo'));

    const textoEsperado = {
        '7': 'Últimos 7 dias',
        '14': 'Últimos 14 dias',
        '30': 'Últimos 30 dias',
        todos: 'Todo histórico',
    }[valor];

    if (!textoEsperado) return;

    [...botoes].find(botao => botao.textContent.trim() === textoEsperado)?.classList.add('ativo');
}

function formatarDataInput(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

function formatarMesInput(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    return `${ano}-${mes}`;
}

function formatarDataBR(dataISO) {
    if (!dataISO) return '';
    const [ano, mes, dia] = dataISO.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
}

