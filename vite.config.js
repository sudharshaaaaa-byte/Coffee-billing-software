import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

// Serves /api/* from the same handler Vercel uses, so local dev needs no separate server.
function localApi() {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        req.url = '/api' + req.url;
        const { handleRequest } = await server.ssrLoadModule('/server/app.js');
        await handleRequest(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Expose backend vars (no VITE_ prefix) to the dev-server process only, never to the bundle.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''), process.env);
  return {
    plugins: [react(), tailwindcss(), localApi()],
  };
});
