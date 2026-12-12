import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { defineConfig, loadEnv, type Plugin } from "vite-plus";
import vue from "@vitejs/plugin-vue";

const FONT_CSS_LINK = '<link rel="stylesheet" href="/fonts/wenkai.css" />';
const COMPRESSIBLE_EXTENSIONS = new Set([".css", ".html", ".js"]);
const MIN_BYTES = 1024;

function enabled(value?: string): boolean {
  return !value?.trim() || /^(true|1|yes|on)$/i.test(value.trim());
}

function assetBase(value?: string): URL | undefined {
  if (!value || !/^https?:\/\//i.test(value) || !URL.canParse(value)) return;
  const url = new URL(value);
  if (!url.href.startsWith(`${url.origin}/`) || url.search || url.hash) return;
  return url;
}

function fileHash(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex").slice(0, 8);
}

// Keep public/fonts/wenkai.css formatted for the repository while shipping the
// smallest equivalent stylesheet from dist/ without touching quoted strings.
function minifyFontCss(css: string): string {
  return css
    .replace(/"[^"]*"|\s+/g, (token) => (token.startsWith('"') ? token : " "))
    .replace(/"[^"]*"|\s*([{};:,])\s*/g, (token, punct?: string) => (punct ? punct : token))
    .trim();
}

// Precompress text assets once so Nginx can serve them with no per-request CPU.
// Binary formats such as woff2 are already compressed.
function writeCompressedCopies(directory: string, brotliEnabled: boolean): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      writeCompressedCopies(path, brotliEnabled);
      continue;
    }
    if (!COMPRESSIBLE_EXTENSIONS.has(extname(entry.name))) continue;
    const source = readFileSync(path);
    if (source.byteLength < MIN_BYTES) continue;
    const gzip = gzipSync(source, { level: 9 });
    if (gzip.byteLength < source.byteLength) writeFileSync(`${path}.gz`, gzip);
    if (brotliEnabled) {
      const brotli = brotliCompressSync(source, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
      });
      if (brotli.byteLength < source.byteLength) writeFileSync(`${path}.br`, brotli);
    }
  }
}

function fontAssetVersioning(
  root: string,
  isBuild: boolean,
  origin: string | undefined,
  brotli: boolean,
): Plugin {
  let outDir = resolve(root, "dist");
  let fontCss: string | undefined;

  return {
    name: "font-asset-versioning",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        if (!html.includes(FONT_CSS_LINK)) {
          throw new Error(`index.html must contain ${FONT_CSS_LINK}`);
        }
        const sourceCss = readFileSync(resolve(root, "public/fonts/wenkai.css"), "utf8");
        fontCss = isBuild ? minifyFontCss(sourceCss) : sourceCss;
        const cssHash = fileHash(fontCss);
        const primaryChunkHash = fileHash(
          readFileSync(resolve(root, "public/fonts/wenkai-000.woff2")),
        );
        const preload = `<link rel="preload" href="/fonts/wenkai-000.woff2?v=${primaryChunkHash}" as="font" type="font/woff2" crossorigin />`;
        const stylesheet = `<link rel="stylesheet" href="/fonts/wenkai.css?v=${cssHash}" crossorigin />`;
        const links = origin
          ? [
              `<link rel="preconnect" href="${origin}" crossorigin />`,
              `<link rel="dns-prefetch" href="${origin}" />`,
            ]
          : [];
        return html.replace(FONT_CSS_LINK, [...links, preload, stylesheet].join("\n    "));
      },
    },
    closeBundle() {
      if (!isBuild) return;
      if (fontCss !== undefined) {
        // Vite copies public/ before writing the bundle; overwrite the formatted
        // source with the version whose hash is referenced by dist/index.html.
        writeFileSync(resolve(outDir, "fonts/wenkai.css"), fontCss);
      }
      writeCompressedCopies(outDir, brotli);
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), ["API_", "ASSET_"]);
  const isBuild = command === "build";
  const base = isBuild ? assetBase(env.ASSET_URL) : undefined;
  const origin = enabled(env.ASSET_PRECONNECT) ? base?.origin : undefined;
  return {
    base: base?.href ?? "/",
    plugins: [
      vue(),
      fontAssetVersioning(process.cwd(), isBuild, origin, enabled(env.ASSET_BROTLI)),
    ],
    define: isBuild
      ? {
          __VUE_OPTIONS_API__: false,
          __VUE_PROD_DEVTOOLS__: false,
          __VUE_I18N_FULL_INSTALL__: false,
          __VUE_I18N_LEGACY_API__: false,
          __INTLIFY_PROD_DEVTOOLS__: false,
        }
      : undefined,
    build: {
      // The SPA has a single entry chunk, so the modulepreload polyfill is unused.
      modulePreload: false,
    },
    server: {
      host: "127.0.0.1",
      port: 5174,
      strictPort: true,
      proxy: {
        "/api": {
          target: env.API_PROXY_TARGET || "http://wallpaper-api.test:8100",
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: "happy-dom",
      include: ["tests/unit/**/*.test.ts"],
      setupFiles: ["tests/setup.ts"],
      restoreMocks: true,
      coverage: {
        provider: "v8",
        include: ["src/**/*.{ts,vue}"],
        reporter: ["text", "html", "json", "json-summary"],
        thresholds: {
          // Every executable statement, branch, function and line in src/ must be
          // covered; the locale dictionaries hold static data verified by parity tests.
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
      },
    },
  };
});
