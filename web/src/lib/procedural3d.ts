import * as THREE from "three";

export type MsuVariant = "obsidian" | "chrome" | "crimson";

export interface MsuMaterialSet {
  obsidian: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  crimson: THREE.MeshPhysicalMaterial;
  floor: THREE.MeshStandardMaterial;
  textures: THREE.DataTexture[];
  dispose: () => void;
}

/**
 * Ensures UV1/UV2 attributes exist so Three.js `aoMap` reads cleanly alongside `roughnessMap`/`metalnessMap`.
 */
function ensureAoUv(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geometry.getAttribute("uv");
  if (uv && !geometry.getAttribute("uv1")) {
    geometry.setAttribute("uv1", uv.clone());
  }
  return geometry;
}

/**
 * Procedural octagonal beveled architectural plinth built via Shape + ExtrudeGeometry.
 */
export function createBeveledPlinthGeometry(
  radius = 2.15,
  height = 0.24,
  sides = 8
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / sides;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 1,
  });

  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return ensureAoUv(geo);
}

/**
 * Procedural chamfered rectangular bar column anchored at y = 0 so `scale.y` grows cleanly upward.
 */
export function createDataPillarGeometry(width = 0.34, depth = 0.34): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const ch = Math.min(width, depth) * 0.16;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + ch, -hd);
  shape.lineTo(hw - ch, -hd);
  shape.lineTo(hw, -hd + ch);
  shape.lineTo(hw, hd - ch);
  shape.lineTo(hw - ch, hd);
  shape.lineTo(-hw + ch, hd);
  shape.lineTo(-hw, hd - ch);
  shape.lineTo(-hw, -hd + ch);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 3,
  });

  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const minY = geo.boundingBox.min.y;
    const h = Math.max(geo.boundingBox.max.y - minY, 0.001);
    geo.translate(0, -minY, 0);
    geo.scale(1, 1 / h, 1);
  }
  geo.computeVertexNormals();
  return ensureAoUv(geo);
}

/**
 * Procedural precision CNC-stepped lens bezel built via LatheGeometry.
 */
export function createPrecisionLensRingGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(1.42, 0.0),
    new THREE.Vector2(1.66, 0.0),
    new THREE.Vector2(1.72, 0.045),
    new THREE.Vector2(1.72, 0.12),
    new THREE.Vector2(1.64, 0.16),
    new THREE.Vector2(1.50, 0.16),
    new THREE.Vector2(1.46, 0.11),
    new THREE.Vector2(1.46, 0.04),
    new THREE.Vector2(1.42, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.computeVertexNormals();
  return ensureAoUv(geo);
}

/**
 * Deterministic hash for procedural MSU surface micro-grain synthesis.
 */
function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates an MSU (Metallic / Smoothness-Roughness / Uniformity-AO) packed RGB DataTexture.
 * - R: Uniformity & micro ambient occlusion (`aoMap`)
 * - G: Micro-brushed roughness (`roughnessMap`)
 * - B: Calibrated metallic response (`metalnessMap`)
 */
export function createMsuTexture(size = 128, variant: MsuVariant = "chrome"): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const seed = variant === "obsidian" ? 11 : variant === "chrome" ? 29 : 53;

  for (let y = 0; y < size; y++) {
    const brushBand = Math.sin((y / size) * Math.PI * 36) * 0.5 + 0.5;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const grain = hash2d(x, y, seed);
      const streak = hash2d(Math.floor(x / 4), y, seed + 7);

      let uniformity: number;
      let roughness: number;
      let metallic: number;

      if (variant === "obsidian") {
        uniformity = 0.86 + grain * 0.12;
        roughness = 0.34 + grain * 0.12 + brushBand * 0.04;
        metallic = 0.16 + streak * 0.08;
      } else if (variant === "chrome") {
        uniformity = 0.9 + grain * 0.09;
        roughness = 0.14 + streak * 0.11 + brushBand * 0.05;
        metallic = 0.92 + grain * 0.07;
      } else {
        uniformity = 0.88 + grain * 0.11;
        roughness = 0.2 + streak * 0.1 + brushBand * 0.05;
        metallic = 0.78 + grain * 0.14;
      }

      data[idx] = Math.round(THREE.MathUtils.clamp(uniformity, 0, 1) * 255);
      data[idx + 1] = Math.round(THREE.MathUtils.clamp(roughness, 0, 1) * 255);
      data[idx + 2] = Math.round(THREE.MathUtils.clamp(metallic, 0, 1) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a studio PMREM environment texture from procedural light panels (zero external HDR network fetches).
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#050507");

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const topSoftboxMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#f2f4f7").multiplyScalar(3.2) });
  const topPanel = new THREE.Mesh(panelGeo, topSoftboxMat);
  topPanel.position.set(0, 6, 0);
  topPanel.rotation.x = Math.PI / 2;
  topPanel.scale.set(10, 6, 1);
  envScene.add(topPanel);

  const sideSilverMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#c9cdd3").multiplyScalar(2.2) });
  const leftPanel = new THREE.Mesh(panelGeo, sideSilverMat);
  leftPanel.position.set(-6.5, 2.2, 2);
  leftPanel.lookAt(0, 1, 0);
  leftPanel.scale.set(5, 4, 1);
  envScene.add(leftPanel);

  const crimsonRimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff1a40").multiplyScalar(4.2) });
  const rightPanel = new THREE.Mesh(panelGeo, crimsonRimMat);
  rightPanel.position.set(6.5, 2.0, -2.5);
  rightPanel.lookAt(0, 1, 0);
  rightPanel.scale.set(5.5, 3.2, 1);
  envScene.add(rightPanel);

  const rt = pmrem.fromScene(envScene, 0.035);
  panelGeo.dispose();
  topSoftboxMat.dispose();
  sideSilverMat.dispose();
  crimsonRimMat.dispose();
  pmrem.dispose();

  return rt.texture;
}

/**
 * Creates calibrated PBR + MSU physical materials in the Obsidian / Chrome / Laser palette.
 */
export function createMsuMaterialSet(envMap: THREE.Texture): MsuMaterialSet {
  const texObsidian = createMsuTexture(128, "obsidian");
  const texChrome = createMsuTexture(128, "chrome");
  const texCrimson = createMsuTexture(128, "crimson");

  const obsidian = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#15151c"),
    metalness: 0.28,
    roughness: 0.58,
    metalnessMap: texObsidian,
    roughnessMap: texObsidian,
    aoMap: texObsidian,
    aoMapIntensity: 0.75,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    ior: 1.52,
    envMap,
    envMapIntensity: 1.35,
  });

  const chrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#c9cdd3"),
    metalness: 0.94,
    roughness: 0.42,
    metalnessMap: texChrome,
    roughnessMap: texChrome,
    aoMap: texChrome,
    aoMapIntensity: 0.6,
    clearcoat: 0.4,
    clearcoatRoughness: 0.12,
    ior: 1.65,
    reflectivity: 0.95,
    envMap,
    envMapIntensity: 1.55,
  });

  const crimson = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#ff1a40"),
    emissive: new THREE.Color("#a10020"),
    emissiveIntensity: 0.35,
    metalness: 0.8,
    roughness: 0.44,
    metalnessMap: texCrimson,
    roughnessMap: texCrimson,
    aoMap: texCrimson,
    aoMapIntensity: 0.65,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    ior: 1.58,
    envMap,
    envMapIntensity: 1.45,
  });

  const floor = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#0c0c11"),
    metalness: 0.35,
    roughness: 0.62,
    roughnessMap: texObsidian,
    aoMap: texObsidian,
    aoMapIntensity: 0.8,
    envMap,
    envMapIntensity: 0.9,
  });

  const textures = [texObsidian, texChrome, texCrimson];
  return {
    obsidian,
    chrome,
    crimson,
    floor,
    textures,
    dispose: () => {
      obsidian.dispose();
      chrome.dispose();
      crimson.dispose();
      floor.dispose();
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Custom GLSL Volumetric Light Shaft shader with Fresnel edge falloff and vertical beam attenuation.
 */
export function createVolumetricBeamMaterial(colorHex: string, opacity = 0.22): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalView), viewDir)), 1.75);
        float verticalFade = smoothstep(0.0, 0.28, vUv.y) * pow(1.0 - vUv.y, 1.35);
        float shimmer = 0.85 + 0.15 * sin(vUv.y * 12.0 - uTime * 1.4 + vUv.x * 6.2831);
        float alpha = edge * verticalFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.6));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Custom post-processing Color Grading shader pass (Obsidian/Chrome/Laser split-tone, contrast, vignette).
 */
export const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.05 },
    uVignette: { value: 0.34 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // S-curve contrast around perceptual midpoint
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // Controlled saturation boost
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Subtle Obsidian shadow coolness & Laser highlight warmth
      vec3 shadowTint = vec3(0.95, 0.96, 1.0);
      vec3 highlightTint = vec3(1.03, 0.98, 0.99);
      col *= mix(shadowTint, highlightTint, smoothstep(0.15, 0.85, luma));

      // Gentle vignette keeping edges clean Obsidian
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette;
      col *= clamp(vig, 0.55, 1.0);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};
