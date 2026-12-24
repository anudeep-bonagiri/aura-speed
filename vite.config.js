import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No inlined assets: the CSP allows fonts and images from this origin only.
// The page lives at one path on a bigger site, so the build is laid out under that path.
const base = "/hackathon/neuroquest/";
export default defineConfig({ base, plugins: [react()], build: { assetsInlineLimit: 0, outDir: "dist" + base, emptyOutDir: true } });
