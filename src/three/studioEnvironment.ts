/**
 * ============================================================================
 *  studioEnvironment — mapa de reflexos do "estúdio", gerado sem travar a página
 * ============================================================================
 *
 * Metais não têm cor própria: eles refletem o ambiente. Montamos uma cena
 * mínima com "softboxes" (planos emissivos) e a convertemos em um mapa de
 * reflexo pré-filtrado (PMREM), que é o que dá à lata os reflexos verticais
 * longos típicos de foto de produto.
 *
 * O problema de performance
 * -------------------------
 * O PMREMGenerator do Three.js usa um shader de filtragem GGX com um laço de
 * amostragem pesado. No Windows (ANGLE → Direct3D 11), compilar esse shader
 * levava ~2 s, e o Three.js espera a compilação de forma SÍNCRONA no primeiro
 * uso: a página inteira congelava.
 *
 * A solução
 * ---------
 * 1. Criar antecipadamente os materiais internos que o PMREM vai usar.
 * 2. Compilá-los com `renderer.compileAsync` (extensão
 *    KHR_parallel_shader_compile): a GPU compila em segundo plano enquanto a
 *    página continua respondendo.
 * 3. Só depois gerar o PMREM — agora os programas já estão prontos e a
 *    geração leva poucos milissegundos.
 *
 * Os passos 1 e 2 acessam campos internos do PMREMGenerator (prefixo _).
 * Se uma versão futura do Three.js mudar esses nomes, o código cai no caminho
 * normal (compilação síncrona): fica mais lento, mas continua funcionando.
 */
import * as THREE from 'three';

/** Resolução de cada face do cubo de reflexo (128 px bastam para reflexos suaves). */
const SIZE = 128;

/** Cena do estúdio: fundo escuro + painéis emissivos. */
function buildStudioScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a0710');

  const geometry = new THREE.PlaneGeometry(1, 1);
  // [cor, intensidade, posição, largura × altura] — todos os painéis olham para o centro
  const panels: [color: string, intensity: number, pos: [number, number, number], scale: [number, number]][] = [
    // faixas verticais → reflexos longos no corpo cilíndrico
    ['#ffffff', 3.2, [-3, 0, 4], [0.9, 10]],
    ['#ffffff', 1.6, [3.5, 0, 3], [0.4, 10]],
    // painéis coloridos atrás e ao lado → bordas rosadas e avermelhadas
    ['#ff5aa8', 2.2, [0, 0, -5], [6, 10]],
    ['#ff3b2f', 1.2, [5, 1, -2], [4, 6]],
    // brilho rosado vindo de baixo ("vitrine")
    ['#ff6fb5', 0.9, [0, -4, 2], [5, 3]],
    // softbox superior → brilho da tampa e do anel
    ['#fff4ec', 2.5, [0, 5, 0.01], [3, 3]],
  ];

  const materials: THREE.Material[] = [];
  for (const [color, intensity, pos, [sx, sy]] of panels) {
    // intensidade > 1 multiplica a cor: o painel "brilha" como uma luz (HDR).
    // Todos os painéis usam as MESMAS opções de material → um único shader.
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.scale.set(sx, sy, 1);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  }

  const dispose = () => {
    geometry.dispose();
    materials.forEach((m) => m.dispose());
  };
  return { scene, materials, dispose };
}

/** Campos internos do PMREMGenerator usados para a pré-compilação. */
interface PMREMInternals {
  _setSize?: (cubeSize: number) => void;
  _allocateTargets?: () => THREE.WebGLRenderTarget;
  _ggxMaterial?: THREE.Material | null;
  _lodMeshes?: THREE.Mesh[];
}

/**
 * Compila, sem bloquear, todos os shaders que o PMREM vai usar.
 *
 * Detalhe importante: o Three.js só reaproveita um programa se a "chave" dele
 * for idêntica. Essa chave inclui, entre outras coisas:
 *  - o render target ativo (o PMREM renderiza sem tone mapping, em cor linear);
 *  - os atributos da geometria (o filtro GGX roda em planos SEM normais);
 *  - o lado do material (o fundo é uma caixa vista por dentro, BackSide).
 * Por isso usamos as próprias geometrias internas do PMREM e reproduzimos a
 * caixa de fundo com as mesmas opções. Os materiais de aquecimento só podem
 * ser descartados DEPOIS da geração: descartar um material libera o programa.
 *
 * @returns função de limpeza, a ser chamada após pmrem.fromScene()
 */
async function precompilePMREM(renderer: THREE.WebGLRenderer, pmrem: THREE.PMREMGenerator, studio: THREE.Material[]) {
  const internals = pmrem as unknown as PMREMInternals;
  if (!internals._setSize || !internals._allocateTargets) return () => {};

  internals._setSize(SIZE);
  const scratchTarget = internals._allocateTargets(); // cria os materiais e planos internos
  const ggx = internals._ggxMaterial;
  const lodGeometry = internals._lodMeshes?.[0]?.geometry;

  const warmScene = new THREE.Scene();
  const plane = new THREE.PlaneGeometry();
  const box = new THREE.BoxGeometry();
  const background = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false });
  if (ggx && lodGeometry) warmScene.add(new THREE.Mesh(lodGeometry, ggx));
  warmScene.add(new THREE.Mesh(box, background));
  studio.forEach((m) => warmScene.add(new THREE.Mesh(plane, m)));

  const camera = new THREE.PerspectiveCamera();
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(scratchTarget);
  // a parte síncrona do compileAsync lê o render target atual → restaura logo depois
  const ready = renderer.compileAsync(warmScene, camera);
  renderer.setRenderTarget(previous);
  await ready.catch(() => undefined);

  return () => {
    scratchTarget.dispose();
    plane.dispose();
    box.dispose();
    background.dispose();
  };
}

/** Gera o mapa de reflexo do estúdio. Retorna o render target (dono da textura). */
export async function createStudioEnvironment(renderer: THREE.WebGLRenderer) {
  const studio = buildStudioScene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  try {
    const releaseWarmup = await precompilePMREM(renderer, pmrem, studio.materials).catch(() => () => {});
    // sigma 0: sem o desfoque extra (que exigiria mais um shader pesado);
    // a própria filtragem GGX já suaviza os reflexos
    const target = pmrem.fromScene(studio.scene, 0, 0.1, 100, { size: SIZE });
    releaseWarmup();
    return target;
  } finally {
    pmrem.dispose();
    studio.dispose();
  }
}
