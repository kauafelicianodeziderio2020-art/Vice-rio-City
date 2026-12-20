export interface LocalImpact {
  x: number;
  y: number;
  z: number;
  normalX: number;
  normalY: number;
  normalZ: number;
}

/**
 * Converts a world-space crash contact position & outward collision normal into the
 * vehicle's local chassis coordinates (local +Z = front, local +X = right, +Y = up).
 */
export function computeLocalImpact(
  vehicleX: number,
  vehicleZ: number,
  vehicleYaw: number,
  hitX: number,
  hitZ: number,
  halfWidth: number,
  halfLength: number,
  impactHeight = 0.72,
): LocalImpact {
  const dx = hitX - vehicleX;
  const dz = hitZ - vehicleZ;
  const sinY = Math.sin(vehicleYaw);
  const cosY = Math.cos(vehicleYaw);

  // Project onto vehicle local right (+X) and forward (+Z)
  const rawLX = dx * cosY - dz * sinY;
  const rawLZ = dx * sinY + dz * cosY;

  const lx = Math.max(-halfWidth, Math.min(halfWidth, rawLX));
  const lz = Math.max(-halfLength, Math.min(halfLength, rawLZ));

  // Inward crush normal points from contact point back toward the chassis core
  const nx = -lx / Math.max(0.25, halfWidth);
  const nz = -lz / Math.max(0.25, halfLength);
  const len = Math.hypot(nx, nz);

  return {
    x: lx,
    y: impactHeight,
    z: lz,
    normalX: len > 1e-4 ? nx / len : 0,
    normalY: -0.08,
    normalZ: len > 1e-4 ? nz / len : -1,
  };
}

/**
 * Permanently crushes/dents chassis vertices near `impact` inside a mesh's local space.
 * Respects `restPositions` so repeated crashes accumulate realistically up to `maxDepth`
 * without ever inverting the body inside out.
 *
 * Returns the number of vertices actually deformed.
 */
export function deformPositionsInPlace(
  restPositions: Float32Array,
  currentPositions: Float32Array,
  impact: LocalImpact,
  meshOffsetX: number,
  meshOffsetY: number,
  meshOffsetZ: number,
  impactRadius: number,
  maxDepth: number,
  strength: number,
  seed = 1,
): number {
  const rSq = impactRadius * impactRadius;
  const clampedStrength = Math.max(0, Math.min(1, strength));
  if (clampedStrength <= 0.001 || impactRadius <= 0.01) return 0;

  let touched = 0;
  for (let i = 0; i < currentPositions.length; i += 3) {
    const rx = restPositions[i] + meshOffsetX;
    const ry = restPositions[i + 1] + meshOffsetY;
    const rz = restPositions[i + 2] + meshOffsetZ;

    // Leave wheel wells & lower floorpan mostly intact so tires never clip through flattened sills
    if (ry < 0.24) continue;

    const ddx = rx - impact.x;
    const ddy = (ry - impact.y) * 1.15;
    const ddz = rz - impact.z;
    const distSq = ddx * ddx + ddy * ddy + ddz * ddz;
    if (distSq >= rSq) continue;

    const dist = Math.sqrt(distSq);
    const t = 1 - dist / impactRadius;
    const falloff = t * t;

    // Subtle metallic sheet-metal crease ripple so dents read like crumpled steel, not smooth blobs
    const crease = 0.78 + 0.34 * Math.sin(rx * 11.3 + rz * 9.7 + ry * 7.1 + seed * 3.17);
    const delta = falloff * clampedStrength * maxDepth * crease;

    let cx = currentPositions[i] + impact.normalX * delta;
    let cy = currentPositions[i + 1] + impact.normalY * delta * 0.6;
    let cz = currentPositions[i + 2] + impact.normalZ * delta;

    // Small upward buckle on high-energy frontal/rear hood creases
    if (Math.abs(impact.normalZ) > 0.55 && ry > 0.52 && ry < 1.15) {
      cy += falloff * clampedStrength * maxDepth * 0.26 * (0.5 + 0.5 * Math.cos(rx * 8.4 + seed));
    }

    // Clamp total displacement from rest position so no vertex ever flips past maxDepth
    const ox = cx - restPositions[i];
    const oy = cy - restPositions[i + 1];
    const oz = cz - restPositions[i + 2];
    const totalDisp = Math.hypot(ox, oy, oz);
    if (totalDisp > maxDepth) {
      const k = maxDepth / totalDisp;
      cx = restPositions[i] + ox * k;
      cy = restPositions[i + 1] + oy * k;
      cz = restPositions[i + 2] + oz * k;
    }

    currentPositions[i] = cx;
    currentPositions[i + 1] = cy;
    currentPositions[i + 2] = cz;
    touched++;
  }
  return touched;
}

export function restorePositionsInPlace(restPositions: Float32Array, currentPositions: Float32Array): void {
  currentPositions.set(restPositions);
}
