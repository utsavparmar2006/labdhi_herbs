'use client';

import { motion } from 'framer-motion';
import { Leaf } from 'lucide-react';
import OptimizedImage from './OptimizedImage';

interface AboutGalleryProps {
  images: string[];
  alt: string;
  badgeTitle?: string;
}

const reveal = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.6, delay, ease: 'easeOut' as const },
});

function Photo({
  src,
  alt,
  className,
  delay,
}: {
  src: string;
  alt: string;
  className: string;
  delay: number;
}) {
  return (
    <motion.div
      {...reveal(delay)}
      className={`group relative overflow-hidden border border-[#EFE9DD] shadow-md bg-[#F8F6F0] ${className}`}
    >
      <OptimizedImage
        src={src}
        alt={alt}
        maxWidth={640}
        sizes="(min-width: 1024px) 260px, 50vw"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
      />
    </motion.div>
  );
}

function HeritageSeal({ label }: { label: string }) {
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#1F3A2E] border-4 border-white shadow-xl flex flex-col items-center justify-center text-center px-3">
        <Leaf className="w-5 h-5 text-[#D4A373] mb-1" />
        <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#EFE9DD] leading-tight">
          {label}
        </span>
      </div>
    </div>
  );
}

/**
 * Editorial photo collage for the About page. Layout adapts to 1–4 admin-managed images.
 */
export default function AboutGallery({ images, alt, badgeTitle }: AboutGalleryProps) {
  const photos = images.filter(Boolean).slice(0, 4);
  const seal = badgeTitle ? <HeritageSeal label={badgeTitle} /> : null;

  if (photos.length === 0) return null;

  if (photos.length === 1) {
    return (
      <div className="relative">
        <Photo
          src={photos[0]}
          alt={alt}
          delay={0}
          className="h-[320px] sm:h-[420px] rounded-3xl rounded-t-[120px]"
        />
        <div className="absolute -bottom-4 -left-4 w-24 h-24 rounded-full bg-[#D4A373]/15 -z-10" />
      </div>
    );
  }

  if (photos.length === 2) {
    return (
      <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
        <Photo
          src={photos[0]}
          alt={alt}
          delay={0}
          className="h-[300px] sm:h-[400px] rounded-3xl rounded-t-[100px]"
        />
        <Photo
          src={photos[1]}
          alt={alt}
          delay={0.15}
          className="mt-12 sm:mt-16 h-[260px] sm:h-[340px] rounded-3xl rounded-b-[100px]"
        />
        {seal}
      </div>
    );
  }

  if (photos.length === 3) {
    return (
      <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
        <Photo
          src={photos[0]}
          alt={alt}
          delay={0}
          className="h-[340px] sm:h-[440px] rounded-3xl rounded-t-[110px]"
        />
        <div className="flex flex-col gap-3 sm:gap-4 pt-8 sm:pt-10">
          <Photo
            src={photos[1]}
            alt={alt}
            delay={0.15}
            className="h-[160px] sm:h-[200px] rounded-3xl rounded-tr-[64px]"
          />
          <Photo
            src={photos[2]}
            alt={alt}
            delay={0.3}
            className="h-[160px] sm:h-[200px] rounded-3xl rounded-br-[64px]"
          />
        </div>
        {seal}
      </div>
    );
  }

  return (
    <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
      <div className="flex flex-col gap-3 sm:gap-4">
        <Photo
          src={photos[0]}
          alt={alt}
          delay={0}
          className="h-[200px] sm:h-[260px] rounded-3xl rounded-tl-[96px]"
        />
        <Photo
          src={photos[2]}
          alt={alt}
          delay={0.3}
          className="h-[150px] sm:h-[190px] rounded-3xl"
        />
      </div>
      <div className="flex flex-col gap-3 sm:gap-4 pt-10 sm:pt-14">
        <Photo
          src={photos[1]}
          alt={alt}
          delay={0.15}
          className="h-[150px] sm:h-[190px] rounded-3xl"
        />
        <Photo
          src={photos[3]}
          alt={alt}
          delay={0.45}
          className="h-[200px] sm:h-[260px] rounded-3xl rounded-br-[96px]"
        />
      </div>
      {seal}
    </div>
  );
}
