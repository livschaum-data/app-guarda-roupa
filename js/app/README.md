# Módulos do app

Os arquivos desta pasta vieram da divisão do antigo `js/app.js`. Eles continuam
sendo **scripts clássicos**, não ES modules, porque o `index.html` e o HTML
gerado usam handlers inline (`onclick`, `onchange`). Por isso, as funções
precisam continuar no escopo global.

## Ordem de carregamento

A ordem definida no `index.html` é obrigatória:

1. `core.js` — estado global, inicialização, helpers de imagem e utilitários de UI
2. `dados.js` — catálogo JSON, localStorage/IndexedDB e importação do legado
3. `supabase.js` — login, merge e sincronização com a nuvem
4. `importacao.js` — importação de histórico (CSV/XLSX/JSON)
5. `pecas.js` — navegação, home, ficha e filtros de peças
6. `hoje.js` — página Usar Hoje e edição de peças
7. `looks.js` — página Looks
8. `ocasioes.js` — página Ocasiões
9. `historico.js` — página Histórico
10. `fotos.js` — galeria de fotos reais
11. `init.js` — listener de `DOMContentLoaded` e montador de fotos

## Onde colocar código novo

- Regra de negócio pura (datas, normalização, merge): `js/utils.js`
- Persistência, migração ou snapshot: `js/storage.js`
- Interface de uma página específica: arquivo da página correspondente
- Chamadas ao Supabase: `js/app/supabase.js`

Evite criar novas funções com nomes repetidos entre arquivos: como o escopo é
global, a última declaração vence silenciosamente. O ESLint (`no-redeclare`)
ajuda a pegar esse caso.
