import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from './app/routes.tsx'
import { UpdatePrompt } from './app/UpdatePrompt.tsx'
import './index.css'

// GitHub Pages does not redirect routes: with a hash router every address is index.html.
const router = createHashRouter(routes)

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado em index.html.')

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
    <UpdatePrompt />
  </StrictMode>,
)
