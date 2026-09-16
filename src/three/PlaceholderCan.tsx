/**
 * ============================================================================
 *  PlaceholderCan — lata de 350 ml modelada por código
 * ============================================================================
 *
 * Enquanto não existe um modelo GLB profissional, a lata é construída com
 * geometrias do próprio Three.js — nenhum arquivo 3D é baixado.
 *
 * Técnica principal: LatheGeometry ("torno"). Descrevemos o PERFIL da peça
 * como uma lista de pontos (raio, altura) e o Three.js gira esse perfil 360°
 * em volta do eixo Y, exatamente como um torno de verdade gera peças
 * cilíndricas. Assim modelamos ombro, borda e fundo côncavo.
 *
 * Anatomia (1 unidade ≈ 100 mm; lata real: Ø 66 mm × 122 mm):
 *
 *        ┌── anel (lacre) + rebite + boca
 *     ╭──┴──╮  borda superior (rim)
 *    ╱       ╲ ombro (shoulder)
 *   │         │
 *   │ rótulo  │ corpo cilíndrico com a textura (body)
 *   │         │
 *    ╲_______╱ fundo côncavo (bottom)
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { createLabelTexture } from './labelTexture';
import { CAN_HEIGHT } from './canDimensions';

// TODO: Replace placeholder with /models/guarana-jesus-can.glb
// (GuaranaCan.tsx já troca automaticamente assim que o arquivo existir.)

/** raio do corpo */
const R = 0.33;
/** altura da parte reta, onde fica o rótulo */
const BODY_H = 0.9;
/** segmentos radiais: 96 deixa o cilindro liso mesmo em close */
const SEG = 96;

/** Gera uma peça de revolução a partir do perfil [raio, altura][]. */
function lathe(points: [number, number][]) {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    SEG
  );
}

/** Contorno do anel de abrir: retângulo arredondado com um furo. */
function tabShape() {
  const s = new THREE.Shape();
  const [x, y, w, h, r] = [-0.05, -0.075, 0.1, 0.19, 0.045];
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  // o furo onde o dedo entra
  const hole = new THREE.Path();
  hole.absellipse(0, 0.055, 0.03, 0.03, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/** Marca da "boca" (área que se rompe ao abrir), em forma de gota. */
function mouthShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.07, -0.03);
  s.quadraticCurveTo(-0.085, -0.16, 0, -0.175);
  s.quadraticCurveTo(0.085, -0.16, 0.07, -0.03);
  s.quadraticCurveTo(0, -0.05, -0.07, -0.03);
  return s;
}

export function PlaceholderCan() {
  const gl = useThree((s) => s.gl);
  // Materiais criados uma única vez. Performance: cada combinação diferente de
  // recursos (mapa, clearcoat, lado duplo…) vira um PROGRAMA de shader que a
  // GPU precisa compilar — em GPUs integradas no Windows isso levava vários
  // segundos travando a página. Aqui só existem 2 programas:
  //   1. corpo: MeshStandardMaterial COM mapa (o rótulo)
  //   2. alumínio: MeshStandardMaterial sem mapa (todas as peças metálicas
  //      usam as mesmas opções; só a cor muda, e cor não gera shader novo)
  const materials = useMemo(() => {
    const metal = (color: string, roughness: number) =>
      new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, side: THREE.DoubleSide });
    return {
      // Rótulo impresso: pouco metálico e bem liso (imita o verniz da tinta).
      // Começa com uma textura rosa de 1 px; quando o rótulo fica pronto, só
      // a textura é trocada — o shader já compilado continua valendo.
      body: new THREE.MeshStandardMaterial({
        map: placeholderLabel(),
        metalness: 0.28,
        roughness: 0.26,
        envMapIntensity: 1.2,
        side: THREE.DoubleSide,
      }),
      shoulder: metal('#e4e7eb', 0.24),
      rim: metal('#d6dade', 0.2),
      panel: metal('#cfd3d8', 0.28),
      mouth: metal('#9aa0a8', 0.35),
      tab: metal('#c9cdd3', 0.22),
      bottom: metal('#d6dade', 0.22),
    };
  }, []);

  // O rótulo é gerado de forma assíncrona (espera as fontes carregarem).
  // Até lá, o corpo aparece em rosa liso — sem tela vazia.
  useEffect(() => {
    let alive = true;
    let tex: THREE.Texture | null = null;
    const body = materials.body;
    const placeholder = body.map;
    // 2048 px na maioria das telas; 3072 px em telas grandes de alta densidade
    const resolution = window.innerWidth >= 1280 && window.devicePixelRatio > 1.25 ? 1.5 : 1;
    createLabelTexture(gl.capabilities.getMaxAnisotropy(), resolution).then((t) => {
      if (!alive) return t.dispose();
      tex = t;
      body.map = t; // mesma "forma" de material → nenhuma recompilação
    });
    return () => {
      alive = false;
      body.map = placeholder;
      tex?.dispose(); // libera a textura da GPU
    };
  }, [gl, materials]);

  // Geometrias criadas uma única vez. Perfis em [raio, altura], de baixo
  // para cima ou de fora para dentro — a ordem define para onde as faces apontam.
  const geo = useMemo(
    () => ({
      // Corpo: cilindro aberto (sem tampas) que recebe a textura do rótulo
      body: new THREE.CylinderGeometry(R, R, BODY_H, SEG, 1, true),

      // Ombro: o corpo afunila até o pescoço
      shoulder: lathe([
        [R, BODY_H / 2], [R - 0.002, 0.49], [0.318, 0.53], [0.295, 0.57], [0.272, 0.6], [0.266, 0.615],
      ]),

      // Borda: sobe, faz a dobra do "friso" e desce até o painel da tampa
      rim: lathe([
        [0.266, 0.615], [0.272, 0.628], [0.274, 0.642], [0.266, 0.652], [0.256, 0.646],
        [0.252, 0.625], [0.246, 0.61], [0.2, 0.606], [0, 0.606],
      ]),

      // Painel central levemente elevado da tampa
      panel: lathe([[0.21, 0.6061], [0.205, 0.6085], [0, 0.6085]]),

      // Fundo côncavo (domo), característico das latas de alumínio
      bottom: lathe([
        [0, -0.53], [0.12, -0.535], [0.2, -0.55], [0.225, -0.575], [0.24, -0.585],
        [0.265, -0.58], [0.3, -0.555], [0.322, -0.51], [R, -BODY_H / 2],
      ]),

      // Anel: forma 2D extrudada com chanfro para pegar brilho nas bordas
      tab: new THREE.ExtrudeGeometry(tabShape(), {
        depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 20,
      }),
      mouth: new THREE.ShapeGeometry(mouthShape(), 20),
      rivet: new THREE.CylinderGeometry(0.018, 0.02, 0.012, 20),
    }),
    []
  );

  // Geometrias criadas manualmente precisam ser liberadas manualmente
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);
  useEffect(
    () => () =>
      Object.values(materials).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      }),
    [materials]
  );

  return (
    // Centraliza a lata na origem (base em -0.585, topo em 0.652) e ajusta a
    // escala à altura de referência — a mesma usada para normalizar o GLB.
    <group position-y={-0.033} scale={CAN_HEIGHT / 1.237}>
      <mesh geometry={geo.body} material={materials.body} />

      {/* Partes sem impressão: alumínio (metalness alto, reflexo nítido).
          DoubleSide porque o perfil do torno pode expor o lado interno. */}
      <mesh geometry={geo.shoulder} material={materials.shoulder} />
      <mesh geometry={geo.rim} material={materials.rim} />
      <mesh geometry={geo.panel} material={materials.panel} />

      {/* Peças da tampa: formas 2D deitadas no plano horizontal (rotação -90° em X) */}
      <mesh geometry={geo.mouth} material={materials.mouth} rotation-x={-Math.PI / 2} position-y={0.6095} />
      <mesh geometry={geo.tab} material={materials.tab} rotation-x={-Math.PI / 2} position-y={0.613} />
      <mesh geometry={geo.rivet} material={materials.rim} position-y={0.614} />

      <mesh geometry={geo.bottom} material={materials.bottom} />
    </group>
  );
}

/** Textura rosa de 1 px: ocupa o lugar do rótulo até ele ficar pronto. */
function placeholderLabel() {
  const texture = new THREE.DataTexture(new Uint8Array([232, 75, 133, 255]), 1, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}
