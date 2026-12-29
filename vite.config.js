import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cloudflare()],
  environments: {
    client: { build: { rolldownOptions: { input: ['index.html', 'admin.html'] } } },
  },
  server: {
    // pozwala harnessowi podglądu przydzielić wolny port (env PORT);
    // bez zmiennej działa standardowe 5173
    port: Number(process.env.PORT) || 5173,
  },
})
