import { thumbHashToDataURL } from "thumbhash";

const cache = new Map<string, string | null>();

function decodeBase64(input: string): Uint8Array | null {
  try {
    const binary = atob(input);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export function thumbHashToDataUrl(hash: string): string | null {
  if (cache.has(hash)) return cache.get(hash) ?? null;
  const bytes = decodeBase64(hash);
  const valid =
    bytes !== null && bytes.length >= 5 && ((bytes[2]! & 0x80) === 0 || bytes.length >= 6);
  const result = valid ? thumbHashToDataURL(bytes) : null;
  cache.set(hash, result);
  return result;
}
