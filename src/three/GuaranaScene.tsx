/**
 * ============================================================================
 *  GuaranaScene — o canvas 3D persistente
 * ============================================================================
 *
 * Montado UMA vez no App e nunca desmontado durante a navegação.
 * Contém tudo o que é Three.js:
 *
 *   <Canvas>
 *     ├─ CameraRig            câmera guiada pelo scroll + mouse
 *     ├─ Lights               ambiente de estúdio + luzes
 *     ├─ GuaranaCan           a lata (placeholder procedural ou GLB)
 *     ├─ Particles            bolhas nítidas + bokeh desfocado
 *     ├─ AdaptiveResolution   baixa a resolução se o FPS cair
 *     └─ ScenePreparation     gera os reflexos e compila os shaders sem travar a página
 *
 * Este arquivo é importado com React.lazy (ver App.tsx), por isso usa
 * `export default`.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GuaranaCan, CAMERA_FOV } from './GuaranaCan';
import { Lights } from './Lights';
import { createStudioEnvironment } from './studioEnvironment';
import { Particles } from './Particles';
import { CameraRig } from './CameraRig';
import styles from './GuaranaScene.module.css';

interface Props {
  isMobile: boolean;
  reducedMotion: boolean;
}

/**
 * Prepara a cena ANTES do primeiro frame, sem travar a thread principal:
 *   1. gera o mapa de reflexos do estúdio (studioEnvironment.ts)
 *   2. compila todos os shaders da cena de forma assíncrona
 *
 * O maior custo de carregamento medido era a compilação de shaders: no
 * primeiro render o Three.js compila cada programa e espera o resultado de
 * forma síncrona — em GPUs integradas no Windows isso travava a thread
 * principal por vários segundos (scroll e cliques congelados).
 *
 * `renderer.compileAsync` usa a extensão KHR_parallel_shader_compile: a GPU
 * compila em segundo plano e a página continua responsiva. Enquanto isso o
 * loop de render fica pausado e o canvas invisível; quando tudo está pronto,
 * o loop é ligado e a lata aparece com um fade.
 *
 * A ordem importa: o ambiente precisa existir antes da compilação, porque a
 * presença de um mapa de reflexo muda o código do shader dos materiais.
 *
 * Fica como ÚLTIMO filho do <Canvas>: os efeitos dos irmãos anteriores (luzes,
 * lata, partículas) já rodaram, então todos os materiais existem.
 */
function ScenePreparation({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let alive = true;
    let environment: THREE.WebGLRenderTarget | null = null;

    (async () => {
      environment = await createStudioEnvironment(gl);
      if (!alive) return environment.dispose();
      scene.environment = environment.texture;
      // em caso de erro, o render normal compila o que faltar
      await gl.compileAsync(scene, camera).catch(() => undefined);
      if (alive) onReady();
    })();

    return () => {
      alive = false;
      scene.environment = null;
      environment?.dispose();
    };
  }, [gl, scene, camera, onReady]);

  return null;
}

/**
 * Resolução adaptativa (substitui o PerformanceMonitor do drei).
 * Mede o tempo médio de frame em janelas de 1 s; se ficar abaixo de ~45 fps
 * em duas janelas seguidas, reduz o DPR em um degrau. Só DESCE, nunca sobe:
 * oscilar de resolução realocaria o buffer do canvas repetidamente, o que é
 * justamente um dos custos que queremos evitar.
 */
function AdaptiveResolution({ min }: { min: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const stats = useRef({ elapsed: 0, frames: 0, slowWindows: 0, dpr: 0 });
  const viewportDpr = useThree((s) => s.viewport.dpr);

  useFrame((_, delta) => {
    const st = stats.current;
    if (!st.dpr) st.dpr = viewportDpr;
    st.elapsed += delta;
    st.frames += 1;
    if (st.elapsed < 1) return;
    const avg = st.elapsed / st.frames;
    st.slowWindows = avg > 1 / 45 ? st.slowWindows + 1 : 0;
    st.elapsed = 0;
    st.frames = 0;
    if (st.slowWindows >= 2 && st.dpr > min) {
      st.dpr = Math.max(min, st.dpr - 0.25);
      st.slowWindows = 0;
      setDpr(st.dpr);
    }
  });

  return null;
}

export default function GuaranaScene({ isMobile, reducedMotion }: Props) {
  const [ready, setReady] = useState(false);
  // referência estável: o aquecimento de shaders roda uma única vez
  const handleReady = useCallback(() => setReady(true), []);

  // DPR limitado: telas de alta densidade chegam a 3×, o que multiplicaria
  // por 9 os pixels renderizados em um canvas de TELA CHEIA. 1.5 no desktop e
  // 1.25 no celular mantêm a lata nítida com uma fração do custo de GPU.
  const deviceDpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio;
  const maxDpr = Math.min(deviceDpr, isMobile ? 1.25 : 1.5);

  // Antialiasing (MSAA) só quando a densidade é baixa: com DPR ≥ 1.5 os
  // pixels já são pequenos o bastante, e o MSAA em tela cheia custa caro.
  const antialias = !isMobile && maxDpr < 1.5;

  return (
    // aria-hidden: a lata é decorativa; o conteúdo acessível está no HTML
    <div className={`${styles.stage} ${ready ? styles.ready : ''}`} aria-hidden="true">
      <Canvas
        // loop de render desligado até os shaders ficarem prontos: nenhum
        // frame pode forçar a compilação síncrona antes da hora
        frameloop={ready ? 'always' : 'never'}
        // Por padrão o R3F mede a posição do canvas (getBoundingClientRect) a
        // cada evento de scroll — um layout forçado por frame. O canvas é fixo
        // na tela, então só redimensionamentos da janela importam.
        resize={{ scroll: false }}
        dpr={maxDpr}
        camera={{ fov: CAMERA_FOV, position: [0, 0, 6], near: 0.1, far: 60 }}
        onCreated={({ gl }) => {
          // Em produção, não pedir o log de erros de cada shader: no Windows essa
          // consulta força a espera síncrona pela compilação (centenas de ms).
          gl.debug.checkShaderErrors = !import.meta.env.PROD;
        }}
        gl={{
          antialias,
          alpha: true, // fundo transparente: as cores vêm da BackgroundLayer
          powerPreference: 'high-performance',
          // ACES Filmic: curva de tons usada em cinema — preserva os brilhos
          // do metal sem "estourar" o branco do rótulo
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        {/* A ordem importa: a câmera atualiza antes da lata, que usa a
            câmera do mesmo frame para projetar sua silhueta na tela. */}
        <CameraRig />
        <Lights />
        <GuaranaCan reducedMotion={reducedMotion} />

        {/* Menos partículas no celular: menos pixels transparentes sobrepostos */}
        <Particles count={isMobile ? 18 : 45} bokehCount={isMobile ? 5 : 12} reducedMotion={reducedMotion} />

        <AdaptiveResolution min={1} />
        <ScenePreparation onReady={handleReady} />
      </Canvas>
    </div>
  );
}
