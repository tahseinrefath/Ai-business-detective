"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  ColorGradingShader,
  createBeveledPlinthGeometry,
  createDataPillarGeometry,
  createMsuMaterialSet,
  createPrecisionLensRingGeometry,
  createStudioEnvironment,
  createVolumetricBeamMaterial,
} from "@/lib/procedural3d";

export interface SceneBarDatum {
  name: string;
  value: number;
  positive?: boolean;
}

interface Scene3DProps {
  bars?: SceneBarDatum[];
  title?: string;
  subtitle?: string;
  height?: number;
}

const DEFAULT_BARS: SceneBarDatum[] = [
  { name: "Electronics", value: 92, positive: true },
  { name: "Accessories", value: 68, positive: true },
  { name: "Audio", value: 54, positive: true },
  { name: "Displays", value: 79, positive: true },
  { name: "Laptops (S)", value: 28, positive: false },
  { name: "Peripherals", value: 61, positive: true },
];

const INSTANCE_COUNT = 160;

export function Scene3D({
  bars,
  title = "3D Analytics Stage",
  subtitle = "Procedural geometry · MSU PBR · PCF shadows · GPU instancing · Volumetric light · Color grading",
  height = 360,
}: Scene3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [quality, setQuality] = useState<"ultra" | "balanced">("ultra");
  const [paused, setPaused] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [stats, setStats] = useState({ fps: 60, calls: 0 });

  const normalizedBars = useMemo(() => {
    const src = bars && bars.length ? bars.slice(0, 6) : DEFAULT_BARS;
    const maxAbs = Math.max(...src.map((b) => Math.abs(b.value)), 1);
    const padded = [...src];
    while (padded.length < 6) {
      padded.push({ name: "—", value: 0, positive: true });
    }
    return padded.map((b) => ({
      name: b.name,
      height: Math.max(0.14, (Math.abs(b.value) / maxAbs) * 1.48),
      positive: b.positive ?? b.value >= 0,
    }));
  }, [bars]);

  const barsTargetRef = useRef(normalizedBars);
  useEffect(() => {
    barsTargetRef.current = normalizedBars;
  }, [normalizedBars]);

  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPaused(true);
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError("WebGL 3D hardware context unavailable in this browser.");
      return;
    }

    const dprCap = quality === "ultra" ? 1.75 : 1.0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(host.clientWidth || 640, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2("#050507", 0.065);

    const camera = new THREE.PerspectiveCamera(
      40,
      (host.clientWidth || 640) / height,
      0.1,
      40
    );
    camera.position.set(0, 2.85, 5.9);
    camera.lookAt(0, 0.72, 0);

    // Environment & MSU PBR material suite
    const envMap = createStudioEnvironment(renderer);
    scene.environment = envMap;
    const msu = createMsuMaterialSet(envMap);

    // Lights & high-precision shadow frustum
    const hemi = new THREE.HemisphereLight("#c9cdd3", "#050507", 0.45);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#f2f4f7", 2.35);
    keyLight.position.set(3.8, 6.2, 4.4);
    keyLight.castShadow = true;
    const shadowRes = quality === "ultra" ? 2048 : 1024;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.bias = -0.00035;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimSpot = new THREE.SpotLight("#ff1a40", 14, 14, Math.PI / 4.5, 0.65, 1.4);
    rimSpot.position.set(-3.4, 4.6, -2.4);
    rimSpot.target.position.set(0, 0.4, 0);
    rimSpot.castShadow = true;
    rimSpot.shadow.mapSize.set(1024, 1024);
    rimSpot.shadow.bias = -0.0004;
    scene.add(rimSpot, rimSpot.target);

    // Stage floor receiving shadows
    const floorGeo = new THREE.CircleGeometry(7.2, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, msu.floor);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(11, 22, "#4d525a", "#15151c");
    gridHelper.position.y = 0.004;
    scene.add(gridHelper);

    // Stage root group (rotated smoothly on drag/hover)
    const stage = new THREE.Group();
    scene.add(stage);

    // Procedural architectural plinth + precision CNC lens bezel
    const plinthGeo = createBeveledPlinthGeometry(2.15, 0.24, 8);
    const plinthMesh = new THREE.Mesh(plinthGeo, msu.obsidian);
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    stage.add(plinthMesh);

    const lensGeo = createPrecisionLensRingGeometry();
    const lensMesh = new THREE.Mesh(lensGeo, msu.chrome);
    lensMesh.position.y = 0.285;
    lensMesh.castShadow = true;
    lensMesh.receiveShadow = true;
    stage.add(lensMesh);

    // Procedural 3D Data Pillars driven dynamically by live dataset KPIs
    const pillarGeo = createDataPillarGeometry(0.32, 0.32);
    const pillarMeshes: THREE.Mesh[] = [];
    const pillarSpacing = 0.48;
    const xOffset = -((6 - 1) * pillarSpacing) / 2;

    for (let i = 0; i < 6; i++) {
      const mat = i === 0 ? msu.crimson : msu.chrome;
      const mesh = new THREE.Mesh(pillarGeo, mat);
      mesh.position.set(xOffset + i * pillarSpacing, 0.285, 0);
      mesh.scale.set(1, barsTargetRef.current[i]?.height ?? 0.4, 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      stage.add(mesh);
      pillarMeshes.push(mesh);
    }

    // Volumetric light cones (custom additive Fresnel GLSL shader)
    const coneGeo = new THREE.ConeGeometry(2.1, 4.4, 48, 1, true);
    const crimsonBeamMat = createVolumetricBeamMaterial("#ff1a40", 0.2);
    const chromeBeamMat = createVolumetricBeamMaterial("#c9cdd3", 0.14);

    const crimsonBeam = new THREE.Mesh(coneGeo, crimsonBeamMat);
    crimsonBeam.position.set(-0.6, 2.35, -0.35);
    crimsonBeam.rotation.z = -0.18;
    stage.add(crimsonBeam);

    const chromeBeam = new THREE.Mesh(coneGeo, chromeBeamMat);
    chromeBeam.position.set(0.75, 2.55, 0.25);
    chromeBeam.rotation.z = 0.14;
    stage.add(chromeBeam);

    // GPU InstancedMesh: 160 orbiting micro-telemetry shards in 1 draw call
    const shardGeo = new THREE.OctahedronGeometry(0.045, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      metalness: 0.85,
      roughness: 0.22,
      envMap,
      envMapIntensity: 1.4,
    });
    const instancedShards = new THREE.InstancedMesh(shardGeo, shardMat, INSTANCE_COUNT);
    instancedShards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instancedShards.castShadow = false;
    instancedShards.receiveShadow = false;

    const shardMeta = Array.from({ length: INSTANCE_COUNT }, (_, idx) => {
      const radius = 1.9 + ((idx * 37) % 100) / 48;
      const angle = (idx / INSTANCE_COUNT) * Math.PI * 2 * 3;
      const speed = 0.12 + ((idx * 13) % 17) * 0.012;
      const yBase = 0.35 + ((idx * 23) % 100) / 42;
      const scale = 0.65 + ((idx * 19) % 10) * 0.07;
      return { radius, angle, speed, yBase, scale };
    });

    const chromeColor = new THREE.Color("#c9cdd3");
    const crimsonColor = new THREE.Color("#ff1a40");
    for (let i = 0; i < INSTANCE_COUNT; i++) {
      instancedShards.setColorAt(i, i % 4 === 0 ? crimsonColor : chromeColor);
    }
    if (instancedShards.instanceColor) {
      instancedShards.instanceColor.needsUpdate = true;
    }
    scene.add(instancedShards);

    // Post-processing pipeline: Render -> UnrealBloom -> Filmic Color Grading -> OutputPass
    const width = host.clientWidth || 640;
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      quality === "ultra" ? 0.34 : 0.22,
      0.35,
      0.82
    );
    composer.addPass(bloomPass);

    const gradePass = new ShaderPass(ColorGradingShader);
    composer.addPass(gradePass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // Pointer parallax & drag orbit
    let targetYaw = 0.28;
    let targetPitch = 0;
    let dragging = false;
    let lastX = 0;
    let autoYaw = 0.28;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2;
      targetPitch = THREE.MathUtils.clamp(-ny * 0.14, -0.18, 0.18);
      if (dragging) {
        autoYaw += (e.clientX - lastX) * 0.008;
        lastX = e.clientX;
      } else {
        targetYaw = autoYaw + nx * 0.22;
      }
    };
    const onPointerUp = () => {
      dragging = false;
    };

    host.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    // Visibility + IntersectionObserver GPU pause guards
    let inViewport = true;
    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(host);

    const ro = new ResizeObserver(() => {
      const w = Math.max(host.clientWidth, 240);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
      composer.setSize(w, height);
      bloomPass.resolution.set(w, height);
    });
    ro.observe(host);

    // Animation loop with zero per-frame object allocation
    const dummy = new THREE.Object3D();
    let raf = 0;
    let prevTime = performance.now();
    let fpsAccum = 0;
    let fpsFrames = 0;

    const renderFrame = (now: number) => {
      raf = requestAnimationFrame(renderFrame);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      if (pausedRef.current || document.hidden || !inViewport) {
        return;
      }

      const t = now * 0.001;
      if (!dragging) {
        autoYaw += dt * 0.18;
        targetYaw = autoYaw;
      }

      stage.rotation.y = THREE.MathUtils.lerp(stage.rotation.y, targetYaw, 0.08);
      stage.rotation.x = THREE.MathUtils.lerp(stage.rotation.x, targetPitch, 0.08);
      lensMesh.rotation.y = -t * 0.22;

      // Smoothly animate procedural pillars to match live dashboard metrics
      const targets = barsTargetRef.current;
      for (let i = 0; i < pillarMeshes.length; i++) {
        const mesh = pillarMeshes[i];
        const target = targets[i];
        if (!target) continue;
        mesh.scale.y = THREE.MathUtils.lerp(mesh.scale.y, target.height, 0.12);
        const wantMat = !target.positive || i === 0 ? msu.crimson : msu.chrome;
        if (mesh.material !== wantMat) {
          mesh.material = wantMat;
        }
      }

      // Update instanced GPU telemetry shards in a single draw call
      for (let i = 0; i < INSTANCE_COUNT; i++) {
        const m = shardMeta[i];
        const a = m.angle + t * m.speed;
        dummy.position.set(
          Math.cos(a) * m.radius,
          m.yBase + Math.sin(t * 1.4 + i) * 0.12,
          Math.sin(a) * m.radius
        );
        dummy.rotation.set(t * 0.6 + i, a, 0);
        dummy.scale.setScalar(m.scale);
        dummy.updateMatrix();
        instancedShards.setMatrixAt(i, dummy.matrix);
      }
      instancedShards.instanceMatrix.needsUpdate = true;

      crimsonBeamMat.uniforms.uTime.value = t;
      chromeBeamMat.uniforms.uTime.value = t * 0.8;

      if (quality === "ultra") {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      fpsAccum += dt;
      fpsFrames += 1;
      if (fpsAccum >= 0.75) {
        setStats({
          fps: Math.round(fpsFrames / fpsAccum),
          calls: renderer.info.render.calls,
        });
        fpsAccum = 0;
        fpsFrames = 0;
      }
    };

    raf = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      io.disconnect();
      ro.disconnect();

      floorGeo.dispose();
      plinthGeo.dispose();
      lensGeo.dispose();
      pillarGeo.dispose();
      coneGeo.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      crimsonBeamMat.dispose();
      chromeBeamMat.dispose();
      msu.dispose();
      envMap.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [height, quality]);

  return (
    <div className="card glow" style={{ padding: 18 }}>
      <div className="between" style={{ marginBottom: 10 }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 16, fontFamily: "var(--display)" }}>{title}</h4>
          <div className="muted" style={{ fontSize: 12 }}>
            {subtitle}
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="src" title="Live GPU render stats">
            {stats.fps} FPS · {stats.calls} calls · {INSTANCE_COUNT} instanced
          </span>
          <div className="seg">
            <button
              type="button"
              className={quality === "ultra" ? "on" : undefined}
              onClick={() => setQuality("ultra")}
            >
              Ultra PBR
            </button>
            <button
              type="button"
              className={quality === "balanced" ? "on" : undefined}
              onClick={() => setQuality("balanced")}
            >
              Fast GPU
            </button>
          </div>
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "▶ Resume" : "⏸ Pause"}
          </button>
        </div>
      </div>

      {webglError ? (
        <div className="note">{webglError}</div>
      ) : (
        <div
          ref={hostRef}
          style={{
            width: "100%",
            height,
            borderRadius: 14,
            overflow: "hidden",
            cursor: "grab",
            background: "radial-gradient(circle at 50% 35%, rgba(255,26,64,.08), rgba(5,5,7,.92) 72%)",
            border: "1px solid var(--line)",
          }}
        />
      )}

      {bars && bars.length > 0 && (
        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          {normalizedBars.slice(0, 6).map((b, i) => (
            <span key={`${b.name}-${i}`} className="src">
              {b.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
