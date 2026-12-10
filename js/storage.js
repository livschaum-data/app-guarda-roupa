/* ==================== ARMAZENAMENTO LOCAL VERSIONADO ====================
   Centraliza as chaves do localStorage, aplica versao de schema e guarda
   um snapshot completo no IndexedDB (incluindo fotos) para evitar perda de
   dados quando a cota do localStorage estoura.

   Este arquivo e um script classico (nao ES module) para continuar
   compativel com os handlers inline que ja existem no index.html.
   Em Node, o mesmo arquivo pode ser importado via require() nos testes. */

(function (raiz, factory) {
    const api = factory();

    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }

    if (raiz) {
        raiz.AppStorage = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const SCHEMA_VERSION = 2;
    const ENVELOPE = '__appStorage';
    const CHAVE_VERSAO = 'app_storage_schema_version';
    const PREFIXO_BACKUP = 'app_storage_backup_';

    const DB_NOME = 'guardaRoupaStorage';
    const DB_VERSAO = 1;
    const STORE_SNAPSHOTS = 'snapshots';
    const SNAPSHOT_ID = 'completo';

    const CHAVES = {
        pecasPersonalizadas: 'app_pecas_personalizadas',
        historico: 'app_historico',
        fotosReais: 'app_fotos_reais',
        looksFavoritos: 'app_looks_favs',
        ocasioesPersonalizadas: 'app_ocasioes_personalizadas',
        estadoFiltros: 'estadoFiltrosGuardaRoupa',
        temaVisual: 'temaVisualGuardaRoupa',
    };

    const FORMA_ESPERADA = {
        [CHAVES.pecasPersonalizadas]: 'objeto',
        [CHAVES.historico]: 'lista',
        [CHAVES.fotosReais]: 'lista',
        [CHAVES.looksFavoritos]: 'objeto',
        [CHAVES.ocasioesPersonalizadas]: 'objeto',
        [CHAVES.estadoFiltros]: 'objeto',
    };

    function valorVazio(forma) {
        return forma === 'lista' ? [] : {};
    }

    function formaValida(valor, forma) {
        if (forma === 'lista') return Array.isArray(valor);
        return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);
    }

    function clonar(valor) {
        return JSON.parse(JSON.stringify(valor));
    }

    function comTimeout(promessa, milissegundos, fallback) {
        return new Promise((resolve, reject) => {
            let concluido = false;
            const temporizador = setTimeout(() => {
                if (concluido) return;
                concluido = true;
                resolve(fallback);
            }, milissegundos);

            promessa.then(valor => {
                if (concluido) return;
                concluido = true;
                clearTimeout(temporizador);
                resolve(valor);
            }).catch(erro => {
                if (concluido) return;
                concluido = true;
                clearTimeout(temporizador);
                reject(erro);
            });
        });
    }

    function chaveEdicaoFoto(edicao) {
        if (!edicao || typeof edicao !== 'object') return '';
        if (edicao.id) return String(edicao.id);

        const pecas = [...(edicao.pecasAntes || edicao.pecas_antes || [])].sort().join(',');
        return `${edicao.editadoEm || edicao.editado_em || ''}|${pecas}|${edicao.fotoAntes || edicao.foto_antes || ''}`;
    }

    function criar(opcoes = {}) {
        const ls = opcoes.localStorage;
        const idb = opcoes.indexedDB;
        const agora = typeof opcoes.agora === 'function' ? opcoes.agora : () => new Date();

        let bancoPromessa = null;
        let filaSnapshot = Promise.resolve();
        let snapshotPendente = null;
        let gravandoSnapshot = false;

        function empacotar(dados) {
            return JSON.stringify({
                [ENVELOPE]: SCHEMA_VERSION,
                atualizadoEm: agora().toISOString(),
                dados,
            });
        }

        function desempacotar(bruto) {
            try {
                const valor = JSON.parse(bruto);
                if (valor && typeof valor === 'object' && Number.isFinite(Number(valor[ENVELOPE]))) {
                    return {
                        dados: valor.dados,
                        versao: Number(valor[ENVELOPE]),
                        envelope: true,
                    };
                }
                return { dados: valor, versao: 0, envelope: false };
            } catch (erro) {
                return { erro: true, detalhe: erro };
            }
        }

        function fazerBackup(chave, bruto) {
            if (!ls) return;
            try {
                const carimbo = agora().toISOString().replace(/[:.]/g, '-');
                ls.setItem(`${PREFIXO_BACKUP}${chave}_${carimbo}`, bruto);
            } catch (erro) {
                // Sem espaco para backup: segue sem bloquear a inicializacao.
            }
        }

        function migrarDados(chave, dados) {
            const forma = FORMA_ESPERADA[chave] || 'objeto';
            if (!formaValida(dados, forma)) return null;

            // Versao 1 -> 2: normaliza listas e mapas, removendo itens nulos.
            if (forma === 'lista') {
                return dados.filter(item => item !== null && item !== undefined);
            }

            return Object.fromEntries(
                Object.entries(dados).filter(([, item]) => item !== null && item !== undefined)
            );
        }

        function migrar() {
            const relatorio = { versao: SCHEMA_VERSION, migradas: [], invalidas: [], semAlteracao: [] };
            if (!ls) return relatorio;

            Object.keys(FORMA_ESPERADA).forEach(chave => {
                let bruto = null;
                try {
                    bruto = ls.getItem(chave);
                } catch (erro) {
                    relatorio.invalidas.push(chave);
                    return;
                }

                if (bruto === null || bruto === undefined) return;

                const lido = desempacotar(bruto);
                if (lido.erro) {
                    fazerBackup(chave, bruto);
                    try {
                        ls.setItem(chave, empacotar(valorVazio(FORMA_ESPERADA[chave])));
                    } catch (erro) { /* cota cheia */ }
                    relatorio.invalidas.push(chave);
                    return;
                }

                const dadosMigrados = migrarDados(chave, lido.dados);
                if (dadosMigrados === null) {
                    fazerBackup(chave, bruto);
                    try {
                        ls.setItem(chave, empacotar(valorVazio(FORMA_ESPERADA[chave])));
                    } catch (erro) { /* cota cheia */ }
                    relatorio.invalidas.push(chave);
                    return;
                }

                const precisaRegravar = !lido.envelope || lido.versao < SCHEMA_VERSION;
                if (precisaRegravar) {
                    try {
                        ls.setItem(chave, empacotar(dadosMigrados));
                        relatorio.migradas.push(chave);
                    } catch (erro) {
                        relatorio.invalidas.push(chave);
                    }
                } else {
                    relatorio.semAlteracao.push(chave);
                }
            });

            try {
                ls.setItem(CHAVE_VERSAO, String(SCHEMA_VERSION));
            } catch (erro) { /* cota cheia */ }

            return relatorio;
        }

        function lerJSON(chave, fallback) {
            if (!ls) return fallback;
            try {
                const bruto = ls.getItem(chave);
                if (bruto === null || bruto === undefined) return fallback;
                const lido = desempacotar(bruto);
                return lido.erro || lido.dados === undefined ? fallback : lido.dados;
            } catch (erro) {
                return fallback;
            }
        }

        function gravarJSON(chave, valor) {
            if (!ls) throw new Error('Armazenamento local indisponivel.');
            ls.setItem(chave, empacotar(valor));
            try {
                ls.setItem(CHAVE_VERSAO, String(SCHEMA_VERSION));
            } catch (erro) { /* nao impede a gravacao principal */ }
            return true;
        }

        function lerTexto(chave, fallback = '') {
            if (!ls) return fallback;
            try {
                return ls.getItem(chave) ?? fallback;
            } catch (erro) {
                return fallback;
            }
        }

        function gravarTexto(chave, valor) {
            if (!ls) throw new Error('Armazenamento local indisponivel.');
            ls.setItem(chave, String(valor));
            return true;
        }

        function remover(chave) {
            if (!ls) return;
            try {
                ls.removeItem(chave);
            } catch (erro) { /* ignora */ }
        }

        function tamanhoAproximado() {
            if (!ls) return 0;
            let total = 0;
            try {
                for (let i = 0; i < ls.length; i++) {
                    const chave = ls.key(i);
                    total += (chave || '').length + (ls.getItem(chave) || '').length;
                }
            } catch (erro) {
                return total;
            }
            return total;
        }

        function abrirBanco() {
            if (!idb) return Promise.reject(new Error('IndexedDB indisponivel.'));
            if (bancoPromessa) return bancoPromessa;

            const abertura = new Promise((resolve, reject) => {
                const requisicao = idb.open(DB_NOME, DB_VERSAO);
                requisicao.onupgradeneeded = () => {
                    const banco = requisicao.result;
                    if (!banco.objectStoreNames.contains(STORE_SNAPSHOTS)) {
                        banco.createObjectStore(STORE_SNAPSHOTS);
                    }
                };
                requisicao.onsuccess = () => resolve(requisicao.result);
                requisicao.onerror = () => reject(requisicao.error || new Error('Falha ao abrir IndexedDB.'));
            });

            bancoPromessa = comTimeout(abertura, 3000, null).then(banco => {
                if (!banco) throw new Error('IndexedDB nao respondeu a tempo.');
                return banco;
            });

            return bancoPromessa;
        }

        function gravarSnapshotNoBanco(dados) {
            return abrirBanco().then(banco => new Promise((resolve, reject) => {
                const transacao = banco.transaction(STORE_SNAPSHOTS, 'readwrite');
                transacao.objectStore(STORE_SNAPSHOTS).put({
                    versao: SCHEMA_VERSION,
                    atualizadoEm: agora().toISOString(),
                    dados,
                }, SNAPSHOT_ID);
                transacao.oncomplete = () => resolve(true);
                transacao.onerror = () => reject(transacao.error || new Error('Falha ao gravar snapshot.'));
                transacao.onabort = () => reject(transacao.error || new Error('Snapshot cancelado.'));
            }));
        }

        function salvarSnapshot(dados) {
            snapshotPendente = clonar(dados);
            if (gravandoSnapshot) return filaSnapshot;

            gravandoSnapshot = true;
            filaSnapshot = (async () => {
                let ultimoResultado = false;
                try {
                    while (snapshotPendente) {
                        const atual = snapshotPendente;
                        snapshotPendente = null;
                        ultimoResultado = await gravarSnapshotNoBanco(atual);
                    }
                } catch (erro) {
                    // IndexedDB pode estar bloqueado (modo privado). O localStorage
                    // continua sendo o fallback e a sincronizacao com a nuvem segue.
                    bancoPromessa = null;
                    ultimoResultado = false;
                } finally {
                    gravandoSnapshot = false;
                }
                return ultimoResultado;
            })();

            return filaSnapshot;
        }

        function lerSnapshot() {
            const leitura = abrirBanco().then(banco => new Promise((resolve, reject) => {
                const transacao = banco.transaction(STORE_SNAPSHOTS, 'readonly');
                const requisicao = transacao.objectStore(STORE_SNAPSHOTS).get(SNAPSHOT_ID);
                requisicao.onsuccess = () => {
                    const registro = requisicao.result;
                    if (!registro || !registro.dados) {
                        resolve(null);
                        return;
                    }
                    resolve(registro);
                };
                requisicao.onerror = () => reject(requisicao.error || new Error('Falha ao ler snapshot.'));
            }));

            return comTimeout(leitura, 3000, null).catch(() => {
                bancoPromessa = null;
                return null;
            });
        }

        return {
            SCHEMA_VERSION,
            CHAVES,
            migrar,
            lerJSON,
            gravarJSON,
            lerTexto,
            gravarTexto,
            remover,
            tamanhoAproximado,
            salvarSnapshot,
            lerSnapshot,
        };
    }

    /* Mescla apenas as fotos que o localStorage compactou. A identidade dos
       registros continua vindo do localStorage/Supabase; o snapshot so
       devolve os data URLs que nao caberiam na cota local. */
    function timestampLookSnapshot(look) {
        const valor = look?.editadoEm || look?.editado_em || look?.atualizadoEm || look?.atualizado_em || '';
        const timestamp = Date.parse(valor);
        return Number.isFinite(timestamp) ? timestamp : 0;
    }

    function mesclarFotosDoSnapshot(dados, snapshotDados) {
        const relatorio = { fotosReais: 0, looks: 0, edicoes: 0 };
        if (!dados || !snapshotDados) return relatorio;

        const fotosSnapshot = Array.isArray(snapshotDados.fotosReais) ? snapshotDados.fotosReais : [];
        if (Array.isArray(dados.fotosReais)) {
            if (dados.fotosReais.length === 0 && fotosSnapshot.length > 0) {
                dados.fotosReais = fotosSnapshot.filter(foto => foto && typeof foto === 'object' && foto.id);
                relatorio.fotosReais = dados.fotosReais.length;
            } else {
                const porId = new Map(fotosSnapshot.filter(foto => foto && foto.id).map(foto => [foto.id, foto]));
                dados.fotosReais.forEach(foto => {
                    if (!foto || !foto.id || foto.foto) return;
                    const fotoSalva = porId.get(foto.id);
                    if (fotoSalva && fotoSalva.foto) {
                        foto.foto = fotoSalva.foto;
                        relatorio.fotosReais++;
                    }
                });
            }
        }

        const looksSnapshot = snapshotDados.looksFavoritos && typeof snapshotDados.looksFavoritos === 'object'
            ? snapshotDados.looksFavoritos
            : {};

        Object.entries(dados.looksFavoritos || {}).forEach(([id, look]) => {
            const lookSalvo = looksSnapshot[id];
            if (!look || typeof look !== 'object' || !lookSalvo || typeof lookSalvo !== 'object') return;

            if (!look.foto && lookSalvo.foto && timestampLookSnapshot(lookSalvo) >= timestampLookSnapshot(look)) {
                look.foto = lookSalvo.foto;
                relatorio.looks++;
            }

            if (!Array.isArray(look.historicoEdicoes) || !Array.isArray(lookSalvo.historicoEdicoes)) return;

            const edicoesSalvas = new Map(
                lookSalvo.historicoEdicoes
                    .filter(edicao => edicao && typeof edicao === 'object')
                    .map(edicao => [chaveEdicaoFoto(edicao), edicao])
            );

            look.historicoEdicoes.forEach(edicao => {
                if (!edicao || typeof edicao !== 'object') return;
                const salva = edicoesSalvas.get(chaveEdicaoFoto(edicao));
                if (!salva) return;

                if (!edicao.fotoAntes && salva.fotoAntes) {
                    edicao.fotoAntes = salva.fotoAntes;
                    relatorio.edicoes++;
                }
                if (!edicao.foto_antes && salva.foto_antes) {
                    edicao.foto_antes = salva.foto_antes;
                    relatorio.edicoes++;
                }
            });
        });

        return relatorio;
    }

    function criarPadrao() {
        if (typeof window === 'undefined') return criar();
        try {
            return criar({
                localStorage: window.localStorage || undefined,
                indexedDB: window.indexedDB,
            });
        } catch (erro) {
            return criar();
        }
    }

    const padrao = criarPadrao();
    const api = {
        SCHEMA_VERSION,
        CHAVES,
        criar,
        mesclarFotosDoSnapshot,
    };

    if (padrao) Object.assign(api, padrao);

    return api;
});
