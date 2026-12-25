'use client';

import { forwardRef, useState, type ImgHTMLAttributes, type SyntheticEvent } from 'react';
import { canOptimizeImage, optimizedImageSrcSet, optimizedImageUrl } from '../utils/media';

type OptimizedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> & {
  src?: string | null;
  /** Largest rendered width (CSS px × device pixel ratio) this image can need. */
  maxWidth?: number;
  quality?: number;
};

/**
 * Drop-in `<img>` replacement that serves right-sized AVIF/WebP copies through
 * the Next.js image optimizer. Falls back to the original URL if the optimized
 * copy fails, and only then hands the error to the caller's `onError`.
 */
const OptimizedImage = forwardRef<HTMLImageElement, OptimizedImageProps>(function OptimizedImage(
  { src, maxWidth = 1200, quality = 75, sizes = '100vw', loading = 'lazy', decoding = 'async', onError, ...rest },
  ref
) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const useOptimized = !!src && failedSrc !== src && canOptimizeImage(src);

  const handleError = (event: SyntheticEvent<HTMLImageElement, Event>) => {
    if (useOptimized && src) {
      setFailedSrc(src);
      return;
    }
    onError?.(event);
  };

  if (!useOptimized) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img ref={ref} src={src || undefined} loading={loading} decoding={decoding} onError={handleError} {...rest} />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={optimizedImageUrl(src, maxWidth, quality)}
      srcSet={optimizedImageSrcSet(src, maxWidth, quality)}
      sizes={sizes}
      loading={loading}
      decoding={decoding}
      onError={handleError}
      {...rest}
    />
  );
});

export default OptimizedImage;
