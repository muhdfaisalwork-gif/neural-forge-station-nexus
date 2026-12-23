import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface TransformerExplorer3DProps {
  probs: number[][];
  reducedMotion: boolean;
}

const TransformerExplorer3D: React.FC<TransformerExplorer3DProps> = ({ probs, reducedMotion }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let rafId = 0;

    try {
      const width = Math.max(260, host.clientWidth);
      const height = 240;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0B0E14');

      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      camera.position.set(0, 4.2, 6.2);
      camera.lookAt(0, 0.6, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      host.innerHTML = '';
      host.appendChild(renderer.domElement);

      renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        setFallback(true);
      });

      const amb = new THREE.AmbientLight(0xEAE4D7, 0.7);
      const dir = new THREE.DirectionalLight(0xF2A65A, 1.3);
      dir.position.set(4, 6, 4);
      scene.add(amb, dir);

      const group = new THREE.Group();
      scene.add(group);

      const geom = new THREE.BoxGeometry(0.75, 1, 0.75);
      const bars: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const p = probs[i]?.[j] ?? 0;
          const isFuture = j > i;
          const color = isFuture && p > 0.01 ? 0xE85D4A : p > 0.01 ? 0x3CC7B5 : 0x242D3B;
          const mat = new THREE.MeshStandardMaterial({
            color,
            roughness: 0.4,
            metalness: 0.35,
          });
          const mesh = new THREE.Mesh(geom, mat);
          const h = Math.max(0.12, p * 2.8);
          mesh.scale.y = h;
          mesh.position.set((j - 1.5) * 1.05, h / 2, (i - 1.5) * 1.05);
          group.add(mesh);
          bars.push(mesh);
        }
      }

      const grid = new THREE.GridHelper(5.5, 11, 0x3E4D66, 0x1F2734);
      scene.add(grid);

      let t = 0;
      const animate = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);
        if (!reducedMotion) t += 0.008;
        group.rotation.y = Math.sin(t) * 0.45 + 0.35;
        renderer.render(scene, camera);
      };
      animate();

      const ro = new ResizeObserver(() => {
        if (disposed) return;
        const nw = Math.max(260, host.clientWidth);
        camera.aspect = nw / height;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, height);
      });
      ro.observe(host);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        geom.dispose();
        for (const m of bars) (m.material as THREE.Material).dispose();
        renderer.dispose();
      };
    } catch {
      setFallback(true);
      return undefined;
    }
  }, [probs, reducedMotion]);

  if (fallback) {
    return (
      <div className="panel-inset flex h-44 items-center justify-center text-xs text-[#9AA3B2]">
        WebGL unavailable — continue using the 2D Attention Matrix above.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#2B3546] bg-[#0B0E14]">
      <div className="flex items-center justify-between border-b border-[#2B3546] px-3 py-1.5 font-mono-tech text-[10px] uppercase text-[#9AA3B2]">
        <span>3D Attention Tower View (Lazy Three.js)</span>
        <span className="text-[#3CC7B5]">Teal = Causal · Red = Leak</span>
      </div>
      <div ref={hostRef} className="h-[240px] w-full" />
    </div>
  );
};

export default TransformerExplorer3D;
