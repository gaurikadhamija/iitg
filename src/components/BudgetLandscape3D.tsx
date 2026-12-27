import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Box } from 'lucide-react';
import { AllocationEntry } from '../types';
import { formatCount, formatInr } from '../services/decisionEngine';

interface BudgetLandscape3DProps {
  allocations: AllocationEntry[];
  selectedCode: string | null;
  onSelectCreator: (code: string) => void;
  height?: number;
}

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

export const BudgetLandscape3D: React.FC<BudgetLandscape3DProps> = ({
  allocations,
  selectedCode,
  onSelectCreator,
  height = 330,
}) => {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() =>
    typeof window !== 'undefined' && hasWebGL() ? '3d' : '2d'
  );
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectCreator);
  onSelectRef.current = onSelectCreator;

  const chartData = allocations.map((a) => ({
    code: a.creator.code,
    spendLakhs: Number((a.allocatedBudgetInr / 100000).toFixed(2)),
    expectedLow: a.expectedInteractionsLow,
    expectedMid: a.expectedInteractionsMid,
    expectedHigh: a.expectedInteractionsHigh,
  }));

  useEffect(() => {
    if (viewMode !== '3d' || !mountRef.current || allocations.length === 0) return;
    const container = mountRef.current;
    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 640;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf7f0f7);
    scene.fog = new THREE.Fog(0xf7f0f7, 12, 26);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(4.8, 4.9, 7.6);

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

    scene.add(new THREE.HemisphereLight(0xfdfbfd, 0xe9ddf1, 1.15));
    const key = new THREE.DirectionalLight(0xfff5f0, 1.7);
    key.position.set(6, 10, 5);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 5;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.target.set(0, 1.2, 0);

    const stageWidth = Math.max(6.2, allocations.length * 1.45 + 1.6);
    const floorGeo = new THREE.BoxGeometry(stageWidth, 0.16, 4.2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xfdfbfd,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    scene.add(floor);

    const maxBudget = Math.max(...allocations.map((a) => a.allocatedBudgetInr), 1);
    const maxHigh = Math.max(...allocations.map((a) => a.expectedInteractionsHigh), 1);
    const clickables: THREE.Object3D[] = [];

    const spacing = 1.38;
    const startX = -((allocations.length - 1) * spacing) / 2;

    allocations.forEach((entry, idx) => {
      const grp = new THREE.Group();
      const x = startX + idx * spacing;
      const isSelected = selectedCode === entry.creator.code;

      const spendH = 0.45 + (entry.allocatedBudgetInr / maxBudget) * 2.1;
      const lowH = 0.45 + (entry.expectedInteractionsLow / maxHigh) * 2.8;
      const highH = 0.45 + (entry.expectedInteractionsHigh / maxHigh) * 2.8;

      const colColor = entry.adjustedByConflict
        ? 0xf2b7a7
        : isSelected
        ? 0x321b48
        : 0xb99ae9;
      const colGeo = new THREE.BoxGeometry(0.62, spendH, 0.62);
      const colMat = new THREE.MeshStandardMaterial({
        color: colColor,
        roughness: 0.34,
        metalness: 0.18,
      });
      const colMesh = new THREE.Mesh(colGeo, colMat);
      colMesh.position.set(0, spendH / 2, 0.42);
      colMesh.castShadow = true;
      colMesh.receiveShadow = true;
      colMesh.userData.code = entry.creator.code;
      grp.add(colMesh);
      clickables.push(colMesh);

      const capGeo = new THREE.BoxGeometry(0.68, 0.08, 0.68);
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xfdfbfd,
        roughness: 0.25,
        metalness: 0.25,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(0, spendH + 0.04, 0.42);
      grp.add(cap);

      const bandH = Math.max(0.18, highH - lowH);
      const shellGeo = new THREE.CylinderGeometry(0.28, 0.28, bandH, 24);
      const shellMat = new THREE.MeshPhysicalMaterial({
        color: 0xefa5cb,
        roughness: 0.18,
        metalness: 0.05,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.position.set(0, lowH + bandH / 2, -0.58);
      shell.userData.code = entry.creator.code;
      grp.add(shell);
      clickables.push(shell);

      const stemGeo = new THREE.CylinderGeometry(0.05, 0.05, lowH, 12);
      const stemMat = new THREE.MeshStandardMaterial({
        color: 0xe9ddf1,
        roughness: 0.4,
        metalness: 0.35,
      });
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(0, lowH / 2, -0.58);
      grp.add(stem);

      if (entry.adjustedByConflict) {
        const ringGeo = new THREE.TorusGeometry(0.46, 0.035, 10, 32);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0xa4513c,
          roughness: 0.32,
          metalness: 0.45,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.05, 0.42);
        grp.add(ring);
      }

      grp.position.x = x;
      scene.add(grp);
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      const code = hits[0]?.object?.userData?.code as string | undefined;
      if (code) onSelectRef.current(code);
    };

    renderer.domElement.addEventListener('click', handleClick);

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        renderBusy = false;
        if (renderDirty && !isSoftwareGl) requestRender();
      });
    };

    controls.addEventListener('change', requestRender);
    requestRender();

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || 640;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('click', handleClick);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [viewMode, allocations, selectedCode, height]);

  if (allocations.length === 0) {
    return (
      <div className="rounded-[22px] border border-[#E3D8EB] bg-[#FDFBFD] p-8 text-center text-sm text-[#71677A]">
        No creators allocated inside the current budget constraint. Increase the budget or relax safety holds to inspect the spend landscape.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[22px] border border-[#E3D8EB] bg-[#FDFBFD] shadow-[0_10px_30px_-14px_rgba(50,27,72,0.1)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9DDF1] px-5 py-3.5">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#321B48]">
            Budget Allocation & 80% Uncertainty Landscape
          </h3>
          <p className="text-xs text-[#71677A]">
            Front columns: simulated ₹ spend · Back rose shells: illustrative low-to-high interaction range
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
            3D landscape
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
            <BarChart3 className="h-3.5 w-3.5" />
            2D chart
          </button>
        </div>
      </div>

      {viewMode === '3d' ? (
        <div>
          <div ref={mountRef} style={{ height }} className="w-full bg-[#F7F0F7]" />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E9DDF1] bg-[#FDFBFD] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#71677A]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#B99AE9]" />
                Allocated ₹
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#EFA5CB]" />
                80% range
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#F2B7A7]" />
                Conflict-capped
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allocations.map((a) => (
                <button
                  key={a.creator.code}
                  type="button"
                  onClick={() => onSelectCreator(a.creator.code)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    selectedCode === a.creator.code
                      ? 'bg-[#321B48] text-[#FDFBFD]'
                      : 'bg-[#E9DDF1]/75 text-[#321B48] hover:bg-[#E9DDF1]'
                  }`}
                >
                  {a.creator.code} · {formatInr(a.allocatedBudgetInr)}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#FDFBFD] p-5">
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#E9DDF1" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#71677A' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#71677A' }} axisLine={false} tickLine={false} unit="L" />
                <Tooltip
                  contentStyle={{
                    borderRadius: 14,
                    border: '1px solid #E3D8EB',
                    backgroundColor: '#FDFBFD',
                    boxShadow: '0 10px 30px -14px rgba(50,27,72,0.14)',
                    fontSize: 12,
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    if (name === 'spendLakhs') return [`₹${value}L (Simulated)`, 'Allocated budget'];
                    return [formatCount(Number(value)), String(name)];
                  }}
                />
                <Bar dataKey="spendLakhs" fill="#B99AE9" radius={[10, 10, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {allocations.map((a) => (
              <button
                key={a.creator.code}
                type="button"
                onClick={() => onSelectCreator(a.creator.code)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                  selectedCode === a.creator.code
                    ? 'border-[#B99AE9] bg-[#E9DDF1]/65'
                    : 'border-[#E3D8EB] bg-[#F7F0F7]/70 hover:bg-[#E9DDF1]/45'
                }`}
              >
                <span className="font-semibold text-[#321B48]">{a.creator.code}</span>
                <span className="font-mono tabular-nums text-[#71677A]">
                  {formatCount(a.expectedInteractionsLow)}–{formatCount(a.expectedInteractionsHigh)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
