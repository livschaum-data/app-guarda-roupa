/* ==================== UTILITARIOS COMPARTILHADOS ====================
   Funcoes puras usadas pela aplicacao e pelos testes. Ficam fora do
   app.js para poderem ser testadas sem depender do DOM. */

(function (raiz, factory) {
    const api = factory();

    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }

    if (raiz) {
        raiz.AppUtils = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    function escapeHtml(valor) {
        return String(valor ?? '').replace(/[&<>"']/g, caractere => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;',
        }[caractere]));
    }

    function valorVisivel(valor) {
        const texto = String(valor ?? '').trim();
        return texto && texto.toLowerCase() !== 'na';
    }

    function escapeJsString(valor) {
        return String(valor ?? '')
            .replace(/\\/g, '\\\\')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, "\\'")
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n')
            .replace(/\u2028/g, '\\u2028')
            .replace(/\u2029/g, '\\u2029');
    }

    function corrigirTextoMojibake(texto) {
        let resultado = String(texto || '');

        for (let tentativa = 0; tentativa < 2 && /[\u00c3\u00c2]/.test(resultado); tentativa++) {
            try {
                resultado = decodeURIComponent(escape(resultado));
            } catch (erro) {
                break;
            }
        }

        return resultado;
    }

    function normalizarTexto(texto) {
        return corrigirTextoMojibake(texto)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9_]/g, '')
            .toLowerCase();
    }

    const FORMATADOR_MOEDA_BRL = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    });

    function converterNumeroMoeda(valor) {
        if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;

        let texto = String(valor ?? '').trim();
        if (!texto) return null;

        if (texto.startsWith('=')) {
            const expressao = texto.slice(1).trim();
            const operacao = expressao.match(/^([\d.,]+)\s*([+\-*/])\s*([\d.,]+)$/);
            if (operacao) {
                const a = converterNumeroMoeda(operacao[1]);
                const b = converterNumeroMoeda(operacao[3]);
                if (Number.isFinite(a) && Number.isFinite(b)) {
                    if (operacao[2] === '+') return a + b;
                    if (operacao[2] === '-') return a - b;
                    if (operacao[2] === '*') return a * b;
                    if (operacao[2] === '/') return b === 0 ? null : a / b;
                }
            }
            return converterNumeroMoeda(expressao);
        }

        texto = texto
            .replace(/R\$\s*/gi, '')
            .replace(/[\s\u00a0]/g, '')
            .replace(/[^\d,.-]/g, '');
        if (!texto) return null;

        const temVirgula = texto.includes(',');
        const temPonto = texto.includes('.');
        if (temVirgula && temPonto) {
            if (texto.lastIndexOf(',') > texto.lastIndexOf('.')) {
                texto = texto.replace(/\./g, '').replace(',', '.');
            } else {
                texto = texto.replace(/,/g, '');
            }
        } else if (temVirgula) {
            texto = texto.replace(',', '.');
        }

        const numero = Number(texto);
        return Number.isFinite(numero) ? numero : null;
    }

    function formatarMoeda(valor) {
        const numero = converterNumeroMoeda(valor);
        return numero === null ? '' : FORMATADOR_MOEDA_BRL.format(numero);
    }

    function contarUsosPorPeca(registros = []) {
        const contagem = {};
        (registros || []).forEach(registro => {
            [...new Set(registro?.pecas || [])].forEach(id => {
                if (!id) return;
                contagem[id] = (contagem[id] || 0) + 1;
            });
        });
        return contagem;
    }

    function restaurarCamposVazios(atual = {}, base = {}, campos = []) {
        campos.forEach(campo => {
            if (!valorVisivel(atual?.[campo]) && valorVisivel(base?.[campo])) {
                atual[campo] = base[campo];
            }
        });
        return atual;
    }

    function mesclarMapaPorMaisRecente(local = {}, nuvem = {}, obterTimestamp) {
        const resultado = { ...(local || {}) };
        Object.entries(nuvem || {}).forEach(([id, itemNuvem]) => {
            const itemLocal = resultado[id];
            if (!itemLocal || obterTimestamp(itemNuvem) > obterTimestamp(itemLocal)) {
                resultado[id] = itemNuvem;
            }
        });
        return resultado;
    }

    return {
        escapeHtml,
        escapeJsString,
        valorVisivel,
        corrigirTextoMojibake,
        normalizarTexto,
        converterNumeroMoeda,
        formatarMoeda,
        contarUsosPorPeca,
        restaurarCamposVazios,
        mesclarMapaPorMaisRecente,
    };
});
