/**
 * Configuração do Vite.
 *
 * - Code splitting: o import dinâmico em App.tsx (three/GuaranaScene) já coloca
 *   Three.js e React Three Fiber em um chunk separado, carregado depois do HTML.
 *
 * - Flags de build (__HAS_CAN_MODEL__ / __HAS_LABEL_ART__): em vez de perguntar
 *   ao servidor em tempo de execução se o modelo GLB e a arte oficial do rótulo
 *   existem (2 requisições HEAD antes da lata aparecer), verificamos o disco no
 *   momento do build. Quando o arquivo não existe, o código de carregamento é
 *   eliminado do bundle (dead code elimination).
 */
import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const hasCanModel = existsSync('public/models/guarana-jesus-can.glb');
const hasLabelArt = existsSync('public/textures/guarana-jesus-label.png');

export default defineConfig({
  plugins: [react()],
  define: {
    __HAS_CAN_MODEL__: JSON.stringify(hasCanModel),
    __HAS_LABEL_ART__: JSON.stringify(hasLabelArt),
  },
  css: {
    modules: {
      // nomes de classe determinísticos: o HTML pré-renderizado (build SSR) e o
      // CSS do cliente precisam gerar exatamente os mesmos nomes
      generateScopedName: '_[local]_[hash:base64:5]',
    },
  },
  server: {
    port: 5173,
    // permite abrir o servidor de desenvolvimento por um túnel Cloudflare
    allowedHosts: ['.trycloudflare.com'],
  },
  build: {
    // o chunk do Three.js tem ~800 KB sem compressão (~220 KB gzip), esperado
    // para uma cena 3D; o limite evita um aviso irrelevante no build
    chunkSizeWarningLimit: 1000,
  },
});
