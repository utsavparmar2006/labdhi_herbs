'use client';

import { motion } from 'framer-motion';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import OptimizedImage from './OptimizedImage';

export default function AboutSection() {
  const { settings } = useSiteSettings();
  const about = settings.aboutUs || {};

  const title = about.title || 'Rooted in Pure Botanical Wisdom';
  const subtitle =
    about.subtitle ||
    'Labdhi Herbs was founded with a simple, uncompromising promise: to bring pure, unadulterated Ayurvedic wellness directly from mother nature to your daily care routine.';
  const description =
    about.description ||
    'We carefully source wild Jatamansi, Saffron, raw sandalwood, and fresh neem leaves to craft skin face packs, hair restoration oils, and joint-relieving remedies. Every formulation is free from artificial preservatives, harsh parabens, synthetic dyes & added chemicals.';
  const image =
    about.image ||
    'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=1000';
  const badgeTitle = about.badgeTitle || 'Surat Heritage';
  const badgeText =
    about.badgeText || 'Formulated at Surat, Gujarat with authentic Ayurvedic processes.';
  const highlights =
    Array.isArray(about.highlights) && about.highlights.length > 0
      ? about.highlights
      : [
          '100% Organic Extracts',
          'Handcrafted Small Batches',
          'Zero Paraben & Sulfates',
          'Dermatologically Gentle',
        ];
  const ctaText = about.ctaText || 'Shop Authentic Products';
  const ctaLink = about.ctaLink || '#products';

  return (
    <section id="about" className="py-24 bg-[#F8F6F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Mobile Section Header (Title First in Responsive / Mobile) */}
        <div className="lg:hidden space-y-3 mb-8">
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1A201C] tracking-tight leading-tight">
            {title}
          </h2>

          <p className="text-slate-700 text-sm sm:text-base font-light leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Visual Showcase (Images) */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 relative"
          >
            <div className="relative z-10 rounded-3xl overflow-hidden shadow-2xl border border-white/40">
              <OptimizedImage
                maxWidth={1200}
                sizes="(min-width: 1024px) 600px, 100vw"
                src={image}
                alt={title}
                loading="lazy"
                decoding="async"
                className="w-full h-[320px] sm:h-[400px] lg:h-[480px] object-cover"
              />
            </div>

            {/* Overlapping Secondary Card */}
            {(badgeTitle || badgeText) && (
              <div className="absolute -bottom-8 -right-4 sm:-right-8 z-20 w-64 p-5 rounded-2xl bg-[#1F3A2E] text-white shadow-xl border border-[#71846C]/40 space-y-2 hidden sm:block">
                <div className="flex items-center gap-2 text-[#D4A373]">
                  <ShieldCheck className="w-5 h-5" />
                  <span className="font-semibold text-xs uppercase tracking-wider">{badgeTitle}</span>
                </div>
                <p className="text-xs text-emerald-100/90 font-light leading-relaxed">
                  {badgeText}
                </p>
              </div>
            )}
          </motion.div>

          {/* Editorial Content */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 space-y-6"
          >
            {/* Desktop-only Title Block (Hidden on mobile to avoid duplication) */}
            <div className="hidden lg:block space-y-4">
              <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#1A201C] tracking-tight leading-tight">
                {title}
              </h2>

              <p className="text-slate-700 text-sm sm:text-base font-light leading-relaxed">
                {subtitle}
              </p>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm font-light leading-relaxed whitespace-pre-line">
              {description}
            </p>

            {/* Core Values checklist */}
            {highlights.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                {highlights.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#1F3A2E] shrink-0" />
                    <span className="text-xs font-semibold text-[#1A201C]">{item}</span>
                  </div>
                ))}
              </div>
            )}

            {ctaText && (
              <div className="pt-4">
                <a
                  href={ctaLink}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#1F3A2E] hover:bg-[#162a21] text-white text-xs font-semibold tracking-wide transition-all shadow-md"
                >
                  <span>{ctaText}</span>
                </a>
              </div>
            )}

          </motion.div>

        </div>

      </div>
    </section>
  );
}
