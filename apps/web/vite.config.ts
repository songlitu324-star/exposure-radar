import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";

/**
 * 静态演示页使用独立的 demo.html 入口；写入磁盘后改名为 index.html，
 * 以便直接作为 GitHub Pages 的站点根页发布。Rolldown 不允许在 generateBundle
 * 里直接改写 bundle，因此在 closeBundle 阶段处理已写出的文件。
 */
function finalizeDemoEntry(): Plugin {
  let outputDirectory = "";
  return {
    name: "exposure-radar-finalize-demo-entry",
    enforce: "post",
    configResolved(config) {
      outputDirectory = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const demoFile = resolve(outputDirectory, "demo.html");
      const indexFile = resolve(outputDirectory, "index.html");
      if (!existsSync(demoFile)) {
        throw new Error("静态演示构建未产出 demo.html。");
      }
      renameSync(demoFile, indexFile);
    }
  };
}

export default defineConfig(({ mode }) => {
  const isDemo = mode === "demo";
  return {
    base: isDemo ? "/exposure-radar/" : "/",
    plugins: [react(), ...(isDemo ? [finalizeDemoEntry()] : [])],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: "http://127.0.0.1:4318",
          changeOrigin: false
        }
      }
    },
    build: {
      target: "es2022",
      outDir: isDemo ? "dist-demo" : "dist",
      emptyOutDir: true,
      ...(isDemo ? { rollupOptions: { input: "demo.html" } } : {})
    }
  };
});
