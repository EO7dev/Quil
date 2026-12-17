import { Manage } from './Manage'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Landing from './Landing'
import { WaitlistProvider } from './Waitlist'
import './marketing.css'

const root = document.getElementById('app')
if (!root) throw new Error('Missing marketing root')
const path = window.location.pathname
createRoot(root).render(<StrictMode>{path === "/confirm" ? <Manage action="confirm" /> : path === "/unsubscribe" ? <Manage action="unsubscribe" /> : <WaitlistProvider><Landing /></WaitlistProvider>}</StrictMode>)
