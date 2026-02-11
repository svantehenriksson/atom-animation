import * as THREE from 'three'
import { getElementByKey } from './elements'
import { buildAxisBasis, getPOrbitalPosition, getSOrbitalPosition } from './orbitalMath'
import { ElectronTrail } from './trail'

// Store per-shell radii so orbitals are derived from quantum number n.
const SHELL_RADII = {
  1: 3.1,
  2: 5.6,
}

// Store color palettes for different orbital types.
const ORBITAL_COLORS = {
  s: [0x8fd3ff, 0x9bffbf],
  p: [0xff9ed0, 0xffc07a, 0xb8a8ff],
}

// Store axis definitions for p orbitals.
const P_AXES = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]

// Store visual tuning constants for the atom layout.
const ATOM_Y_OFFSET = 4.5

// Store styling constants for electrons and nucleons.
const ELECTRON_COLOR = 0x4aa3ff
const PROTON_COLOR = 0xff4d4d
const NEUTRON_COLOR = 0xf2f2f2

// Store sizing constants for nucleus clustering.
const NUCLEON_RADIUS = 0.26
const NUCLEUS_CLUSTER_RADIUS = 0.95

// Store sizing constants for electron visuals.
const ELECTRON_RADIUS = 0.12

// Store trail and wobble constants for electrons.
const ELECTRON_TRAIL_SECONDS = 3.2
const ELECTRON_WAVELENGTH_RATIO = 0.3

// Store motion constants for nucleus rotation.
const NUCLEUS_ROTATION_SPEED = 0.002

// Convert a shell quantum number into a visual radius.
const getShellRadius = (n) => SHELL_RADII[n] || 6.8 + (n - 2) * 1.6

// Distribute p-electrons across axes using Hund's rule.
const distributePElectrons = (electronCount) => {
  // Initialize the occupancy for px, py, pz.
  const counts = [0, 0, 0]

  // Fill each orbital with one electron before pairing.
  for (let i = 0; i < Math.min(3, electronCount); i += 1) {
    counts[i] += 1
  }

  // Add the remaining electrons as pairs in order.
  let remaining = electronCount - Math.min(3, electronCount)
  let index = 0
  while (remaining > 0) {
    // Fill orbitals up to two electrons each.
    if (counts[index] < 2) {
      counts[index] += 1
      remaining -= 1
    } else {
      index += 1
    }
  }

  // Return the orbital occupancy counts.
  return counts
}

// Build a flattened list of orbital definitions from a shell configuration.
const buildOrbitals = (element) => {
  // Prepare the output list of orbitals.
  const orbitals = []

  // Walk each configured shell in the element definition.
  element.shells.forEach((shell) => {
    // Compute a base radius so each shell is sized consistently.
    const radius = getShellRadius(shell.n)

    // Handle s-orbitals as spherical clouds.
    if (shell.type === 's') {
      orbitals.push({
        type: 's',
        n: shell.n,
        radius,
        electrons: shell.electrons,
      })
    }

    // Handle p-orbitals by distributing electrons across axes.
    if (shell.type === 'p') {
      const occupancy = distributePElectrons(shell.electrons)
      occupancy.forEach((count, axisIndex) => {
        // Only create orbitals that contain electrons.
        if (count > 0) {
          orbitals.push({
            type: 'p',
            n: shell.n,
            radius: radius * 1.1,
            electrons: count,
            axis: P_AXES[axisIndex],
          })
        }
      })
    }
  })

  // Return the final list of orbitals.
  return orbitals
}

// Create a three.js scene that renders atom orbitals and electron trails.
export class AtomScene {
  // Initialize the scene with a container element.
  constructor(container, initialElementKey) {
    // Store the DOM container for sizing and cleanup.
    this.container = container

    // Create and configure the main scene.
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x05070d)

    // Create the camera with a balanced field of view.
    this.camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      200
    )
    this.camera.position.set(0, 8, 24)

    // Create the renderer and attach it to the DOM.
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    container.appendChild(this.renderer.domElement)

    // Add ambient and key lights to define the scene mood.
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.35)
    this.keyLight = new THREE.PointLight(0x6fd4ff, 2.2, 200)
    this.keyLight.position.set(10, 12, 14)
    this.scene.add(this.ambientLight, this.keyLight)

    // Create container groups for the atom visuals.
    this.atomGroup = new THREE.Group()
    this.atomGroup.position.y = ATOM_Y_OFFSET
    this.nucleusGroup = new THREE.Group()
    this.orbitalGroup = new THREE.Group()
    this.electronGroup = new THREE.Group()
    this.trailGroup = new THREE.Group()
    this.atomGroup.add(
      this.nucleusGroup,
      this.orbitalGroup,
      this.electronGroup,
      this.trailGroup
    )
    this.scene.add(this.atomGroup)

    // Create shared materials for electrons and nucleons.
    this.electronMaterial = new THREE.MeshStandardMaterial({
      color: ELECTRON_COLOR,
      emissive: ELECTRON_COLOR,
      emissiveIntensity: 0.9,
    })
    this.protonMaterial = new THREE.MeshStandardMaterial({
      color: PROTON_COLOR,
      roughness: 0.3,
      metalness: 0.0,
    })
    this.neutronMaterial = new THREE.MeshStandardMaterial({
      color: NEUTRON_COLOR,
      roughness: 0.4,
      metalness: 0.0,
    })
    this.nucleonGeometry = new THREE.SphereGeometry(NUCLEON_RADIUS, 16, 16)

    // Create a subtle starfield for depth.
    this.starField = this.createStarField()
    this.scene.add(this.starField)

    // Initialize time tracking for animation updates.
    this.clock = new THREE.Clock()

    // Store the active electron objects for updates.
    this.electrons = []

    // Store nucleon meshes for cleanup.
    this.nucleons = []

    // Build the initial element visualization.
    this.setElement(initialElementKey)
  }

  // Create a background starfield as a point cloud.
  createStarField() {
    // Define a buffer geometry for star positions and colors.
    const geometry = new THREE.BufferGeometry()
    const starCount = 700
    const positions = new Float32Array(starCount * 3)
    const colors = new Float32Array(starCount * 3)

    // Define the palette for background particles.
    const palette = [
      new THREE.Color(0x78baff),
      new THREE.Color(0xff6b6b),
      new THREE.Color(0xffffff),
    ]

    // Populate positions within a sphere around the atom.
    for (let i = 0; i < starCount; i += 1) {
      const radius = 80 * Math.cbrt(Math.random())
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const x = radius * Math.sin(phi) * Math.cos(theta)
      const y = radius * Math.sin(phi) * Math.sin(theta)
      const z = radius * Math.cos(phi)
      positions.set([x, y, z], i * 3)

      // Pick a color for each particle from the palette.
      const color = palette[Math.floor(Math.random() * palette.length)]
      colors.set([color.r, color.g, color.b], i * 3)
    }

    // Assign positions and per-vertex colors.
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    // Create a circular sprite texture for round particles.
    const texture = this.createCircleTexture()

    // Create the points material with the circular sprite.
    const material = new THREE.PointsMaterial({
      size: 0.25,
      map: texture,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      vertexColors: true,
      alphaTest: 0.2,
    })

    // Return the assembled starfield points.
    return new THREE.Points(geometry, material)
  }

  // Create a small circular texture for particle sprites.
  createCircleTexture() {
    // Create a tiny canvas for the sprite.
    const size = 32
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')

    // Draw a soft circular gradient.
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2
    )
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.6, 'rgba(255,255,255,0.6)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.beginPath()
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
    context.fill()

    // Create a three.js texture from the canvas.
    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }

  // Remove existing orbital meshes and electron trails.
  clearOrbitals() {
    // Dispose of all orbital meshes and their materials.
    this.orbitalGroup.traverse((child) => {
      // Dispose only mesh children to avoid errors.
      if (child.isMesh) {
        child.geometry.dispose()
        child.material.dispose()
      }
    })

    // Dispose of electron meshes.
    this.electronGroup.traverse((child) => {
      // Dispose only mesh children to avoid errors.
      if (child.isMesh) {
        child.geometry.dispose()
      }
    })

    // Dispose of trail resources.
    this.electrons.forEach((electron) => {
      electron.trail.dispose()
    })

    // Remove all children from the groups.
    this.orbitalGroup.clear()
    this.electronGroup.clear()
    this.trailGroup.clear()

    // Reset the electron list for the new element.
    this.electrons = []
  }

  // Remove existing nucleus meshes and dispose resources.
  clearNucleus() {
    // Remove all children from the nucleus group.
    this.nucleusGroup.clear()

    // Reset the nucleon list for the new element.
    this.nucleons = []
  }

  // Build a clustered nucleus based on proton/neutron counts.
  buildNucleus(element) {
    // Read the proton and neutron totals from the element data.
    const protonCount = element.atomicNumber
    const neutronCount =
      typeof element.neutrons === 'number' ? element.neutrons : element.atomicNumber

    // Build a shuffled list of nucleon types for placement.
    const nucleonTypes = [
      ...Array(protonCount).fill('proton'),
      ...Array(neutronCount).fill('neutron'),
    ].sort(() => Math.random() - 0.5)

    // Store occupied positions to avoid heavy overlap.
    const placed = []

    // Place each nucleon within a cluster sphere.
    nucleonTypes.forEach((type) => {
      let position = new THREE.Vector3()
      let placedSuccessfully = false
      let attempts = 0

      // Attempt to place nucleons with a minimum spacing.
      while (!placedSuccessfully && attempts < 40) {
        // Generate a random point inside a sphere.
        const radius = NUCLEUS_CLUSTER_RADIUS * Math.cbrt(Math.random())
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        position = new THREE.Vector3(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.sin(phi) * Math.sin(theta),
          radius * Math.cos(phi)
        )

        // Check spacing against already placed nucleons.
        placedSuccessfully = placed.every(
          (other) => other.distanceTo(position) > NUCLEON_RADIUS * 1.6
        )
        attempts += 1
      }

      // Store the accepted position for future spacing checks.
      placed.push(position)

      // Select the correct material for this nucleon type.
      const material =
        type === 'proton' ? this.protonMaterial : this.neutronMaterial

      // Create and place the nucleon mesh.
      const nucleon = new THREE.Mesh(this.nucleonGeometry, material)
      nucleon.position.copy(position)
      this.nucleusGroup.add(nucleon)
      this.nucleons.push(nucleon)
    })
  }

  // Build orbitals and electrons for the selected element.
  setElement(elementKey) {
    // Clear existing geometry before rebuilding.
    this.clearOrbitals()
    this.clearNucleus()

    // Look up the element definition.
    const element = getElementByKey(elementKey)

    // Build the nucleus based on atomic number and isotope neutrons.
    this.buildNucleus(element)

    // Expand shells into orbital definitions.
    const orbitals = buildOrbitals(element)

    // Create visual meshes and electrons for each orbital.
    orbitals.forEach((orbital, orbitalIndex) => {
      // Select a palette color based on orbital type.
      const palette = ORBITAL_COLORS[orbital.type]
      const color = palette[orbitalIndex % palette.length]

      // Create a translucent cloud to visualize the orbital.
      if (orbital.type === 's') {
        this.addSOrbitalCloud(orbital, color)
      }
      if (orbital.type === 'p') {
        this.addPOrbitalCloud(orbital, color)
      }

      // Create electron meshes for the orbital.
      for (let i = 0; i < orbital.electrons; i += 1) {
        this.addElectron(orbital, color, i)
      }
    })
  }

  // Add a spherical cloud for s orbitals.
  addSOrbitalCloud(orbital, color) {
    // Create a sphere scaled to the orbital radius.
    const geometry = new THREE.SphereGeometry(1, 32, 32)
    const material = new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0.12,
      roughness: 0.6,
      metalness: 0.0,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.scale.setScalar(orbital.radius)
    this.orbitalGroup.add(mesh)
  }

  // Add a two-lobed cloud for p orbitals.
  addPOrbitalCloud(orbital, color) {
    // Create a group to hold both lobes.
    const group = new THREE.Group()
    const material = new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0.12,
      roughness: 0.6,
      metalness: 0.0,
      depthWrite: false,
    })

    // Create the upper and lower lobes using scaled spheres.
    const lobeGeometry = new THREE.SphereGeometry(1, 24, 24)
    const upper = new THREE.Mesh(lobeGeometry, material)
    const lower = new THREE.Mesh(lobeGeometry, material)
    upper.scale.set(orbital.radius * 0.7, orbital.radius * 1.1, orbital.radius * 0.7)
    lower.scale.set(orbital.radius * 0.7, orbital.radius * 1.1, orbital.radius * 0.7)
    upper.position.set(0, orbital.radius * 0.55, 0)
    lower.position.set(0, -orbital.radius * 0.55, 0)
    group.add(upper, lower)

    // Orient the group to align with the p-orbital axis.
    const axisVector = new THREE.Vector3(orbital.axis[0], orbital.axis[1], orbital.axis[2])
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      axisVector.normalize()
    )
    group.setRotationFromQuaternion(quaternion)
    this.orbitalGroup.add(group)
  }

  // Add an electron mesh and its trail for an orbital.
  addElectron(orbital, color, index) {
    // Create the electron mesh.
    const electron = new THREE.Mesh(
      new THREE.SphereGeometry(ELECTRON_RADIUS, 16, 16),
      this.electronMaterial
    )
    this.electronGroup.add(electron)

    // Create a trail line for the electron.
    const trail = new ElectronTrail(ELECTRON_COLOR, ELECTRON_TRAIL_SECONDS)
    this.trailGroup.add(trail.line)

    // Store the electron configuration for animation updates.
    this.electrons.push({
      mesh: electron,
      trail,
      orbital,
      phase: (Math.PI * 2 * index) / Math.max(1, orbital.electrons),
      speed: orbital.n === 1 ? 1.1 : 0.75,
      wobble: orbital.n === 1 ? 0.35 : 0.55,
      basis: orbital.axis ? buildAxisBasis(orbital.axis) : null,
      noiseState: 0,
      lastPosition: null,
    })
  }

  // Update the scene animations for the current frame.
  update() {
    // Advance the internal clock for consistent delta timing.
    const elapsed = this.clock.getElapsedTime()

    // Spin the nucleus very slowly to reduce visible motion.
    this.nucleusGroup.rotation.y += NUCLEUS_ROTATION_SPEED
    this.nucleusGroup.rotation.x += NUCLEUS_ROTATION_SPEED * 0.6
    this.starField.rotation.y += 0.0006

    // Update each electron position and trail.
    this.electrons.forEach((electron) => {
      let basePosition
      // Use spherical motion for s orbitals.
      if (electron.orbital.type === 's') {
        basePosition = getSOrbitalPosition({
          radius: electron.orbital.radius,
          speed: electron.speed,
          phase: electron.phase,
          time: elapsed,
        })
      } else {
        // Use a lobed path for p orbitals.
        basePosition = getPOrbitalPosition({
          radius: electron.orbital.radius,
          speed: electron.speed,
          phase: electron.phase,
          basis: electron.basis,
          time: elapsed,
        })
      }

      // Initialize the previous position if missing.
      if (!electron.lastPosition) {
        electron.lastPosition = basePosition.clone()
      }

      // Compute the movement vector for wobble orientation.
      const movement = basePosition.clone().sub(electron.lastPosition)
      const movementLength = movement.length()

      // Compute the de Broglie wavelength in scene units.
      const wavelength = electron.orbital.radius * ELECTRON_WAVELENGTH_RATIO

      // Update AR(1) noise with spatial memory along the path.
      const alpha =
        wavelength > 0 && movementLength > 0
          ? Math.exp(-movementLength / wavelength)
          : 0.9
      const randomValue = Math.random() * 2 - 1
      electron.noiseState = alpha * electron.noiseState + (1 - alpha) * randomValue

      // Build a perpendicular wobble direction.
      let wobbleDirection = new THREE.Vector3(0, 1, 0)
      if (movementLength > 0.00001) {
        const movementDir = movement.clone().normalize()
        const radialDir = basePosition.clone().normalize()
        wobbleDirection = new THREE.Vector3().crossVectors(movementDir, radialDir)
        if (wobbleDirection.lengthSq() < 0.0001) {
          wobbleDirection = new THREE.Vector3().crossVectors(
            movementDir,
            new THREE.Vector3(1, 0, 0)
          )
        }
        wobbleDirection.normalize()
      }

      // Apply the wobble perpendicular to the motion vector.
      const wobbleOffset = wobbleDirection.multiplyScalar(
        electron.noiseState * electron.wobble
      )
      const position = basePosition.clone().add(wobbleOffset)

      // Store and render the final electron position.
      electron.mesh.position.copy(position)
      electron.trail.addPoint(position, elapsed)
      electron.lastPosition.copy(basePosition)
    })

    // Render the frame.
    this.renderer.render(this.scene, this.camera)
  }

  // Update the camera and renderer when the container resizes.
  resize() {
    // Read the container size.
    const { clientWidth, clientHeight } = this.container
    this.camera.aspect = clientWidth / clientHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(clientWidth, clientHeight)
  }

  // Tear down the scene and dispose of all GPU resources.
  dispose() {
    // Clear orbital geometry and electron trails.
    this.clearOrbitals()
    this.clearNucleus()

    // Dispose of shared materials for electrons and nucleons.
    this.electronMaterial.dispose()
    this.protonMaterial.dispose()
    this.neutronMaterial.dispose()
    this.nucleonGeometry.dispose()

    // Dispose of starfield resources.
    this.starField.geometry.dispose()
    this.starField.material.dispose()
    this.starField.material.map.dispose()

    // Dispose of renderer resources.
    this.renderer.dispose()

    // Remove the canvas from the DOM.
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}
