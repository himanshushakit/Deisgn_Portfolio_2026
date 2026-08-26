import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AccelerationGate from './components/AccelerationGate.jsx'
import { detectGpuAcceleration } from './utils/gpuAcceleration.js'
import './styles.css'

// Checked here, before App (and the Canvas inside it) ever mounts: a software-rendered browser
// (hardware acceleration switched off, or no GPU driver reachable at all) trying to run this
// scene's postprocessing is what produces the "loads forever, stays pitch black" reports real
// visitors have hit — see Context/open-issues-and-followups.md. Showing AccelerationGate instead
// skips that entirely rather than trying and failing to render the 3D scene.
const { accelerated } = detectGpuAcceleration()

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {accelerated ? <App /> : <AccelerationGate />}
  </React.StrictMode>,
)
