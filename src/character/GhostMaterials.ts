import * as THREE from "three";

export interface BodyUniforms {
  uTime: { value: number };
  uWobble: { value: number };
  uClothSway: { value: THREE.Vector2 };
  uClothLift: { value: number };
}

export interface BodyMaterialBundle {
  material: THREE.MeshPhysicalMaterial;
  uniforms: BodyUniforms;
}

/**
 * Boo is made of matte cloth. The body stays opaque, with a restrained fabric
 * sheen at grazing angles and no clearcoat, iridescence or emissive glow.
 */
export function createBodyMaterial(): BodyMaterialBundle {
  const uniforms: BodyUniforms = {
    uTime: { value: 0 },
    uWobble: { value: 0.004 },
    uClothSway: { value: new THREE.Vector2() },
    uClothLift: { value: 0 },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#faf8f2"),
    roughness: 0.94,
    metalness: 0,
    clearcoat: 0,
    sheen: 0.22,
    sheenColor: new THREE.Color("#ffffff"),
    sheenRoughness: 0.94,
    specularIntensity: 0.12,
    specularColor: new THREE.Color("#ffffff"),
    iridescence: 0,
    emissive: new THREE.Color("#000000"),
    emissiveIntensity: 0,
    transparent: false,
    opacity: 1,
    envMapIntensity: 0.28,
    side: THREE.FrontSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWobble = uniforms.uWobble;
    shader.uniforms.uClothSway = uniforms.uClothSway;
    shader.uniforms.uClothLift = uniforms.uClothLift;

    shader.vertexShader =
      "uniform float uTime;\nuniform float uWobble;\nuniform vec2 uClothSway;\nuniform float uClothLift;\nvarying float vBooFold;\n" +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float booAngle = atan(transformed.z, transformed.x);
      float booSkirt = 1.0 - smoothstep(-0.9, -0.15, transformed.y);
      transformed.y += sin(booAngle * 5.0 + uTime * 0.9) * 0.006 * booSkirt;
      transformed.x += sin(transformed.y * 3.1 + uTime * 1.2) * uWobble;
      transformed.z += cos(transformed.y * 2.6 - uTime * 1.0) * uWobble * 0.8;
      transformed.x += sin(transformed.y * 1.7 + uTime * 0.7) * uWobble * 0.35;
      float booHem = smoothstep(-0.18, -0.84, transformed.y);
      float booClothRipple = sin(booAngle * 6.0 + uTime * 2.4 + transformed.y * 2.2) * 0.010
        + sin(booAngle * 3.0 - uTime * 1.8 + transformed.y * 1.4) * 0.005;
      transformed.x += uClothSway.x * booHem;
      transformed.z += uClothSway.y * booHem;
      transformed.y += (uClothLift + booClothRipple) * booHem;
      float booCloth = smoothstep(-0.22, -0.62, transformed.y);
      float booWarp = sin(booAngle * 2.2 + transformed.y * 1.4 + 0.4) * 0.11;
      float booPhase = sin(booAngle * 7.0 + 0.35 + transformed.y * 0.95 + booWarp);
      vBooFold = booCloth * pow(max(0.0, -booPhase), 2.0);`,
    );

    shader.fragmentShader =
      "varying float vBooFold;\n" + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `#include <dithering_fragment>
      gl_FragColor.rgb *= 1.0 - vBooFold * 0.28;`,
    );
  };
  material.customProgramCacheKey = () => "boo-cloth-v2";

  return { material, uniforms };
}

export function createLimbMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#faf8f2"),
    roughness: 0.95,
    metalness: 0,
    clearcoat: 0,
    sheen: 0.2,
    sheenColor: new THREE.Color("#ffffff"),
    sheenRoughness: 0.95,
    specularIntensity: 0.1,
    specularColor: new THREE.Color("#ffffff"),
    emissive: new THREE.Color("#000000"),
    emissiveIntensity: 0,
    envMapIntensity: 0.25,
  });
}

export function createHeartEyeMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#ff6f97"),
    roughness: 0.16,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    sheen: 0.6,
    sheenColor: new THREE.Color("#ffd0e2"),
    emissive: new THREE.Color("#ff2f6d"),
    emissiveIntensity: 0.12,
    envMapIntensity: 1.2,
  });
}

export function createSpiralMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color("#efe8ff"),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export function createEyeMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#090810"),
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.035,
    reflectivity: 1,
    envMapIntensity: 1.55,
    emissive: new THREE.Color("#1a1030"),
    emissiveIntensity: 0.12,
  });
}

export function createHighlightMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffffff"),
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
  });
}

export function createBrowMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color("#3b314d"),
    roughness: 0.68,
    metalness: 0,
    emissive: new THREE.Color("#241a36"),
    emissiveIntensity: 0.2,
  });
}

export function createBlushMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.25 },
      uColor: { value: new THREE.Color("#ff8fae") },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        p.x *= 0.88;
        float d = length(p) / 0.5;
        float alpha = 1.0 - smoothstep(0.15, 1.0, d);
        alpha *= 1.0 - smoothstep(0.75, 1.0, d);
        alpha *= uOpacity;
        gl_FragColor = vec4(uColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** A parametric cartoon mouth drawn entirely in a fragment shader. */
export function createMouthMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    uniforms: {
      uSmile: { value: 0.2 },
      uOpen: { value: 0.04 },
      uWidth: { value: 0.9 },
      uTilt: { value: 0 },
      uRound: { value: 0.12 },
      uOffsetY: { value: 0 },
      uInk: { value: new THREE.Color("#37223f") },
      uInkLight: { value: new THREE.Color("#6d4265") },
      uTongue: { value: new THREE.Color("#ff9bbb") },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSmile;
      uniform float uOpen;
      uniform float uWidth;
      uniform float uTilt;
      uniform float uRound;
      uniform float uOffsetY;
      uniform vec3 uInk;
      uniform vec3 uInkLight;
      uniform vec3 uTongue;
      varying vec2 vUv;

      float sdEllipse(vec2 p, vec2 ab) {
        return (length(p / ab) - 1.0) * min(ab.x, ab.y);
      }

      void main() {
        vec2 p = vUv - 0.5;
        float worldX = p.x * 0.94;
        float worldY = p.y * 0.56 + uOffsetY;

        float halfWidth = 0.175 * uWidth;
        float xn = halfWidth > 0.0001 ? worldX / halfWidth : 2.0;

        // The centerline of the mouth rises at the corners for a smile.
        float center = uSmile * 0.058 * (xn * xn - 0.35) + uTilt * 0.045 * xn;

        // A soft, tapered line that opens into a grin.
        float taper = sqrt(max(0.0, 1.0 - xn * xn));
        float bandHalf = (0.013 + uOpen * 0.085) * taper;
        float yLocal = worldY - center;
        float aa = max(0.0025, fwidth(worldY) * 0.9);

        float band = 1.0 - smoothstep(bandHalf - aa, bandHalf + aa, abs(yLocal));
        band *= 1.0 - smoothstep(0.85, 1.04, abs(xn));

        // A round "O" for surprise and dizzy.
        float ovalHalfX = 0.075 * uWidth;
        float ovalHalfY = 0.016 + uOpen * 0.1;
        vec2 ovalP = vec2(worldX, yLocal);
        float ovalD = sdEllipse(ovalP, vec2(ovalHalfX, max(0.018, ovalHalfY)));
        float oval = 1.0 - smoothstep(-aa, aa, ovalD);

        float mask = mix(band, oval, clamp(uRound, 0.0, 1.0));
        if (mask < 0.01) discard;

        // A little tongue when the mouth is properly open.
        float tongueMask = 0.0;
        if (uOpen > 0.2) {
          vec2 tongueCenter = vec2(worldX, yLocal + ovalHalfY * 0.42);
          float tongue = 1.0 - smoothstep(0.0, 0.045, length(vec2(tongueCenter.x * 1.2, tongueCenter.y)));
          tongueMask = clamp(tongue * smoothstep(0.2, 0.55, uOpen), 0.0, 1.0);
        }

        vec3 mouthColor = mix(uInk, uInkLight, smoothstep(-0.06, 0.06, yLocal + 0.03));
        mouthColor = mix(mouthColor, uTongue, tongueMask * 0.72);

        float alpha = mask;
        gl_FragColor = vec4(mouthColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Sparkles: one draw call, all in a tiny custom shader. */
export function createSparkleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color("#d9c8ff") },
    },
    vertexShader: `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vec3 pos = position;
        float speed = 0.06 + aSeed * 0.08;
        pos.y = mod(pos.y + uTime * speed, 2.3) - 0.85;
        pos.x += sin(uTime * 0.7 + aSeed * 9.0) * 0.05;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = aSize * (6.0 / -mv.z) * (0.7 + 0.5 * aSeed);
        vTwinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.6 + aSeed * 2.2) + aSeed * 12.0), 2.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vTwinkle;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float glow = 1.0 - smoothstep(0.0, 0.5, d);
        float cross = max(0.0, 1.0 - abs(p.x) * 10.0) * max(0.0, 1.0 - abs(p.y) * 2.2)
                    + max(0.0, 1.0 - abs(p.y) * 10.0) * max(0.0, 1.0 - abs(p.x) * 2.2);
        float shape = glow * 0.55 + cross * 0.75;
        float alpha = shape * vTwinkle * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(uColor * (0.8 + vTwinkle * 0.4), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
