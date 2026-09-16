/**
 * ============================================================================
 *  Guaraná Jesus — Experiência digital de marca
 *  Ponto de entrada da aplicação
 * ============================================================================
 *
 * Responsabilidades deste arquivo:
 *  1. Carregar os estilos globais (tokens de cor, tipografia, utilitários).
 *  2. Desligar a restauração automática de scroll do navegador.
 *  3. Montar o <App /> dentro do #root definido no index.html.
 *
 * Pré-renderização: no build de produção o #root já chega com todo o HTML da
 * página (scripts/prerender.mjs). Nesse caso o React apenas "hidrata" —
 * conecta eventos e efeitos à marcação existente, sem recriá-la. Assim o
 * conteúdo aparece antes de o JavaScript terminar de baixar. No servidor de
 * desenvolvimento o #root vem vazio e a montagem é a normal.
 */
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import './styles/globals.css';

// Toda a narrativa (posição da lata, câmera, cores) é derivada do scroll.
// Se o navegador restaurasse a posição ao recarregar, a página poderia abrir
// "no meio do filme", antes de a timeline ser montada. Por isso: manual.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

// StrictMode executa os efeitos duas vezes em desenvolvimento. Todas as
// animações (Lenis, GSAP, listeners) retornam funções de limpeza, então
// montar → desmontar → montar de novo é seguro e ajuda a detectar vazamentos.
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

const container = document.getElementById('root')!;
if (container.hasChildNodes()) hydrateRoot(container, app);
else createRoot(container).render(app);
