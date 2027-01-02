"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

const TILT_SELECTOR = ".card.hover, .card.kpi, .card.feat, .hero-card, .stats .card, .pulse .p, .mini, .badge, .fc .d, .drv .d, .result .d";
const SPOT_SELECTOR = ".card, .pulse .p, .mini, .badge, .fc .d, .drv .d, .result .d";

export function BgNetwork() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // 1. Global 3D pointer tilt & dynamic specular spotlight across all cards
    let activeCard: HTMLElement | null = null;
    let tiltRaf = 0;

    const resetCard = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      el.style.setProperty("--tz", "0px");
    };

    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const spotCard = target?.closest?.(SPOT_SELECTOR) as HTMLElement | null;
      const tiltCard = target?.closest?.(TILT_SELECTOR) as HTMLElement | null;
      if (activeCard && activeCard !== tiltCard) {
        resetCard(activeCard);
      }
      activeCard = tiltCard;
      const refCard = tiltCard || spotCard;
      if (!refCard) return;

      const x = e.clientX;
      const y = e.clientY;
      if (tiltRaf) cancelAnimationFrame(tiltRaf);
      tiltRaf = requestAnimationFrame(() => {
        const r = refCard.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const px = x - r.left;
        const py = y - r.top;
        refCard.style.setProperty("--mx", `${px.toFixed(1)}px`);
        refCard.style.setProperty("--my", `${py.toFixed(1)}px`);

        if (!tiltCard || tiltCard.classList.contains("chart") || tiltCard.closest(".chart")) {
          return;
        }

        const nx = (px / r.width - 0.5) * 2;
        const ny = (py / r.height - 0.5) * 2;
        const rx = THREE.MathUtils.clamp(-ny * 4.2, -5, 5);
        const ry = THREE.MathUtils.clamp(nx * 4.2, -5, 5);
        tiltCard.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        tiltCard.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        tiltCard.style.setProperty("--tz", "10px");
      });
    };

    const onPointerLeaveWindow = () => {
      resetCard(activeCard);
      activeCard = null;
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onPointerLeaveWindow);

    // 2. IntersectionObserver for 3D scroll reveals
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    const observeReveals = () => {
      document.querySelectorAll(".reveal:not(.in)").forEach((el) => io.observe(el));
    };
    observeReveals();

    // 3. Monochrome emoji preservation (\uFE0E)
    const HAS = /\p{Extended_Pictographic}/u;
    const FIX = /(\p{Extended_Pictographic})(?:\uFE0F|(?!\uFE0E))/gu;
    const skip = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT"]);
    const mono = (root: Node) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.parentNode || skip.has(n.parentNode.nodeName) || !n.nodeValue || !HAS.test(n.nodeValue)) continue;
        const v = n.nodeValue.replace(FIX, "$1\uFE0E");
        if (v !== n.nodeValue) n.nodeValue = v;
      }
    };
    let pending = false;
    const mo = new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        mono(document.body);
        observeReveals();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    mono(document.body);

    // 4. Site-wide GPU-Instanced Three.js 3D Ambient Depth Backdrop
    const host = hostRef.current;
    let cleanup3d: (() => void) | null = null;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (host && !reducedMotion) {
      try {
        const renderer = new THREE.WebGLRenderer({
          antialias: false,
          alpha: true,
          powerPreference: "low-power",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2("#050507", 0.052);

        const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 45);
        camera.position.set(0, 1.2, 10.5);

        const hemi = new THREE.HemisphereLight("#c9cdd3", "#050507", 0.7);
        const rim = new THREE.DirectionalLight("#ff1a40", 1.8);
        rim.position.set(6, 5, 4);
        const fill = new THREE.DirectionalLight("#c9cdd3", 1.1);
        fill.position.set(-6, -3, 6);
        scene.add(hemi, rim, fill);

        // Deep 3D floor grid plane
        const grid = new THREE.GridHelper(44, 34, "#4d525a", "#15151c");
        grid.position.set(0, -4.5, -6);
        scene.add(grid);

        // 140 GPU-instanced 3D polyhedra in 1 draw call
        const COUNT = 140;
        const geo = new THREE.OctahedronGeometry(0.18, 0);
        const mat = new THREE.MeshStandardMaterial({
          color: "#ffffff",
          metalness: 0.82,
          roughness: 0.28,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

        const nodes = Array.from({ length: COUNT }, (_, i) => ({
          x: ((i * 73) % 280) / 10 - 14,
          y: ((i * 41) % 160) / 10 - 8,
          z: -((i * 29) % 180) / 10,
          sx: 0.45 + ((i * 17) % 10) * 0.09,
          speed: 0.14 + ((i * 13) % 9) * 0.03,
          phase: i * 0.47,
        }));

        const silver = new THREE.Color("#c9cdd3");
        const dim = new THREE.Color("#4d525a");
        const crimson = new THREE.Color("#ff1a40");
        for (let i = 0; i < COUNT; i++) {
          mesh.setColorAt(i, i % 5 === 0 ? crimson : i % 2 === 0 ? silver : dim);
        }
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        scene.add(mesh);

        let targetCamX = 0;
        let targetCamY = 1.2;
        const onParallax = (e: PointerEvent) => {
          targetCamX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 1.4;
          targetCamY = 1.2 - (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.8;
        };
        window.addEventListener("pointermove", onParallax, { passive: true });

        const onResize = () => {
          camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
        };
        window.addEventListener("resize", onResize);

        const dummy = new THREE.Object3D();
        let raf = 0;
        const animate = (now: number) => {
          raf = requestAnimationFrame(animate);
          if (document.hidden) return;
          const t = now * 0.0005;
          camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, 0.04);
          camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, 0.04);
          camera.lookAt(0, 0, -4);

          grid.position.z = -6 + ((t * 1.6) % 1.3);

          for (let i = 0; i < COUNT; i++) {
            const n = nodes[i];
            dummy.position.set(
              n.x + Math.sin(t * n.speed + n.phase) * 0.45,
              n.y + Math.cos(t * n.speed * 0.8 + n.phase) * 0.35,
              n.z
            );
            dummy.rotation.set(t * n.speed + n.phase, t * 0.7 + n.phase, 0);
            dummy.scale.setScalar(n.sx);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(animate);

        cleanup3d = () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("pointermove", onParallax);
          window.removeEventListener("resize", onResize);
          geo.dispose();
          mat.dispose();
          renderer.dispose();
          if (renderer.domElement.parentNode === host) {
            host.removeChild(renderer.domElement);
          }
        };
      } catch {
        // Gracefully fall back if WebGL context is unavailable
      }
    }

    return () => {
      if (tiltRaf) cancelAnimationFrame(tiltRaf);
      document.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onPointerLeaveWindow);
      io.disconnect();
      mo.disconnect();
      cleanup3d?.();
    };
  }, []);

  return <div ref={hostRef} id="bgnet" aria-hidden="true" />;
}
