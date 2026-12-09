/* ==================== MODULO: IMPORTACAO ====================
   Parte do antigo js/app.js, separada por dominio para facilitar
   manutencao. Os scripts continuam classicos e compartilham o escopo
   global por causa dos handlers inline do index.html. */

function configurarEventosHistorico() {
    const eventos = [
        ['historico-periodo-7', () => atualizarHistoricoPeriodo(7)],
        ['historico-periodo-14', () => atualizarHistoricoPeriodo(14)],
        ['historico-periodo-30', () => atualizarHistoricoPeriodo(30)],
        ['historico-periodo-todos', atualizarHistoricoCompleto],
        ['historico-consultar-datas', consultarHistoricoPorDatas],
        ['historico-importar-arquivo', importarHistoricoArquivo],
        ['filtro-sem-uso-tipo', evento => atualizarFiltroSemUso('tipo', evento), 'change'],
        ['filtro-sem-uso-local', evento => atualizarFiltroSemUso('local', evento), 'change'],
        ['filtro-sem-uso-situacao', evento => atualizarFiltroSemUso('situacao', evento), 'change'],
        ['filtro-sem-uso-tempo', evento => atualizarFiltroSemUso('tempo', evento), 'change'],
        ['calendario-mes-anterior', () => navegarMesCalendarioHistorico(-1)],
        ['calendario-mes-proximo', () => navegarMesCalendarioHistorico(1)],
    ];

    eventos.forEach(([id, acao, evento = 'click']) => {
        const botao = document.getElementById(id);
        if (!botao || botao.dataset.eventoConfigurado === 'true') return;

        botao.addEventListener(evento, acao);
        botao.dataset.eventoConfigurado = 'true';
    });
}

async function importarHistoricoArquivo() {
    const input = document.getElementById('arquivo-historico');
    const arquivo = input?.files?.[0];

    if (!arquivo) {
        avisar('Escolha um arquivo de histórico primeiro.');
        return;
    }

    atualizarStatusImportacao('Lendo arquivo...');

    try {
        const linhas = await lerTabelaHistorico(arquivo);
        const registros = normalizarLinhasHistorico(linhas);

        if ((registros.ignorados || 0) > 0) {
            avisar(`${registros.ignorados} linha(s) não tinham data ou peça/look reconhecido e foram ignoradas.`);
        }

        const plano = prepararImportacaoHistorico(registros);
        if (plano.conflitos.length > 0) {
            app.importacaoHistoricoPendente = { ...plano, ignorados: registros.ignorados || 0 };
            mostrarConflitosImportacaoHistorico();
            atualizarStatusImportacao(`${plano.conflitos.length} dia(s) precisam de revisão antes de importar.`, 'erro');
            return;
        }

        const resultado = aplicarPlanoImportacaoHistorico(plano);
        finalizarImportacaoHistorico(resultado, registros.ignorados || 0);

        input.value = '';
    } catch (erro) {
        console.error('Erro ao importar histórico:', erro);
        atualizarStatusImportacao(`Não consegui importar: ${erro.message}`, 'erro');
        avisar(`Não consegui importar esse arquivo: ${erro.message}`);
    }
}

async function lerTabelaHistorico(arquivo) {
    const nome = arquivo.name.toLowerCase();

    if (nome.endsWith('.json')) {
        const dados = JSON.parse(await arquivo.text());
        return Array.isArray(dados) ? dados : dados.historico || [];
    }

    if (nome.endsWith('.csv')) {
        return csvParaObjetos(await arquivo.text());
    }

    if (nome.endsWith('.xlsx') || nome.endsWith('.xlsm')) {
        const buffer = await arquivo.arrayBuffer();
        return xlsxParaObjetos(buffer);
    }

    throw new Error('use um arquivo .xlsm, .xlsx, .csv ou .json.');
}

function normalizarLinhasHistorico(linhas) {
    const registros = [];
    let ignorados = 0;

    linhas.forEach(linha => {
        const registro = normalizarRegistroHistorico(linha);
        if (registro) {
            registros.push(registro);
        } else {
            ignorados++;
        }
    });

    registros.ignorados = ignorados;
    return registros;
}

function normalizarRegistroHistorico(linha) {
    if (!linha || typeof linha !== 'object') return null;

    const campos = mapearCamposNormalizados(linha);
    const data = normalizarDataHistorico(
        campos.data || campos.dia || campos.date || campos.datauso || campos.dataregistro || linha.data
    );

    const lookIds = extrairIdsLooks(linha);
    const lookId = lookIds[0] || normalizarLookId(
        campos.look || campos.lookid || campos.idlook || campos.look_id || linha.lookId
    );
    const lookIdsNormalizados = [...new Set([lookId, ...lookIds].filter(Boolean))];

    const pecas = extrairIdsPecas(linha);
    const pecasValidas = [...new Set(pecas)];

    if (!data || (pecasValidas.length === 0 && lookIdsNormalizados.length === 0)) return null;

    return {
        data,
        pecas: pecasValidas,
        lookId: lookId || null,
        lookIds: lookIdsNormalizados,
        alteradoEm: new Date().toISOString(),
    };
}

function mapearCamposNormalizados(linha) {
    const campos = {};

    Object.entries(linha).forEach(([chave, valor]) => {
        const chaveNormalizada = normalizarTexto(chave);
        campos[chaveNormalizada] = valor;
    });

    return campos;
}

function normalizarTexto(texto) {
    return AppUtils.normalizarTexto(texto);
}

function corrigirTextoMojibake(texto) {
    return AppUtils.corrigirTextoMojibake(texto);
}

function normalizarDataHistorico(valor) {
    if (!valor && valor !== 0) return null;

    if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
        return criarDataMeioDia(valor.getFullYear(), valor.getMonth(), valor.getDate());
    }

    if (typeof valor === 'number') {
        const dataExcel = new Date(Math.round((valor - 25569) * 86400 * 1000));
        return criarDataMeioDia(dataExcel.getUTCFullYear(), dataExcel.getUTCMonth(), dataExcel.getUTCDate());
    }

    const texto = String(valor).trim();
    const numeroExcel = Number(texto.replace(',', '.'));
    if (/^\d+([,.]\d+)?$/.test(texto) && numeroExcel > 25000) {
        return normalizarDataHistorico(numeroExcel);
    }

    const dataBR = texto.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
    if (dataBR) {
        const ano = Number(dataBR[3].length === 2 ? `20${dataBR[3]}` : dataBR[3]);
        return criarDataMeioDia(ano, Number(dataBR[2]) - 1, Number(dataBR[1]));
    }

    const dataISO = texto.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})/);
    if (dataISO) {
        return criarDataMeioDia(Number(dataISO[1]), Number(dataISO[2]) - 1, Number(dataISO[3]));
    }

    const data = new Date(texto);
    if (!Number.isNaN(data.getTime())) {
        return criarDataMeioDia(data.getFullYear(), data.getMonth(), data.getDate());
    }

    return null;
}

function criarDataMeioDia(ano, mes, dia) {
    return new Date(ano, mes, dia, 12, 0, 0).toISOString();
}

function normalizarLookId(valor) {
    if (!valor) return null;

    return extrairCodigosLook(valor)[0] || null;
}

// IDs de peças também têm letras e números (ex.: ID0292), mas nunca são looks.
function extrairCodigosLook(valor) {
    const texto = String(valor || '').toUpperCase();
    const codigos = texto.match(/\b(?:LOOK_\d+|[A-Z]{1,4}\d{4})\b/g) || [];
    return [...new Set(codigos.filter(codigo => !/^ID\d{4}$/.test(codigo)))];
}

function extrairIdsLooks(linha) {
    const ids = [];

    Object.entries(linha).forEach(([chave, valor]) => {
        if (valor === null || valor === undefined) return;

        const chaveNormalizada = normalizarTexto(chave);
        if (!chaveNormalizada.includes('look')) return;

        ids.push(...extrairCodigosLook(valor));
    });

    return [...new Set(ids)];
}

function extrairIdsPecas(linha) {
    const ids = [];

    Object.entries(linha).forEach(([chave, valor]) => {
        if (valor === null || valor === undefined) return;

        const chaveNormalizada = normalizarTexto(chave);
        const texto = String(valor).toUpperCase();

        if (chaveNormalizada.includes('look')) return;

        const encontrados = texto.match(/\bID\d{4}\b/g) || [];
        ids.push(...encontrados);
    });

    return [...new Set(ids)];
}

function mesclarHistorico(registros) {
    const resultado = {
        adicionados: 0,
        duplicados: 0,
        ignorados: registros.ignorados || 0,
    };

    registros.forEach(registro => {
        const mesclou = mesclarRegistroHistorico(registro);
        if (!mesclou) {
            resultado.duplicados++;
            return;
        }
        resultado.adicionados++;
    });

    return resultado;
}

function prepararImportacaoHistorico(registros) {
    const registrosValidos = (registros || [])
        .map(normalizarRegistroUso)
        .filter(Boolean);
    const existentesPorDia = agruparRegistrosPorDia(obterRegistrosUso(app.historico || []));
    const importadosPorDia = agruparRegistrosPorDia(registrosValidos);
    const automaticos = [];
    const conflitos = [];

    Object.entries(importadosPorDia).forEach(([dia, importados]) => {
        const existentes = existentesPorDia[dia] || [];
        if (existentes.length === 0) {
            automaticos.push(...importados);
            return;
        }

        if (diaTemDiferencasHistorico(existentes, importados)) {
            conflitos.push({ dia, existentes, importados, decisao: 'manter' });
        } else {
            automaticos.push(...importados);
        }
    });

    return { automaticos, conflitos };
}

function diaTemDiferencasHistorico(existentes, importados) {
    // chaveRegistroHistorico usa somente os looks gravados no registro.
    // Looks inferidos pelas pecas nao participam da comparacao de importacao.
    const chavesExistentes = new Set((existentes || []).map(chaveRegistroHistorico));
    const chavesImportados = new Set((importados || []).map(chaveRegistroHistorico));
    if (chavesExistentes.size !== chavesImportados.size) return true;
    return [...chavesImportados].some(chave => !chavesExistentes.has(chave));
}

function aplicarPlanoImportacaoHistorico(plano) {
    const resultado = {
        adicionados: 0,
        duplicados: 0,
        substituidos: 0,
        mantidos: 0,
    };

    (plano.automaticos || []).forEach(registro => {
        if (mesclarRegistroHistorico(registro)) {
            resultado.adicionados++;
        } else {
            resultado.duplicados++;
        }
    });

    (plano.conflitos || []).forEach(conflito => {
        const decisao = conflito.decisao || 'manter';
        if (decisao === 'manter') {
            resultado.mantidos += (conflito.importados || []).length;
            return;
        }

        if (decisao === 'substituir') {
            app.historico = (app.historico || []).filter(registro => obterDiaRegistro(registro) !== conflito.dia);
            (conflito.importados || []).forEach(registro => {
                app.historico.push({ ...registro, alteradoEm: new Date().toISOString() });
                resultado.substituidos++;
            });
            return;
        }

        (conflito.importados || []).forEach(registro => {
            if (mesclarRegistroHistorico(registro)) {
                resultado.adicionados++;
            } else {
                resultado.duplicados++;
            }
        });
    });

    return resultado;
}

function finalizarImportacaoHistorico(resultado, ignorados = 0) {
    salvarDados();
    aplicarFiltroHistoricoAtivo();
    atualizarStatusImportacao(
        `Importação concluída: ${resultado.adicionados} novo(s), ${resultado.substituidos || 0} substituído(s), ${resultado.duplicados} duplicado(s) ignorado(s), ${resultado.mantidos || 0} mantido(s) no app${ignorados ? `, ${ignorados} linha(s) ignorada(s)` : ''}.`,
        'sucesso'
    );
}

function mostrarConflitosImportacaoHistorico() {
    const pendente = app.importacaoHistoricoPendente;
    const modal = document.getElementById('modal-conflitos-historico');
    const lista = document.getElementById('lista-conflitos-historico');
    if (!pendente || !modal || !lista) return;

    lista.innerHTML = pendente.conflitos.map((conflito, indice) => `
        <div class="conflito-historico-dia">
            <div class="conflito-historico-topo">
                <strong>${formatarDataBR(conflito.dia)}</strong>
                <span>${conflito.existentes.length} registro(s) no app · ${conflito.importados.length} registro(s) no arquivo</span>
            </div>
            <div class="conflito-historico-comparacao">
                <div>
                    <span>Atual no app</span>
                    ${resumirRegistrosHistoricoConflito(conflito.existentes)}
                </div>
                <div>
                    <span>Arquivo importado</span>
                    ${resumirRegistrosHistoricoConflito(conflito.importados)}
                </div>
            </div>
            <label>
                O que fazer neste dia?
                <select data-decisao-conflito-historico="${indice}">
                    <option value="manter">Manter como está no app</option>
                    <option value="adicionar">Adicionar registros do arquivo</option>
                    <option value="substituir">Substituir este dia pelo arquivo</option>
                </select>
            </label>
        </div>
    `).join('');

    abrirModalEmpilhado(modal);
}

function resumirRegistrosHistoricoConflito(registros) {
    if (!registros?.length) return '<p class="texto-ajuda">Nenhum registro.</p>';

    const chavesPecas = registros.map(registro => [...(registro.pecas || [])].sort().join(','));
    const mesmasPecas = chavesPecas.length > 1 && new Set(chavesPecas).size === 1;

    return `
        ${mesmasPecas ? '<p class="texto-ajuda conflito-historico-nota">As linhas abaixo usam as mesmas peças; a diferença está no look vinculado ao registro.</p>' : ''}
        <ul>
            ${registros.slice(0, 4).map((registro, indice) => {
                const looks = obterLookIdsRegistro(registro);
                const pecas = registro.pecas || [];
                const rotulo = looks.length
                    ? `Look vinculado: ${escapeHtml(looks.join(', '))}`
                    : 'Registro sem look vinculado';
                return `<li><strong>${indice + 1}. ${rotulo}</strong><br><span>${pecas.length} peça(s): ${escapeHtml(pecas.slice(0, 6).join(', '))}${pecas.length > 6 ? '...' : ''}</span></li>`;
            }).join('')}
            ${registros.length > 4 ? `<li>...mais ${registros.length - 4} registro(s)</li>` : ''}
        </ul>
    `;
}

function cancelarImportacaoHistoricoComConflitos() {
    app.importacaoHistoricoPendente = null;
    fecharModalEspecifico(document.getElementById('modal-conflitos-historico'));
    const input = document.getElementById('arquivo-historico');
    if (input) input.value = '';
    atualizarStatusImportacao('Importação cancelada. Nenhuma alteração foi aplicada.', 'erro');
}

function confirmarImportacaoHistoricoComConflitos() {
    const pendente = app.importacaoHistoricoPendente;
    if (!pendente) return;

    document.querySelectorAll('[data-decisao-conflito-historico]').forEach(select => {
        const indice = Number(select.dataset.decisaoConflitoHistorico);
        if (pendente.conflitos[indice]) {
            pendente.conflitos[indice].decisao = select.value;
        }
    });

    const resultado = aplicarPlanoImportacaoHistorico(pendente);
    app.importacaoHistoricoPendente = null;
    fecharModalEspecifico(document.getElementById('modal-conflitos-historico'));
    const input = document.getElementById('arquivo-historico');
    if (input) input.value = '';
    finalizarImportacaoHistorico(resultado, pendente.ignorados || 0);
}

function normalizarRegistroUso(registro) {
    if (!registro || typeof registro !== 'object') return null;

    const data = normalizarDataHistorico(registro.data);
    const pecas = [...new Set(Array.isArray(registro.pecas) ? registro.pecas : [])];
    const lookIds = [...new Set([registro.lookId, ...(Array.isArray(registro.lookIds) ? registro.lookIds : [])].filter(Boolean))];
    const alteradoEm = registro.alteradoEm || registro.updatedAt || registro.updated_at || registro.criadoEm || '';

    if (!data || (pecas.length === 0 && lookIds.length === 0)) return null;

    return {
        ...registro,
        data,
        pecas,
        lookId: lookIds[0] || null,
        lookIds,
        alteradoEm,
    };
}

function chaveRegistroHistoricoBase(registro) {
    const dia = normalizarDataHistorico(registro.data)?.slice(0, 10) || '';
    const pecas = [...(registro.pecas || [])].sort().join(',');
    const tipo = registroEhAgendamento(registro) ? TIPO_REGISTRO_AGENDAMENTO : 'uso';
    return `${dia}|${tipo}|${pecas}`;
}

function mesclarRegistroHistorico(registro) {
    const normalizado = normalizarRegistroUso(registro);
    if (!normalizado) return false;

    const chaveCompleta = chaveRegistroHistorico(normalizado);
    const existenteCompleto = app.historico.find(item => chaveRegistroHistorico(item) === chaveCompleta);
    if (existenteCompleto) return false;

    app.historico.push(normalizado);
    return true;
}

function chaveRegistroHistorico(registro) {
    const dia = normalizarDataHistorico(registro.data)?.slice(0, 10) || '';
    const pecas = [...(registro.pecas || [])].sort().join(',');
    const looks = [...new Set([registro.lookId, ...(registro.lookIds || [])].filter(Boolean))].sort().join(',');
    const tipo = registroEhAgendamento(registro) ? TIPO_REGISTRO_AGENDAMENTO : 'uso';
    return `${dia}|${tipo}|${pecas}|${looks}`;
}

function csvParaObjetos(texto) {
    const delimitador = detectarDelimitadorCSV(texto);
    const linhas = [];
    let linha = [];
    let valor = '';
    let dentroAspas = false;

    for (let i = 0; i < texto.length; i++) {
        const char = texto[i];
        const proximo = texto[i + 1];

        if (char === '"' && dentroAspas && proximo === '"') {
            valor += '"';
            i++;
        } else if (char === '"') {
            dentroAspas = !dentroAspas;
        } else if (char === delimitador && !dentroAspas) {
            linha.push(valor.trim());
            valor = '';
        } else if ((char === '\n' || char === '\r') && !dentroAspas) {
            if (char === '\r' && proximo === '\n') i++;
            linha.push(valor.trim());
            if (linha.some(celula => celula !== '')) linhas.push(linha);
            linha = [];
            valor = '';
        } else {
            valor += char;
        }
    }

    linha.push(valor.trim());
    if (linha.some(celula => celula !== '')) linhas.push(linha);

    return matrizParaObjetos(linhas);
}

function detectarDelimitadorCSV(texto) {
    const primeiraLinha = texto.split(/\r?\n/).find(linha => linha.trim()) || '';
    const candidatos = [';', ',', '\t'];

    return candidatos
        .map(delimitador => ({
            delimitador,
            total: primeiraLinha.split(delimitador).length,
        }))
        .sort((a, b) => b.total - a.total)[0].delimitador;
}

async function xlsxParaObjetos(buffer) {
    const arquivos = await lerZipBasico(buffer);
    const sharedStrings = obterSharedStrings(arquivos['xl/sharedStrings.xml']);
    const caminhoPlanilha = obterCaminhoPlanilhaRegistro(arquivos);
    const xmlPlanilha = arquivos[caminhoPlanilha];

    if (!xmlPlanilha) {
        throw new Error('nao encontrei a aba registro dentro do .xlsx/.xlsm.');
    }

    const linhas = planilhaXmlParaMatriz(xmlPlanilha, sharedStrings);
    return matrizRegistroHistoricoParaObjetos(linhas);
}

async function lerZipBasico(buffer) {
    const bytes = new Uint8Array(buffer);
    const arquivos = {};
    const decoder = new TextDecoder('utf-8');
    let offset = 0;

    while (offset < bytes.length - 30) {
        const assinatura = lerUint32(bytes, offset);
        if (assinatura !== 0x04034b50) {
            offset++;
            continue;
        }

        const metodo = lerUint16(bytes, offset + 8);
        const tamanhoComprimido = lerUint32(bytes, offset + 18);
        const tamanhoNome = lerUint16(bytes, offset + 26);
        const tamanhoExtra = lerUint16(bytes, offset + 28);
        const inicioNome = offset + 30;
        const nome = decoder.decode(bytes.slice(inicioNome, inicioNome + tamanhoNome));
        const inicioDados = inicioNome + tamanhoNome + tamanhoExtra;
        const fimDados = inicioDados + tamanhoComprimido;
        const dados = bytes.slice(inicioDados, fimDados);

        if (!nome.endsWith('/')) {
            arquivos[nome] = await descomprimirZip(dados, metodo);
        }

        offset = fimDados;
    }

    return arquivos;
}

function lerUint16(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
}

function lerUint32(bytes, offset) {
    return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

async function descomprimirZip(dados, metodo) {
    if (metodo === 0) {
        return new TextDecoder('utf-8').decode(dados);
    }

    if (metodo !== 8 || typeof DecompressionStream === 'undefined') {
        throw new Error('este navegador não conseguiu ler o .xlsm/.xlsx. Salve a primeira aba como CSV e tente novamente.');
    }

    const stream = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buffer = await new Response(stream).arrayBuffer();
    return new TextDecoder('utf-8').decode(buffer);
}

function obterSharedStrings(xml = '') {
    const strings = [];
    const itens = xml.match(/<si[\s\S]*?<\/si>/g) || [];

    itens.forEach(item => {
        const textos = [...item.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
            .map(match => decodificarXml(match[1]));
        strings.push(textos.join(''));
    });

    return strings;
}

function obterCaminhoPrimeiraPlanilha(arquivos) {
    const workbook = arquivos['xl/workbook.xml'];
    const rels = arquivos['xl/_rels/workbook.xml.rels'];

    if (workbook && rels) {
        const sheet = workbook.match(/<sheet[^>]*r:id="([^"]+)"/);
        if (sheet) {
            const rel = new RegExp(`<Relationship[^>]*Id="${sheet[1]}"[^>]*Target="([^"]+)"`).exec(rels);
            if (rel) return `xl/${rel[1].replace(/^\/?xl\//, '')}`;
        }
    }

    return 'xl/worksheets/sheet1.xml';
}

function obterCaminhoPlanilhaRegistro(arquivos) {
    const workbook = arquivos['xl/workbook.xml'];
    const rels = arquivos['xl/_rels/workbook.xml.rels'];
    if (!workbook || !rels) return obterCaminhoPrimeiraPlanilha(arquivos);

    const sheets = [...workbook.matchAll(/<sheet\b[^>]*>/g)].map(match => {
        const tag = match[0];
        return {
            nome: decodificarXml(tag.match(/\bname="([^"]+)"/)?.[1] || ''),
            relId: tag.match(/\br:id="([^"]+)"/)?.[1] || '',
        };
    });
    const sheetRegistro = sheets.find(sheet => normalizarTexto(sheet.nome) === 'registro');
    if (!sheetRegistro?.relId) return '';

    const rel = new RegExp(`<Relationship[^>]*Id="${sheetRegistro.relId}"[^>]*Target="([^"]+)"`).exec(rels);
    if (!rel) return '';

    return normalizarCaminhoPlanilhaWorkbook(rel[1]);
}

function normalizarCaminhoPlanilhaWorkbook(target) {
    const semPrefixo = String(target || '').replace(/^\/?xl\//, '');
    return `xl/${semPrefixo.replace(/^\.\.\//, '')}`;
}

function matrizRegistroHistoricoParaObjetos(linhas) {
    return (linhas || []).map(linha => {
        const data = linha[colunaParaIndice('A')] || '';
        const diaSemana = linha[colunaParaIndice('B')] || '';
        const lookIds = extrairIdsLooksDasColunasRegistro(linha);
        const pecas = extrairIdsPecasDasColunasRegistro(linha);

        return {
            data,
            diaSemana,
            lookIds,
            pecas,
            origem: 'excel-registro',
        };
    });
}

function extrairIdsLooksDasColunasRegistro(linha) {
    const ids = [];
    // Os blocos da aba Registro podem mudar de posição. Preserva todos os looks
    // informados na linha, sem depender das colunas do modelo original.
    (linha || []).forEach(valor => {
        if (!valorVisivel(valor)) return;
        ids.push(...extrairCodigosLook(valor));
    });
    return [...new Set(ids)];
}

function extrairIdsPecasDasColunasRegistro(linha) {
    const ids = [];
    (linha || []).forEach(valor => {
        if (!valorVisivel(valor)) return;
        const encontrados = String(valor).toUpperCase().match(/\bID\d{4}\b/g) || [];
        ids.push(...encontrados);
    });
    return [...new Set(ids)];
}

function planilhaXmlParaMatriz(xml, sharedStrings) {
    const linhas = [];
    const linhasXml = xml.match(/<row[\s\S]*?<\/row>/g) || [];

    linhasXml.forEach(rowXml => {
        const linha = [];
        const celulas = rowXml.match(/<c[\s\S]*?<\/c>/g) || [];

        celulas.forEach(celulaXml => {
            const referencia = celulaXml.match(/r="([A-Z]+)\d+"/);
            const indiceColuna = referencia ? colunaParaIndice(referencia[1]) : linha.length;
            linha[indiceColuna] = obterValorCelula(celulaXml, sharedStrings);
        });

        linhas.push(linha.map(valor => valor ?? ''));
    });

    return linhas;
}

function colunaParaIndice(coluna) {
    return coluna.split('').reduce((total, letra) => total * 26 + letra.charCodeAt(0) - 64, 0) - 1;
}

function obterValorCelula(celulaXml, sharedStrings) {
    const tipo = celulaXml.match(/t="([^"]+)"/)?.[1];

    if (tipo === 'inlineStr') {
        return decodificarXml(celulaXml.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] || '');
    }

    const valor = celulaXml.match(/<v>([\s\S]*?)<\/v>/)?.[1] || '';
    if (tipo === 's') return sharedStrings[Number(valor)] || '';

    return decodificarXml(valor);
}

function matrizParaObjetos(linhas) {
    if (!linhas.length) return [];

    const cabecalhos = linhas[0].map((valor, index) => String(valor || `coluna_${index + 1}`).trim());

    return linhas.slice(1).map(linha => {
        const objeto = {};
        cabecalhos.forEach((cabecalho, index) => {
            objeto[cabecalho] = linha[index] ?? '';
        });
        return objeto;
    });
}

function decodificarXml(texto) {
    const mapa = {
        '&amp;': '&',
        '&lt;': '<',
        '&gt;': '>',
        '&quot;': '"',
        '&apos;': "'",
    };

    return String(texto || '').replace(/&(amp|lt|gt|quot|apos);/g, entidade => mapa[entidade] || entidade);
}

