const test = require('node:test');
const assert = require('node:assert/strict');

const utils = require('../../js/utils.js');

test('escapeHtml neutraliza os caracteres que quebram HTML', () => {
    assert.equal(
        utils.escapeHtml(`<a href="x">'&`),
        '&lt;a href=&quot;x&quot;&gt;&#039;&amp;'
    );
    assert.equal(utils.escapeHtml(null), '');
    assert.equal(utils.escapeHtml(undefined), '');
});

test('escapeJsString protege valores usados em onclick', () => {
    assert.equal(
        utils.escapeJsString(`O'Reilly "x" & <b>\\`),
        'O\\\'Reilly &quot;x&quot; &amp; &lt;b&gt;\\\\'
    );
    assert.equal(utils.escapeJsString(null), '');
});

test('normalizarTexto remove acentos, pontuacao e caixa', () => {
    assert.equal(utils.normalizarTexto('  Blusa de Alça  '), 'blusadealca');
    assert.equal(utils.normalizarTexto('ID0292'), 'id0292');
    assert.equal(utils.normalizarTexto(null), '');
});

test('corrigirTextoMojibake recupera texto em UTF-8 mal interpretado', () => {
    assert.equal(utils.corrigirTextoMojibake('HistÃ³rico'), 'Histórico');
    assert.equal(utils.corrigirTextoMojibake('Normal'), 'Normal');
});

test('valorVisivel ignora vazio e a sigla NA', () => {
    assert.ok(utils.valorVisivel('Trabalho'));
    assert.ok(!utils.valorVisivel(''));
    assert.ok(!utils.valorVisivel('  '));
    assert.ok(!utils.valorVisivel('na'));
    assert.ok(!utils.valorVisivel('NA'));
});

test('formatarMoeda converte numeros e textos para BRL', () => {
    const formatar = valor => utils.formatarMoeda(valor).replace(/\u00a0/g, ' ');

    assert.equal(formatar('13.299999999999999'), 'R$ 13,30');
    assert.equal(formatar('=39.9/5'), 'R$ 7,98');
    assert.equal(formatar('=4.95'), 'R$ 4,95');
    assert.equal(formatar('R$ 1.234,56'), 'R$ 1.234,56');
    assert.equal(formatar('1,234.56'), 'R$ 1.234,56');
    assert.equal(formatar('15'), 'R$ 15,00');
    assert.equal(formatar('0'), 'R$ 0,00');
    assert.equal(formatar('nao e numero'), '');
});

test('contarUsosPorPeca conta cada peca uma vez por registro', () => {
    const registros = [
        { pecas: ['ID1', 'ID2', 'ID1'] },
        { pecas: ['ID1'] },
        { pecas: ['ID2', 'ID3'] },
        { pecas: [] },
    ];

    assert.deepEqual(utils.contarUsosPorPeca(registros), { ID1: 2, ID2: 2, ID3: 1 });
    assert.deepEqual(utils.contarUsosPorPeca([]), {});
});

test('restaurarCamposVazios recupera valores da base sem sobrescrever os preenchidos', () => {
    const atual = { id: 'ID1', alocacao: '', tipo: 'blusa', formalidade: 'na' };
    const base = { id: 'ID1', alocacao: 'alocada', tipo: 'vestido', formalidade: 'na', local: 'BASE' };

    utils.restaurarCamposVazios(atual, base, ['alocacao', 'tipo', 'formalidade', 'local']);

    assert.equal(atual.alocacao, 'alocada');
    assert.equal(atual.tipo, 'blusa');
    assert.equal(atual.formalidade, 'na');
    assert.equal(atual.local, 'BASE');
});

test('mesclarMapaPorMaisRecente preserva o item mais novo', () => {
    const local = { A: { id: 'A', ts: 10 }, B: { id: 'B', ts: 30 } };
    const nuvem = { A: { id: 'A', ts: 20 }, C: { id: 'C', ts: 5 } };
    const resultado = utils.mesclarMapaPorMaisRecente(local, nuvem, item => item.ts);

    assert.equal(resultado.A.ts, 20);
    assert.equal(resultado.B.ts, 30);
    assert.equal(resultado.C.ts, 5);
    assert.equal(local.A.ts, 10, 'nao deve mutar o mapa local');
});
