import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Box, Layers } from 'lucide-react';
import { PlanSnapshot } from '../types';

type AgentKey = 'trend' | 'intel' | 'auditor' | 'engine';

interface AgentOrbit3DProps {
  plan: PlanSnapshot;
  selectedAgent: AgentKey;
  onSelectAgent: (agent: AgentKey) => void;
  height?: number;
}

const AGENT_META: Record<
  AgentKey,
  { name: string; colorHex: number; cssColor: string; role: string }
> = {
  engine: {
    name: 'Decision Engine',
    colorHex: 0x321b48,
    cssColor: '#321B48',
    role: 'Synthesizes all evidence into one plan',
  },
  trend: {
    name: 'Trend Scout',
    colorHex: 0xb99ae9,
    cssColor: '#B99AE9',
    role: 'Radar-guided topic momentum forecasting',
  },
  intel: {
    name: 'Influencer Intel',
    colorHex: 0xefa5cb,
    cssColor: '#EFA5CB',
    role: 'Performance predictions & uncertainty range',
  },
  auditor: {
    name: 'Campaign Auditor',
    colorHex: 0xf2b7a7,
    cssColor: '#F2B7A7',
    role: 'Neutral reliability & compliance checks',
  },
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function buildCompositeNode(key: AgentKey, colorHex: number): THREE.Group {
  const isCore = key === 'engine';
  const group = new THREE.Group();

  // Warm porcelain plinth base
  const baseGeo = isCore
    ? new THREE.CylinderGeometry(1.06, 1.2, 0.28, 40)
    : new THREE.CylinderGeometry(0.62, 0.72, 0.2, 32);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xfdfbfd,
    roughness: 0.74,
    metalness: 0.04,
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = isCore ? 0.14 : 0.1;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Subtle metallic collar ring
  const collarGeo = isCore
    ? new THREE.TorusGeometry(0.9, 0.055, 16, 48)
    : new THREE.TorusGeometry(0.56, 0.042, 14, 36);
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 0.85,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = isCore ? 0.34 : 0.27;
  collar.castShadow = true;
  group.add(collar);

  // Sculpted agent prism core
  const coreGeo = isCore
    ? new THREE.OctahedronGeometry(0.54, 0)
    : key === 'trend'
    ? new THREE.ConeGeometry(0.32, 0.56, 8)
    : key === 'intel'
    ? new THREE.IcosahedronGeometry(0.33, 0)
    : new THREE.CylinderGeometry(0.28, 0.28, 0.44, 6);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.18,
    metalness: isCore ? 0.26 : 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = isCore ? 1.04 : 0.8;
  core.castShadow = true;
  core.name = 'floating_core';
  group.add(core);

  // Orbital halo ring (Trend Scout also gains an angled radar arc)
  const haloGeo = isCore
    ? new THREE.TorusGeometry(1.06, 0.02, 10, 64)
    : new THREE.TorusGeometry(0.66, 0.018, 10, 48);
  const haloMat = new THREE.MeshStandardMaterial({
    color: 0xe9ddf1,
    roughness: 0.36,
    metalness: 0.35,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = key === 'trend' ? Math.PI / 2 : Math.PI * 0.42;
  halo.position.y = isCore ? 1.04 : 0.8;
  halo.name = 'halo_ring';
  group.add(halo);

  return group;
}

export const AgentOrbit3D: React.FC<AgentOrbit3DProps> = ({
  plan,
  selectedAgent,
  onSelectAgent,
  height = 350,
}) => {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() =>
    typeof window !== 'undefined' && hasWebGL() ? '3d' : '2d'
  );
  const [hoveredAgent, setHoveredAgent] = useState<AgentKey | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectAgent);
  const selectedRef = useRef(selectedAgent);
  onSelectRef.current = onSelectAgent;
  selectedRef.current = selectedAgent;

  const conflictCount = plan.conflicts.length;

  useEffect(() => {
    if (viewMode !== '3d' || !mountRef.current) return;
    const container = mountRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareGl();

    const width = container.clientWidth || 640;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf7f0f7);
    scene.fog = new THREE.Fog(0xf7f0f7, 11, 24);

    const camera = new THREE.PerspectiveCamera(37, width / height, 0.1, 60);
    camera.position.set(0, 4.9, 8.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xfdfbfd, 0xe9ddf1, 1.12);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4ee, 1.75);
    keyLight.position.set(5, 9, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xefa5cb, 0.55);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Warm porcelain stage
    const stageGeo = new THREE.CylinderGeometry(4.45, 4.6, 0.12, 64);
    const stageMat = new THREE.MeshStandardMaterial({
      color: 0xfdfbfd,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.position.y = -0.06;
    stage.receiveShadow = true;
    scene.add(stage);

    const ringGeo = new THREE.RingGeometry(2.74, 2.79, 80);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe9ddf1,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    scene.add(ring);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 6.2;
    controls.maxDistance = 13;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.target.set(0, 0.78, 0);

    const nodes: Record<AgentKey, THREE.Group> = {
      engine: buildCompositeNode('engine', AGENT_META.engine.colorHex),
      trend: buildCompositeNode('trend', AGENT_META.trend.colorHex),
      intel: buildCompositeNode('intel', AGENT_META.intel.colorHex),
      auditor: buildCompositeNode('auditor', AGENT_META.auditor.colorHex),
    };

    const radius = 2.76;
    const positions: Record<AgentKey, [number, number, number]> = {
      engine: [0, 0, 0],
      trend: [-Math.cos(Math.PI / 6) * radius, 0, -Math.sin(Math.PI / 6) * radius],
      intel: [Math.cos(Math.PI / 6) * radius, 0, -Math.sin(Math.PI / 6) * radius],
      auditor: [0, 0, radius],
    };

    const clickableMeshes: THREE.Object3D[] = [];
    (Object.keys(nodes) as AgentKey[]).forEach((k) => {
      const grp = nodes[k];
      grp.position.set(...positions[k]);
      grp.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.agentKey = k;
          clickableMeshes.push(child);
        }
      });
      scene.add(grp);
    });

    // Curved signal trails + animated flowing light packets
    interface SignalPacket {
      mesh: THREE.Mesh;
      curve: THREE.QuadraticBezierCurve3;
      speed: number;
      phase: number;
    }
    const packets: SignalPacket[] = [];
    const packetGeo = new THREE.SphereGeometry(0.068, 12, 12);
    const _tmpPos = new THREE.Vector3();

    const addTrail = (
      from: [number, number, number],
      to: [number, number, number],
      colorHex: number,
      raise: number,
      count: number
    ) => {
      const start = new THREE.Vector3(from[0], 0.72, from[2]);
      const end = new THREE.Vector3(to[0], 0.96, to[2]);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += raise;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.024, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.3,
        metalness: 0.15,
        transparent: true,
        opacity: 0.58,
      });
      scene.add(new THREE.Mesh(tubeGeo, tubeMat));

      for (let i = 0; i < count; i++) {
        const pMat = new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.55,
          roughness: 0.2,
        });
        const m = new THREE.Mesh(packetGeo, pMat);
        scene.add(m);
        packets.push({ mesh: m, curve, speed: 0.28 + i * 0.04, phase: i / count });
      }
    };

    addTrail(positions.trend, positions.engine, 0xb99ae9, 0.75, 2);
    addTrail(positions.intel, positions.engine, 0xefa5cb, 0.75, 2);
    addTrail(positions.auditor, positions.engine, 0xf2b7a7, 0.75, 2);
    if (conflictCount > 0) {
      addTrail(positions.intel, positions.auditor, 0xa4513c, 0.28, 1);
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let lastMove = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const now = Date.now();
      if (now - lastMove < 50) return;
      lastMove = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitKey = hits[0]?.object?.userData?.agentKey as AgentKey | undefined;
      renderer.domElement.style.cursor = hitKey ? 'pointer' : 'grab';
      setHoveredAgent(hitKey ?? null);
    };

    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitKey = hits[0]?.object?.userData?.agentKey as AgentKey | undefined;
      if (hitKey) onSelectRef.current(hitKey);
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('click', handleClick);

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || 640;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    const animate = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();
      const active = selectedRef.current;

      (Object.keys(nodes) as AgentKey[]).forEach((k, idx) => {
        const grp = nodes[k];
        const targetScale = active === k ? 1.12 : 1.0;
        grp.scale.setScalar(grp.scale.x + (targetScale - grp.scale.x) * 0.12);

        const core = grp.getObjectByName('floating_core');
        const halo = grp.getObjectByName('halo_ring');
        if (core && !prefersReduced) {
          core.rotation.y = elapsed * (k === 'engine' ? 0.32 : 0.44) + idx;
          core.position.y = (k === 'engine' ? 1.04 : 0.8) + Math.sin(elapsed * 1.3 + idx * 1.6) * 0.05;
        }
        if (halo && !prefersReduced) {
          halo.rotation.z = elapsed * 0.28 + idx;
        }
      });

      packets.forEach((p) => {
        const t = (elapsed * p.speed + p.phase) % 1;
        p.curve.getPointAt(t, _tmpPos);
        p.mesh.position.copy(_tmpPos);
      });

      controls.update();
      renderer.render(scene, camera);

      if (prefersReduced) return;
      if (isSoftwareGl) afterDraw(animate);
      else frameId = requestAnimationFrame(animate);
    };

    if (prefersReduced) {
      packets.forEach((p) => {
        p.curve.getPointAt(p.phase, _tmpPos);
        p.mesh.position.copy(_tmpPos);
      });
      controls.addEventListener('change', () => {
        if (!disposed) renderer.render(scene, camera);
      });
      renderer.render(scene, camera);
    } else {
      animate();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('click', handleClick);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [viewMode, conflictCount, height]);

  return (
    <div className="overflow-hidden rounded-[22px] border border-[#E3D8EB] bg-[#FDFBFD] shadow-[0_10px_30px_-14px_rgba(50,27,72,0.1)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9DDF1] px-5 py-3.5">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#321B48]">
            Agent Collaboration Orbit
          </h3>
          <p className="text-xs text-[#71677A]">
            {conflictCount > 0
              ? `${conflictCount} active disagreement${conflictCount > 1 ? 's' : ''} flowing through Decision Engine`
              : 'Signal trails aligned across all three agents'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E9DDF1] bg-[#F7F0F7] p-1">
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === '3d'
                ? 'bg-[#FDFBFD] text-[#321B48] shadow-xs'
                : 'text-[#71677A] hover:text-[#321B48]'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            3D orbit
          </button>
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === '2d'
                ? 'bg-[#FDFBFD] text-[#321B48] shadow-xs'
                : 'text-[#71677A] hover:text-[#321B48]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            2D diagram
          </button>
        </div>
      </div>

      {viewMode === '3d' ? (
        <div className="relative bg-[#F7F0F7]">
          <div ref={mountRef} style={{ height }} className="w-full" />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E9DDF1] bg-[#FDFBFD] px-4 py-2.5 text-xs text-[#71677A]">
            <span>
              {hoveredAgent
                ? `Inspect: ${AGENT_META[hoveredAgent].name}`
                : 'Drag to orbit · Flowing signals show agent evidence'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(AGENT_META) as AgentKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectAgent(key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedAgent === key
                      ? 'bg-[#321B48] text-[#FDFBFD]'
                      : 'bg-[#E9DDF1]/75 text-[#321B48] hover:bg-[#E9DDF1]'
                  }`}
                >
                  {AGENT_META[key].name}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#F7F0F7] p-5">
          <svg
            viewBox="0 0 600 280"
            className="mx-auto w-full max-w-[600px]"
            role="img"
            aria-label="2D Agent Collaboration Diagram"
          >
            <circle cx="300" cy="140" r="108" fill="none" stroke="#E9DDF1" strokeWidth="1.5" strokeDasharray="4 6" />
            <line x1="120" y1="88" x2="300" y2="140" stroke="#B99AE9" strokeWidth="2.5" strokeOpacity="0.85" />
            <line x1="480" y1="88" x2="300" y2="140" stroke="#EFA5CB" strokeWidth="2.5" strokeOpacity="0.85" />
            <line x1="300" y1="238" x2="300" y2="140" stroke="#F2B7A7" strokeWidth="2.5" strokeOpacity="0.9" />
            {conflictCount > 0 && (
              <line x1="480" y1="88" x2="300" y2="238" stroke="#A4513C" strokeWidth="1.8" strokeDasharray="6 5" />
            )}

            {[
              { key: 'engine' as AgentKey, x: 300, y: 140, r: 44, label: 'Decision', sub: 'Engine' },
              { key: 'trend' as AgentKey, x: 120, y: 88, r: 34, label: 'Trend', sub: 'Scout' },
              { key: 'intel' as AgentKey, x: 480, y: 88, r: 34, label: 'Influencer', sub: 'Intel' },
              { key: 'auditor' as AgentKey, x: 300, y: 238, r: 34, label: 'Campaign', sub: 'Auditor' },
            ].map((node) => {
              const active = selectedAgent === node.key;
              return (
                <g key={node.key} onClick={() => onSelectAgent(node.key)} className="cursor-pointer">
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={active ? node.r + 5 : node.r}
                    fill="#FDFBFD"
                    stroke={AGENT_META[node.key].cssColor}
                    strokeWidth={active ? 3.5 : 2.2}
                  />
                  <text x={node.x} y={node.y - 3} textAnchor="middle" className="fill-[#321B48] text-[11px] font-semibold">
                    {node.label}
                  </text>
                  <text x={node.x} y={node.y + 11} textAnchor="middle" className="fill-[#71677A] text-[10px]">
                    {node.sub}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {(Object.keys(AGENT_META) as AgentKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onSelectAgent(key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedAgent === key
                    ? 'bg-[#321B48] text-[#FDFBFD]'
                    : 'bg-[#FDFBFD] border border-[#E3D8EB] text-[#321B48]'
                }`}
              >
                {AGENT_META[key].name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
