import { execFileSync } from "node:child_process";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

function syncEmojiAssetsPlugin(): Plugin {
  let synced = false;
  return {
    name: "sync-emoji-assets",
    buildStart() {
      if (synced) return;
      execFileSync(
        process.execPath,
        [path.resolve(__dirname, "scripts/sync-emoji-data.mjs")],
        { stdio: "inherit" }
      );
      synced = true;
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_PROXY_TARGET || "http://localhost:8000";

  return {
    plugins: [syncEmojiAssetsPlugin(), react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (
              id.includes("/react/") ||
              id.includes("/react-dom/") ||
              id.includes("/react-router")
            ) {
              return "vendor-react";
            }
            if (
              id.includes("/socket.io-client/") ||
              id.includes("/engine.io-client/") ||
              id.includes("/axios/") ||
              id.includes("/@tanstack/")
            ) {
              return "vendor-network";
            }
            return undefined;
          },
        },
      },
    },
    server: {
      allowedHosts: ["a8e2-103-193-77-231.ngrok-free.app"],
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
        "/socket.io": {
          target: proxyTarget,
          ws: true,
          changeOrigin: true,
        },
        "/uploads": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
