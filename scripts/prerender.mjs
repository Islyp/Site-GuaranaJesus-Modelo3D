/**
 * Pré-renderização (roda no final de `npm run build`).
 *
 * 1. Importa o bundle de servidor gerado por `vite build --ssr`.
 * 2. Renderiza o <App /> para HTML.
 * 3. Injeta o HTML dentro do <div id="root"> de dist/index.html.
 * 4. Apaga o bundle de servidor (não é publicado).
 *
 * Resultado: o navegador pinta títulos, textos e cores assim que o HTML e o
 * CSS chegam, sem esperar ~120 KB de JavaScript serem baixados e executados.
 */
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const serverEntry = pathToFileURL(resolve('dist-ssr/entry-server.js')).href;
const { render } = await import(serverEntry);

const htmlPath = resolve('dist/index.html');
const template = readFileSync(htmlPath, 'utf8');
const marker = '<div id="root"></div>';
if (!template.includes(marker)) throw new Error('prerender: <div id="root"></div> não encontrado em dist/index.html');

const appHtml = render();
writeFileSync(htmlPath, template.replace(marker, `<div id="root">${appHtml}</div>`));
rmSync('dist-ssr', { recursive: true, force: true });

console.log(`prerender: ${(appHtml.length / 1024).toFixed(1)} KB de HTML gerados em dist/index.html`);
