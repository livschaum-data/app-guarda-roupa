const test = require('node:test');
const assert = require('node:assert/strict');

const { criar, mesclarFotosDoSnapshot, SCHEMA_VERSION } = require('../../js/storage.js');

class MemoryStorage {
    constructor() {
        this.mapa = new Map();
    }

    get length() {
        return this.mapa.size;
    }

    key(indice) {
        return [...this.mapa.keys()][indice] ?? null;
    }

    getItem(chave) {
        return this.mapa.has(String(chave)) ? this.mapa.get(String(chave)) : null;
    }

    setItem(chave, valor) {
        this.mapa.set(String(chave), String(valor));
    }

    removeItem(chave) {
        this.mapa.delete(String(chave));
    }
}

class QuotaStorage extends MemoryStorage {
    setItem() {
        const erro = new Error('The quota has been exceeded.');
        erro.name = 'QuotaExceededError';
        throw erro;
    }
}

function criarStorage(localStorage = new MemoryStorage()) {
    return criar({
        localStorage,
        indexedDB: undefined,
        agora: () => new Date('2026-12-07T12:00:00.000Z'),
    });
}

test('grava e le JSON dentro de um envelope versionado', () => {
    const ls = new MemoryStorage();
    const storage = criarStorage(ls);

    assert.equal(storage.gravarJSON('app_historico', [{ data: '2026-12-07' }]), true);

    const envelope = JSON.parse(ls.getItem('app_historico'));
    assert.equal(envelope.__appStorage, SCHEMA_VERSION);
    assert.equal(envelope.atualizadoEm, '2026-12-07T12:00:00.000Z');
    assert.deepEqual(storage.lerJSON('app_historico', []), [{ data: '2026-12-07' }]);
});

test('le dados legados gravados sem envelope', () => {
    const ls = new MemoryStorage();
    ls.setItem('app_looks_favs', JSON.stringify({ L1: { id: 'L1' } }));
    const storage = criarStorage(ls);

    assert.deepEqual(storage.lerJSON('app_looks_favs', {}), { L1: { id: 'L1' } });
});

test('migrar embrulha dados legados e grava a versao do schema', () => {
    const ls = new MemoryStorage();
    ls.setItem('app_historico', JSON.stringify([{ data: '2026-01-01', pecas: ['ID0001'] }]));
    ls.setItem('app_looks_favs', JSON.stringify({ L1: { id: 'L1' } }));
    const storage = criarStorage(ls);

    const relatorio = storage.migrar();

    assert.ok(relatorio.migradas.includes('app_historico'));
    assert.ok(relatorio.migradas.includes('app_looks_favs'));
    assert.equal(ls.getItem('app_storage_schema_version'), String(SCHEMA_VERSION));
    assert.equal(JSON.parse(ls.getItem('app_historico')).__appStorage, SCHEMA_VERSION);
    assert.deepEqual(storage.lerJSON('app_historico', []), [{ data: '2026-01-01', pecas: ['ID0001'] }]);
});

test('migrar atualiza envelope de uma versao anterior', () => {
    const ls = new MemoryStorage();
    ls.setItem('app_historico', JSON.stringify({
        __appStorage: 1,
        dados: [{ data: '2026-01-01' }],
    }));
    const storage = criarStorage(ls);

    const relatorio = storage.migrar();

    assert.ok(relatorio.migradas.includes('app_historico'));
    assert.equal(JSON.parse(ls.getItem('app_historico')).__appStorage, SCHEMA_VERSION);
    assert.deepEqual(storage.lerJSON('app_historico', []), [{ data: '2026-01-01' }]);
});

test('migrar preserva backup e reinicia dados corrompidos', () => {
    const ls = new MemoryStorage();
    ls.setItem('app_historico', '{quebrado');
    const storage = criarStorage(ls);

    const relatorio = storage.migrar();

    assert.ok(relatorio.invalidas.includes('app_historico'));
    assert.deepEqual(storage.lerJSON('app_historico', []), []);
    const backups = [...ls.mapa.keys()].filter(chave => chave.startsWith('app_storage_backup_app_historico_'));
    assert.equal(backups.length, 1);
    assert.equal(ls.getItem(backups[0]), '{quebrado');
});

test('migrar preserva backup quando a forma do dado esta errada', () => {
    const ls = new MemoryStorage();
    ls.setItem('app_looks_favs', JSON.stringify(['isso', 'deveria', 'ser', 'um', 'objeto']));
    const storage = criarStorage(ls);

    const relatorio = storage.migrar();

    assert.ok(relatorio.invalidas.includes('app_looks_favs'));
    assert.deepEqual(storage.lerJSON('app_looks_favs', {}), {});
});

test('funciona sem localStorage (modo privado/bloqueado)', () => {
    const storage = criar();

    assert.deepEqual(storage.lerJSON('app_historico', []), []);
    assert.deepEqual(storage.migrar().migradas, []);
    assert.equal(storage.lerTexto('temaVisualGuardaRoupa', 'sistema'), 'sistema');
});

test('leitura de JSON invalido devolve o fallback sem lancar', () => {
    const ls = new MemoryStorage();
    ls.setItem('app_fotos_reais', 'nao-e-json');
    const storage = criarStorage(ls);

    assert.deepEqual(storage.lerJSON('app_fotos_reais', []), []);
});

test('erro de cota continua propagando para a UI tratar', () => {
    const storage = criarStorage(new QuotaStorage());

    assert.throws(
        () => storage.gravarJSON('app_historico', []),
        /quota/i
    );
});

test('snapshot e ignorado com seguranca quando IndexedDB nao existe', async () => {
    const storage = criarStorage();

    assert.equal(await storage.salvarSnapshot({ historico: [] }), false);
    assert.equal(await storage.lerSnapshot(), null);
});

test('mesclarFotosDoSnapshot devolve fotos compactadas pelo localStorage', () => {
    const dados = {
        fotosReais: [{ id: 'F1', data: '2026-12-01' }],
        looksFavoritos: {
            L1: {
                id: 'L1',
                historicoEdicoes: [{ id: 'E1', campo: 'foto' }],
            },
        },
    };
    const snapshot = {
        fotosReais: [{ id: 'F1', foto: 'data:image/jpeg;base64,AAAA' }],
        looksFavoritos: {
            L1: {
                id: 'L1',
                foto: 'data:image/jpeg;base64,BBBB',
                historicoEdicoes: [{ id: 'E1', fotoAntes: 'data:image/jpeg;base64,CCCC' }],
            },
        },
    };

    const relatorio = mesclarFotosDoSnapshot(dados, snapshot);

    assert.equal(dados.fotosReais[0].foto, 'data:image/jpeg;base64,AAAA');
    assert.equal(dados.looksFavoritos.L1.foto, 'data:image/jpeg;base64,BBBB');
    assert.equal(dados.looksFavoritos.L1.historicoEdicoes[0].fotoAntes, 'data:image/jpeg;base64,CCCC');
    assert.deepEqual(relatorio, { fotosReais: 1, looks: 1, edicoes: 1 });
});

test('mesclarFotosDoSnapshot nao sobrescreve foto que ainda existe', () => {
    const dados = {
        fotosReais: [{ id: 'F1', foto: 'data:image/jpeg;base64,ATUAL' }],
        looksFavoritos: {},
    };
    const snapshot = {
        fotosReais: [{ id: 'F1', foto: 'data:image/jpeg;base64,ANTIGA' }],
        looksFavoritos: {},
    };

    mesclarFotosDoSnapshot(dados, snapshot);

    assert.equal(dados.fotosReais[0].foto, 'data:image/jpeg;base64,ATUAL');
});

test('mesclarFotosDoSnapshot nao restaura foto antiga quando o look local e mais novo', () => {
    const dados = {
        looksFavoritos: {
            L1: {
                id: 'L1',
                editadoEm: '2026-02-21T12:00:00.000Z',
            },
        },
    };
    const snapshot = {
        looksFavoritos: {
            L1: {
                id: 'L1',
                editadoEm: '2019-01-01T12:00:00.000Z',
                foto: 'data:image/jpeg;base64,ANTIGA',
            },
        },
    };

    const relatorio = mesclarFotosDoSnapshot(dados, snapshot);

    assert.equal(dados.looksFavoritos.L1.foto, undefined);
    assert.deepEqual(relatorio, { fotosReais: 0, looks: 0, edicoes: 0 });
});

test('mesclarFotosDoSnapshot restaura foto salva no mesmo momento da edicao', () => {
    const editadoEm = '2026-02-21T12:00:00.000Z';
    const dados = {
        looksFavoritos: {
            L1: {
                id: 'L1',
                editadoEm,
            },
        },
    };
    const snapshot = {
        looksFavoritos: {
            L1: {
                id: 'L1',
                editadoEm,
                foto: 'data:image/jpeg;base64,ATUAL',
            },
        },
    };

    const relatorio = mesclarFotosDoSnapshot(dados, snapshot);

    assert.equal(dados.looksFavoritos.L1.foto, 'data:image/jpeg;base64,ATUAL');
    assert.equal(relatorio.looks, 1);
});
