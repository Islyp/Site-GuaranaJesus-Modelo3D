# Fontes auto-hospedadas

| Arquivo | Família | Licença |
|---|---|---|
| `bricolage-grotesque-latin.woff2` | Bricolage Grotesque (variável: opsz 12–96, wdth 75–100, wght 400–800) | SIL Open Font License 1.1 — https://github.com/ateliertriay/bricolage |
| `instrument-serif-italic-latin.woff2` | Instrument Serif Italic | SIL Open Font License 1.1 — https://github.com/Instrument/instrument-serif |

Subconjunto *latin* (inclui todos os acentos do português), obtido do Google Fonts.

Por que não carregar do Google Fonts?
- evita duas conexões extras (fonts.googleapis.com e fonts.gstatic.com) antes do primeiro texto;
- a folha de estilo externa bloqueava a renderização;
- no mesmo domínio a fonte principal pode ser pré-carregada e fica em cache junto com o site.

As fontes usadas apenas no rótulo da lata 3D (Damion, Alegreya Sans) continuam vindo do Google Fonts,
sob demanda e só com os caracteres necessários — ver `src/three/labelTexture.ts`.
