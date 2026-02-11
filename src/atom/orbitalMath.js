import * as THREE from 'three'

// Convert a raw axis into a stable orthonormal basis for orbital math.
export const buildAxisBasis = (axis) => {
  // Normalize the axis so that scaling is consistent.
  const axisVector = new THREE.Vector3(axis[0], axis[1], axis[2]).normalize()

  // Choose a helper vector that is not parallel to the axis.
  const helper =
    Math.abs(axisVector.y) > 0.9
      ? new THREE.Vector3(1, 0, 0)
      : new THREE.Vector3(0, 1, 0)

  // Build perpendicular axes that define the orbital plane.
  const u = new THREE.Vector3().crossVectors(axisVector, helper).normalize()
  const v = new THREE.Vector3().crossVectors(axisVector, u).normalize()

  // Return the orthonormal basis vectors.
  return { axis: axisVector, u, v }
}

// Compute an electron position for s-orbitals using spherical motion.
export const getSOrbitalPosition = ({ radius, speed, phase, time }) => {
  // Compute a base angle that keeps the motion smooth and continuous.
  const baseAngle = time * speed + phase

  // Compute a secondary angle to keep the path inside the cloud.
  const wobbleAngle = Math.sin(baseAngle * 0.6) * 0.6 + Math.PI / 2

  // Convert spherical coordinates to Cartesian space.
  const x = radius * Math.sin(wobbleAngle) * Math.cos(baseAngle)
  const y = radius * Math.cos(wobbleAngle)
  const z = radius * Math.sin(wobbleAngle) * Math.sin(baseAngle)

  // Return the computed vector.
  return new THREE.Vector3(x, y, z)
}

// Compute an electron position for p-orbitals using a lemniscate-like path.
export const getPOrbitalPosition = ({
  radius,
  speed,
  phase,
  basis,
  time,
}) => {
  // Compute a base phase for the orbital path.
  const baseAngle = time * speed + phase

  // Compute a figure-eight path along the axis.
  const axisOffset = Math.cos(baseAngle) * radius
  const sideOffset = Math.sin(baseAngle) * radius * 0.55

  // Combine basis vectors to generate the final position.
  const position = new THREE.Vector3()
    .addScaledVector(basis.axis, axisOffset)
    .addScaledVector(basis.u, sideOffset)

  // Return the computed vector.
  return position
}
