"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createStudioEnvironment } from "@/lib/procedural3d";

const TILT_SELECTOR =
  ".card.hover, .card.kpi, .card.feat, .hero-card, .stats .card, .pulse .p, .mini, .badge, .fc .d, .drv .d, .result .d";
const SPOT_SELECTOR = ".card, .pulse .p, .mini, .badge, .fc .d, .drv .d, .result .d";

export function BgNetwork() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // 1. Global 3D pointer tilt (display cards) & dynamic specular rim spotlight (all panels)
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
        const rx = THREE.MathUtils.clamp(-ny * 4.0, -4.5, 4.5);
        const ry = THREE.MathUtils.clamp(nx * 4.0, -4.5, 4.5);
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

    // 2. IntersectionObserver for smooth 3D scroll reveals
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

    // 4. Site-wide GPU-Instanced Three.js Studio PBR Architectural Depth Backdrop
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
        renderer.toneMappingExposure = 1.08;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2("#050507", 0.055);

        const envMap = createStudioEnvironment(renderer);
        scene.environment = envMap;

        const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 48);
        camera.position.set(0, 1.35, 11);

        const hemi = new THREE.HemisphereLight("#c9cdd3", "#050507", 0.55);
        const key = new THREE.DirectionalLight("#f2f4f7", 1.25);
        key.position.set(5, 8, 6);
        const rim = new THREE.DirectionalLight("#ff1a40", 1.9);
        rim.position.set(-7, 4, -3);
        scene.add(hemi, key, rim);

        // Deep architectural perspective grid
        const grid = new THREE.GridHelper(48, 36, "#4d525a", "#15151c");
        grid.position.set(0, -4.6, -7);
        scene.add(grid);

        // Layer 1: 110 GPU-instanced beveled hexagonal data prisms (1 draw call)
        const PRISM_COUNT = 110;
        const prismGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.46, 6);
        const pbrMat = new THREE.MeshStandardMaterial({
          color: "#ffffff",
          metalness: 0.88,
          roughness: 0.24,
          envMap,
          envMapIntensity: 1.35,
        });
        const prismMesh = new THREE.InstancedMesh(prismGeo, pbrMat, PRISM_COUNT);
        prismMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

        const prismNodes = Array.from({ length: PRISM_COUNT }, (_, i) => ({
          x: ((i * 79) % 280) / 10 - 14,
          y: ((i * 43) % 160) / 10 - 8,
          z: -((i * 31) % 190) / 10,
          sx: 0.5 + ((i * 19) % 10) * 0.08,
          speed: 0.12 + ((i * 13) % 9) * 0.025,
          phase: i * 0.53,
        }));

        // Layer 2: 28 GPU-instanced precision gyro rings (1 draw call)
        const RING_COUNT = 28;
        const ringGeo = new THREE.TorusGeometry(0.36, 0.024, 10, 28);
        const ringMesh = new THREE.InstancedMesh(ringGeo, pbrMat, RING_COUNT);
        ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

        const ringNodes = Array.from({ length: RING_COUNT }, (_, i) => ({
          x: ((i * 107) % 240) / 10 - 12,
          y: ((i * 67) % 140) / 10 - 7,
          z: -2 - ((i * 41) % 150) / 10,
          sx: 0.65 + ((i * 11) % 8) * 0.12,
          speed: 0.1 + ((i * 7) % 7) * 0.03,
          phase: i * 0.9,
        }));

        const silver = new THREE.Color("#c9cdd3");
        const obsidian = new THREE.Color("#4d525a");
        const crimson = new THREE.Color("#ff1a40");

        for (let i = 0; i < PRISM_COUNT; i++) {
          prismMesh.setColorAt(i, i % 6 === 0 ? crimson : i % 2 === 0 ? silver : obsidian);
        }
        if (prismMesh.instanceColor) prismMesh.instanceColor.needsUpdate = true;

        for (let i = 0; i < RING_COUNT; i++) {
          ringMesh.setColorAt(i, i % 3 === 0 ? crimson : silver);
        }
        if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;

        scene.add(prismMesh, ringMesh);

        let targetCamX = 0;
        let targetCamY = 1.35;
        const onParallax = (e: PointerEvent) => {
          targetCamX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 1.6;
          targetCamY = 1.35 - (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.85;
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
          camera.lookAt(0, 0, -4.5);

          grid.position.z = -7 + ((t * 1.4) % 1.33);

          for (let i = 0; i < PRISM_COUNT; i++) {
            const n = prismNodes[i];
            dummy.position.set(
              n.x + Math.sin(t * n.speed + n.phase) * 0.4,
              n.y + Math.cos(t * n.speed * 0.8 + n.phase) * 0.35,
              n.z
            );
            dummy.rotation.set(t * n.speed + n.phase, t * 0.65 + n.phase, 0);
            dummy.scale.setScalar(n.sx);
            dummy.updateMatrix();
            prismMesh.setMatrixAt(i, dummy.matrix);
          }
          prismMesh.instanceMatrix.needsUpdate = true;

          for (let i = 0; i < RING_COUNT; i++) {
            const r = ringNodes[i];
            dummy.position.set(r.x, r.y + Math.sin(t * 0.6 + r.phase) * 0.3, r.z);
            dummy.rotation.set(t * r.speed + r.phase, t * r.speed * 1.2, r.phase);
            dummy.scale.setScalar(r.sx);
            dummy.updateMatrix();
            ringMesh.setMatrixAt(i, dummy.matrix);
          }
          ringMesh.instanceMatrix.needsUpdate = true;

          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(animate);

        cleanup3d = () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("pointermove", onParallax);
          window.removeEventListener("resize", onResize);
          prismGeo.dispose();
          ringGeo.dispose();
          pbrMat.dispose();
          envMap.dispose();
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
