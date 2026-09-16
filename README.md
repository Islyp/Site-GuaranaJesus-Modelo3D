# Guaraná Jesus — Experiência Digital de Marca

> Site do Guaraná Jesus em que a lata acompanha a rolagem da página: uma landing page cinematográfica onde **o scroll é a timeline de um filme** e uma lata 3D atravessa a página inteira reagindo à rolagem, ao mouse e ao toque. Feito com React Three Fiber, GSAP e Lenis (Vite + TypeScript).

**Stack:** React 19 · TypeScript · Vite · Three.js · React Three Fiber · GSAP + ScrollTrigger · Lenis · CSS Modules

---

## A ideia

A proposta não era "um site com um modelo 3D", e sim a sensação de **navegar dentro do universo da marca**. O usuário rola e a narrativa avança: o ambiente muda de cor, a lata se move, a câmera se aproxima e a luz esquenta. Rolar para cima rebobina tudo.

| # | Capítulo | Cor | O que a lata faz |
|---|----------|-----|------------------|
| 01 | Hero | rosa | grande à direita, inclinada, girando devagar |
| 02 | História | creme | pequena e distante à esquerda, virada 180° |
| 03 | Sabor | magenta | aproxima da câmera, luz intensa, entre camadas de texto |
| 04 | Produto | rosa claro | centralizada, dá uma volta completa enquanto legendas surgem |
| 05 | Maranhão | vermelho | cruza a tela na diagonal, luz quente |
| 06 | Final | vinho | volta grande e para com o logo de frente; faixas de cinema |

A identidade visual parte da embalagem real: painel azul, faixa branca com arabescos (inspirados nos azulejos de São Luís) e painel rosa.

---

## Destaques técnicos

### 1. Uma lata só, do início ao fim
O canvas 3D é montado **uma vez** no `App`, fixo atrás do conteúdo. Nenhuma seção possui a lata: cada uma apenas "dirige" a pose dela através de um roteiro. Assim não há recriação de cena nem saltos entre seções.

### 2. Roteiro por keyframes ancorados em seções
[`src/animations/scrollTimeline.ts`](src/animations/scrollTimeline.ts)

O movimento é descrito como uma lista de keyframes (posição, rotação, escala, câmera, luz). Cada keyframe é **preso a uma seção do HTML**, não a uma porcentagem fixa: na montagem, a posição real de cada seção é medida e convertida em progresso de scroll. Se o texto crescer ou a tela mudar, o roteiro se reajusta sozinho.

Esses keyframes viram uma timeline GSAP pausada de duração 1, cujo progresso é controlado pelo ScrollTrigger. A timeline não toca no Three.js: ela interpola um objeto simples (`scenePose`) que o loop de render lê a cada frame. Desktop e mobile têm roteiros diferentes (o mobile é derivado do desktop).

### 3. Um único relógio
[`src/animations/smoothScroll.ts`](src/animations/smoothScroll.ts)

Lenis (scroll suave), ScrollTrigger e Three.js são sincronizados pelo `gsap.ticker`. O estado do scroll vive em um store mutável fora do React ([`scrollStore.ts`](src/state/scrollStore.ts)): 60 atualizações por segundo **sem nenhum re-render**.

### 4. Interação com a lata através do HTML
[`src/hooks/useCanInteraction.ts`](src/hooks/useCanInteraction.ts)

O canvas fica atrás do conteúdo com `pointer-events: none` (para textos e links continuarem clicáveis), então não dá para usar raycasting. Solução: a cada frame a silhueta da lata é **projetada na tela como uma cápsula 2D**, e os eventos da janela são testados contra ela.

- arrastar gira com inércia; arrastar na vertical inclina
- clique/toque dá um giro de 360°
- no celular, deslizar na horizontal gira e deslizar na vertical continua rolando a página
- nas cenas de destaque a lata "assenta" com o logo de frente, mas só depois de ~2 s sem interação

### 5. Lata e rótulo 100% procedurais
- **Modelo:** [`PlaceholderCan.tsx`](src/three/PlaceholderCan.tsx) constrói a lata de 350 ml com `LatheGeometry` (perfis girados como num torno): ombro, borda, fundo côncavo, anel e rebite.
- **Rótulo:** [`labelTexture.ts`](src/three/labelTexture.ts) pinta a embalagem em um `<canvas>` e a envia como textura. Nenhuma imagem é baixada.
- **Arabescos:** [`ornament.ts`](src/three/ornament.ts) gera as volutas com espirais logarítmicas, Bézier e traços de espessura variável. Os **mesmos caminhos SVG** são usados no rótulo 3D e nos grafismos da página.

### 6. Pronto para o modelo final
Coloque `public/models/guarana-jesus-can.glb` e ele substitui o placeholder automaticamente: a presença do arquivo é detectada **no build** (sem requisições extras em tempo de execução), o modelo é normalizado em escala e centro e protegido por um Error Boundary. Sem o arquivo, o `GLTFLoader` nem entra no bundle. Da mesma forma, `public/textures/guarana-jesus-label.png` substitui o rótulo procedural.

### 7. Profundidade sem pós-processamento
- **Bolhas:** `InstancedMesh` com shader fresnel, todas as bolhas em um único draw call.
- **Bokeh:** `Points` com shader de disco suave, próximos e distantes da câmera.
- **Camadas:** texto (HTML) → lata (canvas) → texto gigante (fundo), como na seção Sabor.
- **Parallax:** várias velocidades nos grafismos, na câmera e nas partículas.

### 8. Transições de cor que não cobrem a lata
[`src/animations/sectionTransitions.ts`](src/animations/sectionTransitions.ts)

As cores ficam em painéis **atrás** do canvas. Cada painel sobe acompanhando sua seção, com uma crista orgânica em SVG e uma faixa de cor de acento correndo à frente.

---

## Performance

A primeira versão funcionava, mas pesava: em um notebook com GPU integrada a página congelava por vários segundos ao abrir e o scroll travava. A otimização foi guiada por medição (perfis de CPU, traces de renderização e benchmarks automatizados com Chromium, incluindo simulação de celular com CPU 4× mais lenta e rede 4G lenta). Os principais gargalos encontrados e o que foi feito:

**1. Compilação de shaders travando a página (o maior custo: ~10 s)**
No Windows (ANGLE → Direct3D 11) o Three.js compilava cada shader e esperava o resultado de forma síncrona.
- Materiais reorganizados para gerar só **2 programas de shader** para a lata (antes ~6): `MeshStandardMaterial` com as mesmas opções em todas as peças metálicas, e o rótulo trocando só a textura (sem recompilar).
- Luzes de 5 para 3, só dos tipos mais baratos (hemisférica + direcionais).
- Todos os shaders compilados com `renderer.compileAsync` (extensão `KHR_parallel_shader_compile`) antes do primeiro frame; a lata aparece com fade quando está pronta.
- O mapa de reflexos (PMREM) tinha um shader GGX que levava ~2 s para compilar. Os materiais internos do gerador são **pré-compilados em segundo plano** com a mesma "chave" de programa que o Three.js usa ([`studioEnvironment.ts`](src/three/studioEnvironment.ts)).
- Resultado medido: **zero chamadas bloqueantes** de compilação na thread principal.

**2. Página em branco até todo o JavaScript rodar**
- **Pré-renderização no build** ([`scripts/prerender.mjs`](scripts/prerender.mjs)): o HTML já chega com todo o conteúdo e o React só hidrata. A cena 3D começa a carregar depois do primeiro paint.
- Fontes **auto-hospedadas** e pré-carregadas (sem 2 conexões extras e sem CSS externo bloqueando). As fontes usadas só no rótulo da lata são pedidas depois, com o parâmetro `text=` do Google Fonts (apenas os glifos desenhados).
- **drei removido** (trazia carregadores de HDR/EXR/gainmap nunca usados): o chunk 3D caiu de 275 KB para 243 KB (gzip).
- Cache `immutable` para os arquivos com hash ([`public/_headers`](public/_headers)).

**3. Scroll travando (pintura e composição, não JavaScript)**
No celular simulado ~60% do tempo de scroll era trabalho nativo do navegador.
- Removidos efeitos caros em áreas enormes: `filter: blur` em 140vmax, `drop-shadow`, `mix-blend-mode`, `border-radius` animado, rotação de um elemento de 170vmax com máscara.
- Removido `will-change` de cada palavra animada (dezenas de camadas de GPU permanentes) e adicionado apenas aos poucos elementos que se movem a cada frame.
- Painéis de fundo fora de cena recebem `display: none`.
- Camada de "grão de filme" reduzida de 4× a área da tela para uma borda de 220 px (e desligada no celular).
- Rótulo da lata de 4096 px para 2048 px (~40 MB → ~10 MB de memória de GPU), desenhado em momento ocioso.
- Menos layouts forçados por frame: Lenis antes das animações no relógio do GSAP, R3F sem medir o canvas a cada scroll.

**Resultados (desktop, notebook com Intel Iris Xe, primeiro acesso):**

| Métrica | Antes | Depois |
|---|---|---|
| Texto visível (FCP) | 1,2 – 2,4 s | **0,2 – 0,6 s** |
| Lata desenhada | 2,0 – 4,3 s | **0,7 – 1,6 s** |
| Bloqueio da thread principal (TBT) | 1,6 – 9,8 s | **0,04 – 0,6 s** |
| Maior tarefa bloqueante | 0,5 – 6,1 s | **0,1 – 0,35 s** |
| Scroll | 28 – 42 fps | **48 – 60 fps** |
| Transferência total | 648 KB | **573 KB** |

Na simulação de celular (CPU 4× mais lenta, 4G lento), no primeiro acesso o texto passou a aparecer em ~1,4 – 5 s em vez de ~6 – 14 s, e o bloqueio da thread principal ao abrir caiu em todas as comparações feitas no mesmo momento (por exemplo, de 37 s para 10 s com a máquina sob carga). Os números variam bastante com a carga da máquina de teste; os intervalos acima são de execuções em condições comparáveis.

## Acessibilidade

- `prefers-reduced-motion` desliga o scroll suave, o giro automático e as animações decorativas.
- Textos quebrados em palavras recebem `aria-label` com a frase completa, e a cena 3D é `aria-hidden`.
- Conteúdo completo no HTML (pré-renderizado), legível mesmo antes do JavaScript.

---

## Estrutura

```
src/
├── main.tsx                 ponto de entrada (hidrata o HTML pré-renderizado)
├── entry-server.tsx         renderização do HTML no build
├── App.tsx                  empilha as camadas e liga os sistemas de animação
├── animations/
│   ├── smoothScroll.ts      Lenis + gsap.ticker
│   ├── scrollTimeline.ts    roteiro da lata, câmera e luz
│   ├── sectionTransitions.ts cores das seções e parallax do fundo
│   └── textAnimations.ts    revelações de texto (data-reveal)
├── three/
│   ├── GuaranaScene.tsx     canvas persistente
│   ├── GuaranaCan.tsx       pose final da lata (roteiro + interação)
│   ├── PlaceholderCan.tsx   lata modelada por código
│   ├── GLBCan.tsx           carregador do modelo final (só entra no bundle se o GLB existir)
│   ├── studioEnvironment.ts reflexos de estúdio gerados sem travar a página
│   ├── labelTexture.ts      rótulo desenhado em canvas
│   ├── ornament.ts          gerador dos arabescos
│   ├── Lights.tsx           estúdio virtual (Environment + luzes)
│   ├── CameraRig.tsx        câmera guiada pelo scroll
│   └── Particles.tsx        bolhas e bokeh
├── components/              seções, navegação, cursor, camada de fundo
├── hooks/                   useScrollProgress, useCanInteraction, useMediaQuery
├── state/                   stores mutáveis (scroll, ponteiro, interação)
└── styles/                  tokens e estilos globais
scripts/
└── prerender.mjs            injeta o HTML renderizado em dist/index.html
public/
├── fonts/                   fontes auto-hospedadas (OFL)
└── _headers                 cache HTTP no Cloudflare Pages
```

Cada arquivo começa com um cabeçalho explicando sua responsabilidade e as decisões técnicas envolvidas.

---

## Rodando localmente

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # tipos + build + pré-renderização do HTML
npm run preview   # serve o build
```

---

## Créditos e aviso

Projeto **conceitual e não oficial**, criado para portfólio. Guaraná Jesus é marca de seus respectivos titulares. A lata e o rótulo são recriações ilustrativas feitas por código; o logotipo não é a arte oficial.

Referências históricas: o refrigerante foi criado em São Luís (MA) pelo farmacêutico Jesus Norberto Gomes, em 1927 segundo a maioria das fontes (algumas citam os anos 1920). O slogan "O sabor de viver o Maranhão" é da marca.
