import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { AtomScene } from './atom/AtomScene'
import { ELEMENT_OPTIONS, getElementByKey } from './atom/elements'
import AuthPanel from './components/AuthPanel'
import { initAnalytics, trackElementChange } from './analytics/analytics'

// Set the default element shown on first load.
const INITIAL_ELEMENT_KEY = 'carbon'

// Render the atom visualization and the element selector UI.
function App() {
  // Track the selected element key for UI and scene updates.
  const [selectedKey, setSelectedKey] = useState(INITIAL_ELEMENT_KEY)

  // Hold a ref to the container that mounts the three.js renderer.
  const mountRef = useRef(null)

  // Hold a ref to the AtomScene instance for updates.
  const sceneRef = useRef(null)

  // Create the selected element data for display.
  const selectedElement = useMemo(
    () => getElementByKey(selectedKey),
    [selectedKey]
  )

  // Create the three.js scene and keep it synced with the selection.
  useEffect(() => {
    // Read the mount element for the renderer.
    const container = mountRef.current
    if (!container) return undefined

    // Create the scene wrapper and set the initial element.
    const scene = new AtomScene(container, INITIAL_ELEMENT_KEY)
    sceneRef.current = scene

    // Build an animation loop that updates the scene.
    let frameId
    const animate = () => {
      scene.update()
      frameId = requestAnimationFrame(animate)
    }
    animate()

    // Keep the renderer sized to the container.
    const handleResize = () => {
      scene.resize()
    }
    window.addEventListener('resize', handleResize)

    // Clean up the scene when the component unmounts.
    return () => {
      window.removeEventListener('resize', handleResize)
      if (frameId) cancelAnimationFrame(frameId)
      scene.dispose()
      sceneRef.current = null
    }
  }, [])

  // Initialize analytics tracking on first mount.
  useEffect(() => {
    // Start the analytics pipeline and hold the cleanup callback.
    let cleanup = null
    const startAnalytics = async () => {
      cleanup = await initAnalytics()
    }
    startAnalytics()

    // Clean up analytics listeners on unmount.
    return () => {
      if (cleanup) {
        cleanup()
      }
    }
  }, [])

  // Update the three.js scene when the element selection changes.
  useEffect(() => {
    // Update the existing scene if it is ready.
    if (sceneRef.current) {
      sceneRef.current.setElement(selectedKey)
    }

    // Track element changes for analytics.
    trackElementChange(selectedKey)
  }, [selectedKey])

  // Render the UI and canvas mount.
  return (
    <div className="app">
      <div className="hud">
        <div className="hud-header">
          <h1>Atom Animation</h1>
          <span className="hud-subtitle">
            Modern orbital clouds with guided electron trails
          </span>
        </div>
        <AuthPanel />
        <div className="hud-panel">
          <label className="hud-label" htmlFor="element-select">
            Element
          </label>
          <select
            id="element-select"
            className="hud-select"
            value={selectedKey}
            onChange={(event) => setSelectedKey(event.target.value)}
          >
            {/* Render the list of available elements. */}
            {ELEMENT_OPTIONS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="hud-meta">
            <span className="hud-meta-label">Atomic number</span>
            <span className="hud-meta-value">{selectedElement.atomicNumber}</span>
          </div>
        </div>
      </div>
      <div className="canvas-container" ref={mountRef} />
    </div>
  )
}

export default App
