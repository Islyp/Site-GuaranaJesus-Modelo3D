/**
 * ============================================================================
 *  entry-server — renderização do HTML no momento do build (pré-renderização)
 * ============================================================================
 *
 * Usado apenas por scripts/prerender.mjs, rodando no Node. Gera a marcação
 * completa da página para ser gravada dentro do #root em dist/index.html.
 *
 * O que NÃO entra no HTML: a cena 3D (carregada no navegador depois do
 * primeiro paint) e tudo que depende de efeitos (scroll suave, animações,
 * cursor). Esses sistemas só existem no cliente.
 */
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';

export function render() {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
