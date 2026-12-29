import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // pozwala harnessowi podglądu przydzielić wolny port (env PORT);
    // bez zmiennej działa standardowe 5173
    port: Number(process.env.PORT) || 5173,
  },
})
