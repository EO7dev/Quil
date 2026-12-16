import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Landing from './Landing'
import { WaitlistProvider } from './Waitlist'
import './marketing.css'

const root = document.getElementById('app')
if (!root) throw new Error('Missing marketing root')
createRoot(root).render(<StrictMode><WaitlistProvider><Landing /></WaitlistProvider></StrictMode>)
