import { readFileSync } from 'node:fs';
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

/** Reuse the backend launch pair only in Vite's server process. */
export function loadBrowserTls(env: Record<string, string>) {
  const key = env.NODICS_HTTPS_KEY_FILE?.trim();
  const cert = env.NODICS_HTTPS_CERT_FILE?.trim();
  if (Boolean(key) !== Boolean(cert)) throw new Error('Supply both Nodics HTTPS launch paths');
  return key && cert ? { key: readFileSync(key), cert: readFileSync(cert) } : undefined;
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const https = command === 'serve' ? loadBrowserTls(env) : undefined;
  const port = Number(env[storefrontPort.name] || storefrontPort.fallback);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(storefrontPort.name + ' must be an integer between 1 and 65535');
  const solution = env.AGORA_SOLUTION || storefrontSolution;
  if (!allowedSolutions.has(solution)) throw new Error(`Unsupported AGORA_SOLUTION: ${solution}`);
  return { plugins: [react(), compositionPlugin(solution)],
  server: {
    ...(https && { https }),
    port,
    strictPort: true,
    proxy: {
      '/nodics': {
        target: env.VITE_STOREFRONT_COMMERCE_PROXY_TARGET ?? 'http://localhost:4350',
        changeOrigin: true,
      },
    },
  },
  preview: { ...(https && { https }), port, strictPort: true },
  build: { outDir: `dist`, emptyOutDir: true },
  test: {
    environment: 'jsdom',
    globals: true,
  } };
});
