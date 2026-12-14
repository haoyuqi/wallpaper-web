import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { thumbHashToDataUrl } from "../../src/services/thumbhash";
import { canPreload, preloadImage, resetPreloadCache } from "../../src/services/preload";

afterEach(() => {
  resetPreloadCache();
  vi.restoreAllMocks();
});

describe("thumbHashToDataUrl", () => {
  it("decodes opaque landscape, portrait, and alpha ThumbHash strings and caches results", () => {
    const landscape = thumbHashToDataUrl("1QcSHQRnh493V4dIh4eXh1h4kJUI");
    expect(landscape).toMatch(/^data:image\/png;base64,/);
    expect(thumbHashToDataUrl("1QcSHQRnh493V4dIh4eXh1h4kJUI")).toBe(landscape);

    // Opaque landscape (alpha bit 0, landscape bit 1) and portrait (alpha bit 0, landscape bit 0)
    const opaqueLandscape = thumbHashToDataUrl(
      btoa(String.fromCharCode(0x20, 0x80, 0x20, 0x05, 0x80)),
    );
    expect(opaqueLandscape).toMatch(/^data:image\/png;base64,/);
    const portrait = thumbHashToDataUrl(btoa(String.fromCharCode(0x20, 0x80, 0x20, 0x05, 0x00)));
    expect(portrait).toMatch(/^data:image\/png;base64,/);

    // Alpha hashes: landscape (alpha bit 1, landscape bit 1) and portrait (alpha bit 1, landscape bit 0)
    const alpha = thumbHashToDataUrl(btoa(String.fromCharCode(0x20, 0x80, 0xa0, 0x03, 0x80, 0xff)));
    expect(alpha).toMatch(/^data:image\/png;base64,/);
    const alphaPortrait = thumbHashToDataUrl(
      btoa(String.fromCharCode(0x20, 0x80, 0xa0, 0x03, 0x00, 0xff)),
    );
    expect(alphaPortrait).toMatch(/^data:image\/png;base64,/);
  });

  it("returns null for invalid base64 or truncated hashes", () => {
    expect(thumbHashToDataUrl("!!!not-base64!!!")).toBeNull();
    expect(thumbHashToDataUrl(btoa("1234"))).toBeNull();
    // Alpha bit set in byte 2, but only 5 bytes total
    expect(thumbHashToDataUrl(btoa(String.fromCharCode(0, 0, 0x80, 3, 0)))).toBeNull();
    // Cached null result
    expect(thumbHashToDataUrl(btoa("1234"))).toBeNull();
  });
});

describe("preloadImage", () => {
  it("preloads each unique URL once and respects saveData", () => {
    const created: { src: string; decoding: string }[] = [];
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decoding = "";
        constructor() {
          created.push(this);
        }
      },
    );

    expect(canPreload()).toBe(true);
    preloadImage("");
    preloadImage("https://example.com/a.jpg");
    preloadImage("https://example.com/a.jpg");
    expect(created).toHaveLength(1);
    expect(created[0]?.src).toBe("https://example.com/a.jpg");

    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
      configurable: true,
    });
    expect(canPreload()).toBe(false);
    preloadImage("https://example.com/b.jpg");
    expect(created).toHaveLength(1);

    Object.defineProperty(navigator, "connection", {
      value: undefined,
      configurable: true,
    });
  });
});
