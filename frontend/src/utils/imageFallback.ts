import React from 'react';

export const EMPTY_PLACEHOLDER_SRC = '/images/empty.png';

export function resolvePhotoSrc(url?: string | null): string {
  const trimmed = typeof url === 'string' ? url.trim() : '';
  return trimmed || EMPTY_PLACEHOLDER_SRC;
}

export function onPhotoError(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  img.onerror = null;
  if (!img.src.endsWith(EMPTY_PLACEHOLDER_SRC)) {
    img.src = EMPTY_PLACEHOLDER_SRC;
  }
}
