import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = fileURLToPath(new URL(".", import.meta.url));

/**
 * 静态站使用两个独立入口：demo.html（只读报告快照）与 check.html（离线规则工具）。
 * 写入磁盘后把 demo.html 改名为 index.html，以便作为 GitHub Pages 的站点根页；
 * check.html 保持原名，由根页与导航链接进入。Rolldown 不允许在 generateBundle
 * 里直接改写 bundle，因此在 closeBundle 阶段处理已写出的文件。
 */
function finalizeStaticEntries(): Plugin {
  let outputDirectory = "";
  return {
    name: "exposure-radar-finalize-static-entries",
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
      if (!existsSync(resolve(outputDirectory, "check.html"))) {
        throw new Error("静态构建未产出 check.html。");
      }
      renameSync(demoFile, indexFile);
    }
  };
}

export default defineConfig(({ mode }) => {
  const isDemo = mode === "demo";
  return {
    base: isDemo ? "/exposure-radar/" : "/",
    plugins: [react(), ...(isDemo ? [finalizeStaticEntries()] : [])],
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
      ...(isDemo
        ? {
            rollupOptions: {
              input: {
                demo: resolve(webRoot, "demo.html"),
                check: resolve(webRoot, "check.html")
              }
            }
          }
        : {})
    }
  };
});
