import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { previewNetwork } from "./scripts/network-preview.mjs";

export default defineConfig({
  plugins: [react(), previewNetwork()],
  build: {
    target: "es2022",
  },
});
