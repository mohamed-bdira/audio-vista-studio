import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { viteSingleFile } from "vite-plugin-singlefile";

// https://vitejs.dev/config/
// `npm run build:wallpaper` builds a Wallpaper Engine web wallpaper into
// dist-wallpaper/: one self-contained index.html (no module files to load
// from disk) plus project.json from wallpaper/.
export default defineConfig(({ mode }) => ({
  base: mode === "wallpaper" ? "./" : "/",
  publicDir: mode === "wallpaper" ? "wallpaper" : "public",
  build: mode === "wallpaper" ? { outDir: "dist-wallpaper" } : undefined,
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), mode === "development" && componentTagger(), mode === "wallpaper" && viteSingleFile()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
