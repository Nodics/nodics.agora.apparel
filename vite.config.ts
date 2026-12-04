import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import storefrontPort from './storefront-port.generated.json';

const storefrontSolution = 'apparel';
const allowedSolutions = new Set([storefrontSolution]);
const compositionPlugin = (solution: string): Plugin => ({
  name: 'agora-static-solution-composition',
  resolveId(id) { return id === 'virtual:agora-composition' ? '\0virtual:agora-composition' : undefined; },
  load(id) { return id === '\0virtual:agora-composition' ? `export * from ${JSON.stringify(`/src/composition/${solution}.ts`)};` : undefined; },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number(env[storefrontPort.name] || storefrontPort.fallback);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(storefrontPort.name + ' must be an integer between 1 and 65535');
  const solution = env.AGORA_SOLUTION || storefrontSolution;
  if (!allowedSolutions.has(solution)) throw new Error(`Unsupported AGORA_SOLUTION: ${solution}`);
  return { plugins: [react(), compositionPlugin(solution)],
  server: {
    port,
    strictPort: true,
    proxy: {
      '/nodics': {
        target: env.VITE_STOREFRONT_COMMERCE_PROXY_TARGET ?? 'http://localhost:4350',
        changeOrigin: true,
      },
    },
  },
  build: { outDir: `dist`, emptyOutDir: true },
  test: {
    environment: 'jsdom',
    globals: true,
  } };
});
