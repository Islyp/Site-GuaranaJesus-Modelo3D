/**
 * ============================================================================
 *  Lights — iluminação de estúdio para produto
 * ============================================================================
 *
 * A iluminação imita uma foto publicitária de lata:
 *
 *  - AMBIENTE DE ESTÚDIO (reflexos): gerado em studioEnvironment.ts e aplicado
 *    como scene.environment pelo GuaranaScene antes do primeiro frame.
 *    Performance: antes usávamos <Environment> + <Lightformer> do drei, que
 *    arrastavam para o bundle carregadores de HDR, EXR e gainmap (~40 KB gzip)
 *    que a cena nunca usava.
 *
 *  - LUZES DIRETAS, cujas intensidades seguem o roteiro do scroll:
 *      fill  hemisfério: céu rosado / chão vinho (preenche as sombras)
 *      key   luz principal, frontal-superior (volume e leitura do rótulo)
 *      rim   recorte rosado por trás (contorno da silhueta)
 *
 *    Performance: cada luz entra no shader de TODOS os materiais e é calculada
 *    para cada pixel da lata. Eram 5 luzes (2 spots e 1 ponto, os tipos mais
 *    caros); agora são 3, só hemisférica e direcionais (as mais baratas).
 *    O brilho de "vitrine" que vinha da luz pontual ficou no ambiente.
 *
 * O parâmetro `warmth` do roteiro esquenta a luz em cenas emocionais
 * (Maranhão, Final) — a temperatura de cor também conta a história.
 */
import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { scenePose } from '../animations/scrollTimeline';

// Cores pré-alocadas: interpoladas a cada frame sem criar objetos novos
const ROSA = new THREE.Color('#ff4fa3');
const VERMELHO = new THREE.Color('#ff3b2f');
const KEY_NEUTRO = new THREE.Color('#fff4ec');
const KEY_QUENTE = new THREE.Color('#ffd2b0');

export function Lights() {
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.HemisphereLight>(null);

  // A cada frame, as luzes leem o roteiro (scenePose)
  useFrame(() => {
    const p = scenePose;
    if (key.current) {
      key.current.intensity = p.key;
      key.current.color.copy(KEY_NEUTRO).lerp(KEY_QUENTE, p.warmth);
    }
    if (rim.current) {
      // direcionais não têm atenuação; o fator converte a escala antiga dos spots
      rim.current.intensity = p.rim * 0.9;
      rim.current.color.copy(ROSA).lerp(VERMELHO, p.warmth * 0.7);
    }
    if (fill.current) fill.current.intensity = p.fill;
  });

  return (
    <>
      <hemisphereLight ref={fill} args={['#ffe3ef', '#3a0a1c', 0.6]} />
      <directionalLight ref={key} position={[4, 5, 6]} intensity={2.2} />
      {/* contraluz vindo de trás à esquerda: desenha a borda rosada */}
      <directionalLight ref={rim} position={[-5, 3, -4]} intensity={2.8} />
    </>
  );
}
