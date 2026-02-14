import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: 'localhost', // Use localhost to match Keycloak redirect URI
    open: true,
    strictPort: false, // Allow port fallback if 3000 is taken
    proxy: {
      // Unified engine (8000) serves all /v1/* including agent-requests. Use 8001 only if running a separate agent-request service.
      '/v1/agent-requests': { target: `http://localhost:${process.env.VITE_AGENT_REQUEST_PORT || process.env.VITE_UNIFIED_ENGINE_PORT || 8000}`, changeOrigin: true },
      '/v1': { target: `http://localhost:${process.env.VITE_UNIFIED_ENGINE_PORT || 8000}`, changeOrigin: true },
      // When frontend uses /api/intent (e.g. VITE_INTENT_ENGINE_URL=/api/intent), proxy to Intent Engine
      '/api/intent': { target: 'http://localhost:7001', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/intent/, '') },
      '/api/decision': { target: 'http://localhost:7003', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/decision/, '') },
      '/api/compliance': { target: 'http://localhost:7002', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/compliance/, '') },
      '/api/action': { target: 'http://localhost:7004', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/action/, '') },
      '/api/risk': { target: 'http://localhost:7005', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/risk/, '') },
      '/api/explainability': { target: 'http://localhost:7006', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/explainability/, '') },
      '/api/evidence': { target: 'http://localhost:7007', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/evidence/, '') },
      // Email: unified backend (8000) handles SendGrid; no separate email service needed
      '/api/email': { target: `http://localhost:${process.env.VITE_UNIFIED_ENGINE_PORT || 8000}`, changeOrigin: true },
      // Video (LiveKit token): proxy /api/video -> token server on 3010 (avoids Vite fallback ports 3001–3005)
      '/api/video': { target: 'http://localhost:3010', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/video/, '') },
      // RERA (data.gov.in): proxy to avoid CORS when calling from browser
      '/api/rera': { target: 'https://api.data.gov.in', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/rera/, '') },
    },
  },
})

