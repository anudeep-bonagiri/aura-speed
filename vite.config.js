import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No inlined assets: the CSP allows fonts and images from this origin only.
export default defineConfig({ plugins: [react()], build: { assetsInlineLimit: 0 } });
