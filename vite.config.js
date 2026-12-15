import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relative : le site fonctionne quel que soit le chemin de publication
// (GitHub Pages sert le site sous /Feuille-d-heure/).
export default defineConfig({
  plugins: [react()],
  base: './',
});
