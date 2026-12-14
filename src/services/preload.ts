const preloaded = new Set<string>();

export function canPreload(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return !nav.connection?.saveData;
}

export function preloadImage(url: string): void {
  if (!url || preloaded.has(url) || !canPreload()) return;
  preloaded.add(url);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
}

export function resetPreloadCache(): void {
  preloaded.clear();
}
