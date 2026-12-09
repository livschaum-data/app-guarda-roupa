import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, stat, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const TIPOS = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
};

function localizarChrome() {
    if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
        return process.env.CHROME_PATH;
    }

    const candidatos = process.platform === 'win32'
        ? [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        ]
        : process.platform === 'darwin'
            ? [
                '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
                '/Applications/Chromium.app/Contents/MacOS/Chromium',
            ]
            : [
                '/usr/bin/google-chrome',
                '/usr/bin/google-chrome-stable',
                '/opt/google/chrome/chrome',
                '/usr/bin/chromium',
                '/usr/bin/chromium-browser',
            ];

    return candidatos.find(caminho => existsSync(caminho)) || '';
}

function iniciarServidor() {
    const servidor = createServer(async (req, res) => {
        try {
            const url = new URL(req.url || '/', 'http://127.0.0.1');
            const relativo = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
            const arquivo = path.resolve(raiz, `.${relativo}`);

            if (!arquivo.startsWith(raiz + path.sep) && arquivo !== raiz) {
                res.writeHead(403);
                res.end('Forbidden');
                return;
            }

            const info = await stat(arquivo);
            if (!info.isFile()) {
                res.writeHead(404);
                res.end('Not found');
                return;
            }

            const conteudo = await readFile(arquivo);
            res.writeHead(200, {
                'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream',
                'Cache-Control': 'no-store',
            });
            res.end(conteudo);
        } catch {
            res.writeHead(404);
            res.end('Not found');
        }
    });

    return new Promise(resolve => {
        servidor.listen(0, '127.0.0.1', () => {
            const endereco = servidor.address();
            resolve({ servidor, url: `http://127.0.0.1:${endereco.port}/` });
        });
    });
}

function executarChrome(chrome, url, perfil) {
    const argumentos = [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--enable-logging=stderr',
        '--v=0',
        '--virtual-time-budget=30000',
        `--user-data-dir=${perfil}`,
        '--dump-dom',
        url,
    ];

    return new Promise((resolve, reject) => {
        const processo = spawn(chrome, argumentos, { windowsHide: true });
        let saida = '';
        let erros = '';
        const temporizador = setTimeout(() => {
            processo.kill('SIGKILL');
            reject(new Error('Chrome nao terminou o smoke test em 120s.'));
        }, 120000);

        processo.stdout.on('data', dados => { saida += dados.toString(); });
        processo.stderr.on('data', dados => { erros += dados.toString(); });
        processo.on('error', erro => {
            clearTimeout(temporizador);
            reject(erro);
        });
        processo.on('close', codigo => {
            clearTimeout(temporizador);
            if (codigo !== 0 && !saida.includes('card-peca')) {
                reject(new Error(`Chrome saiu com codigo ${codigo}.\n${erros.slice(-3000)}`));
                return;
            }
            resolve({ saida, erros });
        });
    });
}

const chrome = localizarChrome();
if (!chrome) {
    console.error('Chrome/Chromium nao encontrado. Defina CHROME_PATH para rodar o smoke test.');
    process.exit(1);
}

const { servidor, url } = await iniciarServidor();
const perfil = await mkdtemp(path.join(tmpdir(), 'guarda-roupa-smoke-'));

try {
    const { saida, erros } = await executarChrome(chrome, url, perfil);
    const falhas = [];

    if (!saida.includes('id="galeria"')) falhas.push('a galeria nao foi encontrada no DOM');
    if (!saida.includes('class="card-peca"')) falhas.push('nenhum card de peca foi renderizado');
    if (!erros.includes('App inicializada')) falhas.push('o app nao registrou a inicializacao completa');

    const errosGraves = erros
        .split(/\r?\n/)
        .filter(linha => /Uncaught|ReferenceError|TypeError|SyntaxError|Content Security Policy/i.test(linha))
        .slice(0, 5);

    if (errosGraves.length > 0) {
        falhas.push(`erros no console:\n${errosGraves.join('\n')}`);
    }

    if (falhas.length > 0) {
        console.error('SMOKE TEST FALHOU:');
        falhas.forEach(falha => console.error(`- ${falha}`));
        process.exitCode = 1;
    } else {
        const cards = (saida.match(/class="card-peca"/g) || []).length;
        console.log(`SMOKE TEST OK: ${cards} cards de peca renderizados e app inicializada.`);
    }
} finally {
    servidor.close();
    await rm(perfil, { recursive: true, force: true }).catch(() => {});
}
