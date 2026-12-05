import * as THREE from "three";
import { smoothstep } from "../animation/math";

/** Body proportions, shared with the face placement, FX and the native hit test. */
export const GHOST = {
  rx: 0.78,
  ry: 1.0,
  rz: 0.66,
  topY: 0.94,
  rimY: -0.84,
  poleRadius: 0.0,
} as const;

const PROFILE_POINTS: Array<[number, number]> = [
  [0.0, 0.94],
  [0.2, 0.933],
  [0.4, 0.902],
  [0.58, 0.847],
  [0.72, 0.78],
  [0.84, 0.675],
  [0.93, 0.54],
  [0.99, 0.37],
  [1.02, 0.18],
  [1.04, -0.02],
  [1.04, -0.24],
  [1.03, -0.46],
  [1.02, -0.64],
  [1.03, -0.78],
  [1.04, -0.84],
];

const SKIRT_FLARE = 0.15;

const profileCurve = new THREE.CatmullRomCurve3(
  PROFILE_POINTS.map(([r, y]) => new THREE.Vector3(r, y, 0)),
  false,
  "centripetal",
  0.5,
);

const PROFILE_LOOKUP = (() => {
  const samples: Array<{ y: number; r: number }> = [];
  const count = 240;
  for (let i = 0; i <= count; i += 1) {
    const point = profileCurve.getPoint(i / count);
    samples.push({ y: point.y, r: Math.max(0, point.x) });
  }
  return samples;
})();

function profileAt(t: number): { r: number; y: number } {
  const point = profileCurve.getPoint(Math.min(1, Math.max(0, t)));
  return { r: Math.max(0, point.x), y: point.y };
}

/** How wide the body is at a given height, used to lay facial features on it. */
export function bodyRadiusAtY(y: number): number {
  if (y >= PROFILE_LOOKUP[0].y) return PROFILE_LOOKUP[0].r;
  if (y <= PROFILE_LOOKUP[PROFILE_LOOKUP.length - 1].y) {
    return PROFILE_LOOKUP[PROFILE_LOOKUP.length - 1].r;
  }
  // The profile is monotonic in y, so a simple binary search is enough.
  let low = 0;
  let high = PROFILE_LOOKUP.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (PROFILE_LOOKUP[mid].y >= y) low = mid;
    else high = mid;
  }
  const a = PROFILE_LOOKUP[low];
  const b = PROFILE_LOOKUP[high];
  const span = a.y - b.y || 1;
  const t = (a.y - y) / span;
  return a.r + (b.r - a.r) * t;
}

/**
 * The real front surface of the body at a point. The body is a surface of
 * revolution, not a sphere, so face features are placed against this analytic
 * depth rather than guessing.
 */
export function faceSurfaceZ(x: number, y: number): number {
  const radius = bodyRadiusAtY(y) * GHOST.rx;
  const z = Math.sqrt(Math.max(0, radius * radius - x * x)) * (GHOST.rz / GHOST.rx);
  return z;
}

const EYE_Z = faceSurfaceZ(0.28, 0.18) - 0.018;
const BROW_Z = faceSurfaceZ(0.285, 0.44) + 0.03;

export const FACE = {
  eye: {
    spread: 0.28,
    y: 0.18,
    z: EYE_Z,
    radius: 0.178,
  },
  brow: {
    spread: 0.285,
    y: 0.44,
    z: BROW_Z,
    radius: 0.024,
    length: 0.17,
  },
  mouth: {
    y: -0.14,
    zClearance: 0.03,
  },
  blush: {
    spread: 0.42,
    y: -0.02,
    zClearance: 0.022,
  },
} as const;

function rimWave(angle: number, t: number): number {
  const w = smoothstep(0.76, 1, t);
  if (w <= 0) return 0;
  const primary = Math.sin(angle * 5 + 0.85);
  const secondary = Math.sin(angle * 3 - 0.35);
  return (primary * 0.058 + secondary * 0.013) * Math.pow(w, 1.35);
}

/**
 * Sculpted cloth pleats. They fade in below the face, deepen toward the hem,
 * and are slightly asymmetric so the skirt looks draped rather than ribbed.
 */
/** Local, seamless sleeve volume sculpted into the body itself. */
function sleeveShape(angle: number, y: number): { radial: number; drop: number } {
  const side = Math.pow(Math.abs(Math.cos(angle)), 6);
  const band = Math.exp(-Math.pow((y + 0.02) / 0.12, 2));
  const mask = side * band;
  return { radial: 0.0 * mask, drop: 0.0 * mask };
}

function skirtPleat(angle: number, y: number): number {
  const skirt = smoothstep(-0.16, -0.58, y);
  if (skirt <= 0.001) return 0;
  // The slow warp makes the folds meander instead of reading as a ribbed shell.
  const warp = Math.sin(angle * 2.2 + y * 1.4 + 0.4) * 0.11;
  const phase = angle * 7 + 0.35 + y * 0.95 + warp;
  const wave = Math.sin(phase);
  const ridge = Math.sign(wave) * Math.pow(Math.abs(wave), 0.9) * 0.09;
  const crease = Math.pow(Math.max(0, -wave), 2.0) * 0.035;
  const secondary = Math.sin(angle * 3 - 0.7 + y * 0.45) * 0.014;
  const fine = Math.sin(angle * 13 + 0.9 - y * 1.5) * 0.006;
  return (ridge - crease + secondary + fine) * skirt;
}

/**
 * Generates Boo's body: a chubby egg flowing into a soft, wavy skirt.
 * The open-looking skirt is closed by a gently concave underside so the mesh
 * shades cleanly from any angle.
 */
export function createGhostBodyGeometry(segments = 132, bodyRings = 92): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  positions.push(0, GHOST.topY, 0);
  uvs.push(0.5, 0);
  const poleIndex = 0;
  const rings: number[][] = [];

  for (let i = 1; i <= bodyRings; i += 1) {
    const t = i / bodyRings;
    const profile = profileAt(t);
    const ring: number[] = [];
    const flare = smoothstep(0.66, 1, t) * SKIRT_FLARE;
    for (let j = 0; j < segments; j += 1) {
      const angle = (j / segments) * Math.PI * 2;
      const wave = rimWave(angle, t);
      const sleeve = sleeveShape(angle, profile.y);
      const radiusFactor =
        profile.r +
        flare +
        sleeve.radial +
        skirtPleat(angle, profile.y) +
        Math.cos(angle * 5 + 0.85) * 0.011 * smoothstep(0.84, 1, t);
      const x = Math.cos(angle) * radiusFactor * GHOST.rx;
      const z = Math.sin(angle) * radiusFactor * GHOST.rz;
      const y = profile.y + wave - sleeve.drop;
      ring.push(positions.length / 3);
      positions.push(x, y, z);
      uvs.push(j / segments, t * 0.86);
    }
    rings.push(ring);
  }

  const rimProfile = profileAt(1);
  const rimRadiusNorm = rimProfile.r + SKIRT_FLARE;

  // A thick, solid cloth hem. The skirt wall continues down to a flat closed
  // base, so there is no thin lip and no visible hollow interior.
  const hemRows = [
    { offsetY: -0.02, radius: 1.015, fold: 1 },
    { offsetY: -0.045, radius: 1.005, fold: 0.7 },
    { offsetY: -0.06, radius: 0.975, fold: 0.35 },
    { offsetY: -0.068, radius: 0.94, fold: 0.1 },
  ];
  const undersideIndices: number[][] = [];
  for (let s = 0; s < hemRows.length; s += 1) {
    const row = hemRows[s];
    const ring: number[] = [];
    for (let j = 0; j < segments; j += 1) {
      const angle = (j / segments) * Math.PI * 2;
      const rimR =
        (rimRadiusNorm +
          Math.cos(angle * 5 + 0.85) * 0.011 +
          skirtPleat(angle, GHOST.rimY) * row.fold) *
        row.radius;
      ring.push(positions.length / 3);
      positions.push(
        Math.cos(angle) * rimR * GHOST.rx,
        GHOST.rimY + rimWave(angle, 1) + row.offsetY,
        Math.sin(angle) * rimR * GHOST.rz,
      );
      uvs.push(j / segments, 0.98);
    }
    undersideIndices.push(ring);
  }

  const centerIndex = positions.length / 3;
  positions.push(0, GHOST.rimY - 0.068, 0);
  uvs.push(0.5, 1);

  const firstRing = rings[0];
  for (let j = 0; j < segments; j += 1) {
    const next = (j + 1) % segments;
    indices.push(poleIndex, firstRing[next], firstRing[j]);
  }

  for (let i = 0; i < rings.length - 1; i += 1) {
    const upper = rings[i];
    const lower = rings[i + 1];
    for (let j = 0; j < segments; j += 1) {
      const next = (j + 1) % segments;
      indices.push(upper[j], upper[next], lower[j]);
      indices.push(upper[next], lower[next], lower[j]);
    }
  }

  const rim = rings[rings.length - 1];
  const firstUnder = undersideIndices[0];
  for (let j = 0; j < segments; j += 1) {
    const next = (j + 1) % segments;
    indices.push(rim[j], rim[next], firstUnder[j]);
    indices.push(rim[next], firstUnder[next], firstUnder[j]);
  }

  for (let i = 0; i < undersideIndices.length - 1; i += 1) {
    const upper = undersideIndices[i];
    const lower = undersideIndices[i + 1];
    for (let j = 0; j < segments; j += 1) {
      const next = (j + 1) % segments;
      indices.push(upper[j], upper[next], lower[j]);
      indices.push(upper[next], lower[next], lower[j]);
    }
  }

  const inner = undersideIndices[undersideIndices.length - 1];
  for (let j = 0; j < segments; j += 1) {
    const next = (j + 1) % segments;
    indices.push(inner[j], inner[next], centerIndex);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A softly curved face patch that hugs the front of the body. */
export function createFacePatchGeometry(
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  clearance = 0.016,
  segmentsX = 24,
  segmentsY = 16,
): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(width, height, segmentsX, segmentsY);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = centerX + position.getX(i);
    const y = centerY + position.getY(i);
    const z = faceSurfaceZ(x, y) + clearance;
    position.setXYZ(i, x, y, z);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * A rounded, tapered tube. Used for Boo's little floating arms and the tuft.
 * Capped with simple domes so every angle reads as soft jelly.
 */
export function createTaperedTube(
  points: THREE.Vector3[],
  radii: number[],
  segments = 32,
  radialSegments = 12,
  roundEnd = false,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const radiusAt = (t: number): number => {
    const scaled = t * (radii.length - 1);
    const index = Math.min(radii.length - 2, Math.floor(scaled));
    return THREE.MathUtils.lerp(radii[index], radii[index + 1], scaled - index);
  };

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const radius = radiusAt(t);
    for (let j = 0; j < radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const x = center.x + (normal.x * Math.cos(angle) + binormal.x * Math.sin(angle)) * radius;
      const y = center.y + (normal.y * Math.cos(angle) + binormal.y * Math.sin(angle)) * radius;
      const z = center.z + (normal.z * Math.cos(angle) + binormal.z * Math.sin(angle)) * radius;
      positions.push(x, y, z);
      uvs.push(j / radialSegments, t);
    }
  }

  const startCenter = curve.getPointAt(0).clone().addScaledVector(frames.tangents[0], -radiusAt(0) * 0.45);
  const startPole = positions.length / 3;
  positions.push(startCenter.x, startCenter.y, startCenter.z);
  uvs.push(0.5, 0);
  const endCenter = curve.getPointAt(1).clone().addScaledVector(frames.tangents[segments], radiusAt(1) * 0.45);
  const capRings: number[][] = [];
  if (roundEnd) {
    const capSteps = 4;
    const baseRadius = radiusAt(1);
    const endPoint = curve.getPointAt(1);
    const tangent = frames.tangents[segments];
    const normal = frames.normals[segments];
    const binormal = frames.binormals[segments];
    for (let k = 1; k <= capSteps; k += 1) {
      const theta = (k / (capSteps + 1)) * (Math.PI / 2);
      const ringRadius = baseRadius * Math.cos(theta);
      const center = endPoint.clone().addScaledVector(tangent, baseRadius * Math.sin(theta));
      const ring: number[] = [];
      for (let j = 0; j < radialSegments; j += 1) {
        const angle = (j / radialSegments) * Math.PI * 2;
        const nx = normal.x * Math.cos(angle) + binormal.x * Math.sin(angle);
        const ny = normal.y * Math.cos(angle) + binormal.y * Math.sin(angle);
        const nz = normal.z * Math.cos(angle) + binormal.z * Math.sin(angle);
        ring.push(positions.length / 3);
        positions.push(center.x + nx * ringRadius, center.y + ny * ringRadius, center.z + nz * ringRadius);
        uvs.push(j / radialSegments, 1);
      }
      capRings.push(ring);
    }
  }
  const endPole = positions.length / 3;
  const poleCenter = roundEnd
    ? curve.getPointAt(1).clone().addScaledVector(frames.tangents[segments], radiusAt(1))
    : endCenter;
  positions.push(poleCenter.x, poleCenter.y, poleCenter.z);
  uvs.push(0.5, 1);

  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const next = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = i * radialSegments + next;
      const c = (i + 1) * radialSegments + j;
      const d = (i + 1) * radialSegments + next;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  for (let j = 0; j < radialSegments; j += 1) {
    const next = (j + 1) % radialSegments;
    indices.push(startPole, next, j);
  }
  const last = segments * radialSegments;
  if (roundEnd) {
    let previous = last;
    for (const ring of capRings) {
      for (let j = 0; j < radialSegments; j += 1) {
        const next = (j + 1) % radialSegments;
        indices.push(previous + j, previous + next, ring[j]);
        indices.push(previous + next, ring[next], ring[j]);
      }
      previous = ring[0];
    }
    for (let j = 0; j < radialSegments; j += 1) {
      const next = (j + 1) % radialSegments;
      indices.push(endPole, previous + j, previous + next);
    }
  } else {
    for (let j = 0; j < radialSegments; j += 1) {
      const next = (j + 1) % radialSegments;
      indices.push(endPole, last + j, last + next);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createBrowGeometry(): THREE.BufferGeometry {
  const points = [
    new THREE.Vector3(-0.086, 0, 0),
    new THREE.Vector3(-0.042, 0.019, 0.006),
    new THREE.Vector3(0, 0.027, 0.008),
    new THREE.Vector3(0.042, 0.019, 0.006),
    new THREE.Vector3(0.086, 0, 0),
  ];
  return createTaperedTube(points, [0.011, 0.02, 0.026, 0.02, 0.011], 22, 8);
}

export function createArmGeometry(side: number): THREE.BufferGeometry {
  // Thick at the shoulder, tapering toward a rounded sleeve tip.
  const points = [
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(side * 0.06, 0.01, 0.01),
    new THREE.Vector3(side * 0.14, -0.03, 0.02),
    new THREE.Vector3(side * 0.23, -0.08, 0.03),
    new THREE.Vector3(side * 0.32, -0.13, 0.04),
  ];
  return createTaperedTube(points, [0.18, 0.19, 0.16, 0.12, 0.09], 34, 18, true);
}

export function createTuftGeometry(): THREE.BufferGeometry {
  const points = [
    new THREE.Vector3(0, 0.06, 0),
    new THREE.Vector3(0.01, 0.12, 0.005),
    new THREE.Vector3(0.055, 0.165, 0.012),
    new THREE.Vector3(0.11, 0.155, 0.02),
    new THREE.Vector3(0.145, 0.11, 0.026),
  ];
  return createTaperedTube(points, [0.055, 0.045, 0.035, 0.022, 0.008], 26, 10);
}

/** A puffy 3D heart, used for Boo's eyes and floating love. */
export function createHeartGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.55);
  shape.bezierCurveTo(-0.7, -0.1, -0.58, 0.52, -0.18, 0.52);
  shape.bezierCurveTo(-0.03, 0.52, 0, 0.36, 0, 0.3);
  shape.bezierCurveTo(0, 0.36, 0.03, 0.52, 0.18, 0.52);
  shape.bezierCurveTo(0.58, 0.52, 0.7, -0.1, 0, -0.55);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.05,
    curveSegments: 32,
  });
  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}

/** A little five-pointed star for Boo's dizzy spell. */
export function createStarGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const spikes = 5;
  const outer = 0.5;
  const inner = 0.21;
  for (let i = 0; i < spikes * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.03,
    curveSegments: 8,
  });
  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}

/** A hypnotic spiral that Boo can wear over its eyes. */
export function createSpiralGeometry(): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  const turns = 2.15;
  const steps = 72;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = t * Math.PI * 2 * turns;
    const radius = 0.012 + t * 0.095;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
  }
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
  const geometry = new THREE.TubeGeometry(curve, 100, 0.0085, 6, false);
  geometry.computeVertexNormals();
  return geometry;
}
