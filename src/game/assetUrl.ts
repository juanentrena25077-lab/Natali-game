/**
 * Resolves relative app assets reliably across dev server, AI Studio previews,
 * and GitHub Pages subpaths (including URLs without a trailing slash).
 */
export function resolveAssetUrl(
  relativePath: string,
  pageHref?: string,
): string {
  if (/^(https?:|data:|blob:)/i.test(relativePath)) {
    return relativePath;
  }
  const clean = relativePath.replace(/^\.\//, '').replace(/^\/+/, '');
  const href =
    pageHref ?? (typeof window !== 'undefined' ? window.location.href : '');
  if (!href) {
    return `./${clean}`;
  }
  try {
    const parsed = new URL(href);
    let basePath = parsed.pathname || '/';
    if (!basePath.endsWith('/') && !/\.[a-z0-9]+$/i.test(basePath)) {
      basePath = `${basePath}/`;
    } else if (!basePath.endsWith('/')) {
      basePath = basePath.slice(0, basePath.lastIndexOf('/') + 1);
    }
    return `${parsed.origin}${basePath}${clean}`;
  } catch {
    return `./${clean}`;
  }
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth <= 900
    );
  } catch {
    return window.innerWidth <= 900;
  }
}

/**
 * Loads a same-origin image reliably on mobile Safari/Chrome:
 * - Never sets `crossOrigin = 'anonymous'` (preserves session cookies behind preview proxies).
 * - Uses `decoding = 'auto'` so frames never appear blank while awaiting async decode.
 * - Calls `img.decode()` safely when available, then invokes `onReady`.
 * - Retries transient mobile network failures automatically.
 */
export function loadImageSafely(
  relativePath: string,
  onReady: (img: HTMLImageElement) => void,
  onFail?: () => void,
  retries = 2,
): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'auto';
  const baseUrl = resolveAssetUrl(relativePath);
  let attemptsLeft = retries;
  let settled = false;

  const finishReady = () => {
    if (settled) return;
    settled = true;
    onReady(img);
  };

  img.onload = () => {
    if (settled) return;
    if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      if (attemptsLeft > 0) {
        attemptsLeft -= 1;
        window.setTimeout(() => {
          img.src = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}r=${attemptsLeft}`;
        }, 250);
      } else {
        settled = true;
        onFail?.();
      }
      return;
    }
    if (typeof img.decode === 'function') {
      img
        .decode()
        .then(finishReady)
        .catch(() => {
          // On some mobile WebViews `decode()` rejects even when the bitmap is usable.
          if (img.naturalWidth > 0 && img.naturalHeight > 0) finishReady();
          else if (!settled) {
            settled = true;
            onFail?.();
          }
        });
    } else {
      finishReady();
    }
  };

  img.onerror = () => {
    if (settled) return;
    if (attemptsLeft > 0) {
      attemptsLeft -= 1;
      window.setTimeout(() => {
        img.src = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}r=${attemptsLeft}`;
      }, 350);
    } else {
      settled = true;
      onFail?.();
    }
  };

  img.src = baseUrl;
  return img;
}
