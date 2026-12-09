const globals = require('globals');

module.exports = [
    {
        ignores: [
            'node_modules/**',
            'fotos/**',
            'icons/**',
            'icon-opcoes/**',
            '*.json',
            '*.md',
        ],
    },
    {
        files: ['js/**/*.js'],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: 'script',
            globals: {
                ...globals.browser,
            },
        },
        rules: {
            // O app usa scripts classicos que compartilham funcoes globais entre
            // arquivos; por isso no-undef fica desligado. As regras abaixo
            // continuam pegando erros reais de sintaxe, duplicacao e fluxo.
            'no-undef': 'off',
            'no-redeclare': 'error',
            'no-dupe-keys': 'error',
            'no-dupe-args': 'error',
            'no-unreachable': 'error',
            'no-fallthrough': 'error',
            'no-constant-condition': ['error', { checkLoops: false }],
            'no-async-promise-executor': 'error',
            'no-self-assign': 'warn',
            'no-unused-vars': ['warn', {
                args: 'none',
                caughtErrors: 'none',
                varsIgnorePattern: '^_',
            }],
            'no-empty': ['warn', { allowEmptyCatch: true }],
            'no-prototype-builtins': 'warn',
            'no-useless-escape': 'warn',
            'no-useless-catch': 'warn',
            'no-var': 'warn',
            eqeqeq: ['warn', 'smart'],
        },
    },
    {
        // Os modulos classicos se referenciam entre si e sao chamados por
        // handlers inline do HTML, algo que o ESLint nao consegue enxergar.
        files: ['js/app/**/*.js'],
        rules: {
            'no-unused-vars': 'off',
        },
    },
    {
        files: ['tests/**/*.js', 'tests/**/*.mjs'],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: 'module',
            globals: {
                ...globals.node,
            },
        },
        rules: {
            'no-undef': 'error',
            'no-unused-vars': ['warn', { args: 'none' }],
        },
    },
];
