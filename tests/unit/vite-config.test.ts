import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { describe, expect, it } from "vite-plus/test";

describe("production asset delivery", () => {
  const origin = "https://static.example.org:8443";
  const prefix = `${origin}/wallpaper`;

  it.each([
    { url: prefix, setting: "", hints: true, brotli: true },
    { url: prefix, setting: "false", hints: false, brotli: false },
    { url: "", setting: "true", hints: false, brotli: true },
    { url: "not a URL", setting: "true", hints: false, brotli: true },
  ])(
    "builds with ASSET_URL=$url and switches=$setting",
    ({ url, setting, hints, brotli }) => {
      const out = mkdtempSync(join(tmpdir(), "wallpaper-assets-"));
      try {
        execFileSync("vp", ["build", "--outDir", out, "--emptyOutDir"], {
          env: {
            ...process.env,
            NODE_ENV: "production",
            ASSET_URL: url,
            ASSET_PRECONNECT: setting,
            ASSET_BROTLI: setting,
          },
        });
        const html = readFileSync(join(out, "index.html"), "utf8");
        const base = url === prefix ? prefix : "";
        expect(html.includes(`<link rel="preconnect" href="${origin}" crossorigin`)).toBe(hints);
        expect(html.includes(`<link rel="dns-prefetch" href="${origin}"`)).toBe(hints);
        expect(html.includes('rel="dns-prefetch"')).toBe(hints);
        expect(html).toContain(`href="${base}/fonts/wenkai.css?v=`);
        expect(html).toContain(`rel="preload" href="${base}/fonts/wenkai-000.woff2?v=`);
        expect(html).toContain('as="font" type="font/woff2" crossorigin');
        expect(html).toContain(`src="${base}/assets/`);
        const css = join(out, "fonts/wenkai.css");
        const source = readFileSync(css);
        expect(gunzipSync(readFileSync(`${css}.gz`)).equals(source)).toBe(true);
        expect(existsSync(`${css}.br`)).toBe(brotli);
        if (brotli)
          expect(brotliDecompressSync(readFileSync(`${css}.br`)).equals(source)).toBe(true);
        expect(existsSync(join(out, "fonts/wenkai-000.woff2.br"))).toBe(false);
      } finally {
        rmSync(out, { recursive: true, force: true });
      }
    },
    30000,
  );
});
