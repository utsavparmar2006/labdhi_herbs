'use client';

import { useSiteSettings } from '../context/SiteSettingsContext';
import { resolveMediaUrl } from '../utils/media';
import OptimizedImage from './OptimizedImage';

interface OriginalTransparentLogoProps {
  className?: string;
  isDarkBackground?: boolean;
}

export default function OriginalTransparentLogo({
  className = 'h-10 sm:h-12 w-auto',
  isDarkBackground = false,
}: OriginalTransparentLogoProps) {
  const { settings } = useSiteSettings();
  const configuredLogo = settings.logoDark || settings.logoLight;

  if (configuredLogo) {
    const src = resolveMediaUrl(configuredLogo);

    return (
      <OptimizedImage
        src={src}
        alt="Labdhi Herbs"
        maxWidth={384}
        sizes="200px"
        className={`${className} object-contain transition-transform duration-300`}
        style={{
          filter: isDarkBackground
            ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.85)) drop-shadow(0 0 1px rgba(255,255,255,0.45))'
            : 'none',
        }}
        loading="eager"
        decoding="async"
      />
    );
  }

  return (
    <OptimizedImage
      src="/logo-transparent.png"
      alt="Labdhi Herbs"
      width={280}
      height={72}
      maxWidth={640}
      sizes="280px"
      className={`${className} object-contain transition-transform duration-300`}
      style={{
        filter: isDarkBackground
          ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.85)) drop-shadow(0 0 1px rgba(255,255,255,0.45))'
          : 'none',
      }}
      loading="eager"
      decoding="async"
    />
  );
}
