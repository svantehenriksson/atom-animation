import * as THREE from 'three'

// Manage a short line trail behind each electron.
export class ElectronTrail {
  // Initialize geometry, material, and storage for trail points.
  constructor(color, maxAgeSeconds) {
    // Store configuration for future updates.
    this.maxAgeSeconds = maxAgeSeconds
    this.points = []
    this.sampleRate = 60
    this.maxPoints = Math.max(2, Math.ceil(maxAgeSeconds * this.sampleRate))

    // Create a geometry that will hold the trail positions.
    this.geometry = new THREE.BufferGeometry()
    this.positionAttribute = new THREE.BufferAttribute(
      new Float32Array(this.maxPoints * 3),
      3
    )
    this.geometry.setAttribute('position', this.positionAttribute)

    // Create a translucent line material to visualize the trail.
    this.material = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.5,
    })

    // Create the line object that can be added to the scene.
    this.line = new THREE.Line(this.geometry, this.material)
  }

  // Append a new point and update the geometry buffer.
  addPoint(position, timeSeconds) {
    // Push a cloned point to avoid mutating external vectors.
    this.points.push({ position: position.clone(), time: timeSeconds })

    // Trim the oldest points to keep the trail short.
    while (
      this.points.length > this.maxPoints ||
      (this.points.length > 0 &&
        timeSeconds - this.points[0].time > this.maxAgeSeconds)
    ) {
      this.points.shift()
    }

    // Write the trail positions into the buffer.
    this.points.forEach((pointData, index) => {
      const offset = index * 3
      this.positionAttribute.array[offset] = pointData.position.x
      this.positionAttribute.array[offset + 1] = pointData.position.y
      this.positionAttribute.array[offset + 2] = pointData.position.z
    })

    // Pad the remaining buffer with the last point to avoid artifacts.
    for (let i = this.points.length; i < this.maxPoints; i += 1) {
      const offset = i * 3
      const lastPoint = this.points[this.points.length - 1]
      const fallbackPoint = lastPoint ? lastPoint.position : position
      this.positionAttribute.array[offset] = fallbackPoint.x
      this.positionAttribute.array[offset + 1] = fallbackPoint.y
      this.positionAttribute.array[offset + 2] = fallbackPoint.z
    }

    // Mark the buffer as needing a GPU update.
    this.positionAttribute.needsUpdate = true
  }

  // Remove GPU resources when the trail is destroyed.
  dispose() {
    // Dispose of geometry and material resources.
    this.geometry.dispose()
    this.material.dispose()
  }
}
