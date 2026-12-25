'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export interface AdminProfileData {
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  address: string;
  country: string;
  state: string;
  city: string;
  footerDescription?: string;
  footerSocialTitle?: string;
  footerSocialDescription?: string;
  profileImage: string;
  facebook: string;
  instagram: string;
  youtube: string;
  twitter: string;
}

export interface FaqItemData {
  _id?: string;
  question: string;
  answer: string;
  order: number;
  isActive: boolean;
}

export interface BannerData {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  link: string;
  isActive: boolean;
  order: number;
}

export interface AboutUsData {
  title?: string;
  subtitle?: string;
  description?: string;
  image?: string;
  /** Up to 4 photos for the /about page collage; `image` mirrors the first one. */
  images?: string[];
  badgeTitle?: string;
  badgeText?: string;
  highlights?: string[];
  ctaText?: string;
  ctaLink?: string;
  content: string;
}

export interface SiteSettingsData {
  // 1. Profile
  profile: AdminProfileData;

  // 2. About Us
  aboutUs: AboutUsData;

  // 3–6. Legal Policies
  termsAndConditions: string;
  privacyPolicy: string;
  refundPolicy: string;
  shippingPolicy: string;

  // 7. FAQ
  faq: FaqItemData[];

  // 8. Copyrights
  copyrightText: string;
  copyrightYear: number;

  // 9. Logos
  logoLight: string;
  logoDark: string;
  favicon: string;

  // 10. Banners
  banners: BannerData[];

  // 11. Site Setting (General & SEO)
  siteName: string;
  siteTagline: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  googleMapsLink: string;
  footerDescription?: string;
  footerSocialTitle?: string;
  footerSocialDescription?: string;
  social: {
    facebook: string;
    instagram: string;
    twitter: string;
    youtube: string;
  };
  // Operations & System Configuration (matching older website Site Setting)
  maintenanceMode: boolean;
  gstEnabled: boolean;
  igst: number;
  cgst: number;
  sgst: number;
  userLoginEnabled: boolean;
  paymentMode: string;
  reviewManagementEnabled: boolean;
  blogManagementEnabled: boolean;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  pageHeaders?: PageHeadersData;
  deliveryCharges?: DeliveryChargesConfig;
  currencies?: CurrencyConfigItem[];
  internationalShipping?: InternationalShippingConfig;
}

export interface DeliveryChargesConfig {
  enabled: boolean;
  gujaratCharge: number;
  outsideGujaratCharge: number;
  freeDeliveryThreshold: number;
  estimatedDeliveryGujarat: string;
  estimatedDeliveryOutsideGujarat: string;
}

export interface CurrencyConfigItem {
  code: string;
  symbol: string;
  name: string;
  exchangeRate: number; // 1 Foreign Unit = X INR (e.g. 85 for USD)
  isActive: boolean;
  isDefault?: boolean;
}

export interface InternationalShippingZone {
  id: string;
  name: string;
  countries: string[];
  deliveryCharge: number;
  freeDeliveryThreshold: number;
  isActive: boolean;
}

export interface InternationalShippingConfig {
  enabled: boolean;
  defaultCharge: number;
  defaultFreeThreshold: number;
  zones: InternationalShippingZone[];
}

export interface PageHeaderItem {
  title: string;
  subtitle: string;
}

export interface PageHeadersData {
  shop: PageHeaderItem;
  subCategories: PageHeaderItem;
  stories: PageHeaderItem;
  blog: PageHeaderItem;
  about: PageHeaderItem;
}

const DEFAULT_PROFILE: AdminProfileData = {
  adminName: 'admin',
  adminEmail: 'support@labdhiherbs.com',
  adminPhone: '+91 93283 49328',
  address: '40, Jay Ambe Society, Makkai Pool Rd, Adajan, Surat, Gujarat 395009',
  country: 'India',
  state: 'Gujarat',
  city: 'Surat',
  footerDescription:
    'Pure Ayurvedic medicines, face packs, hair oils, skincare lotions, and authentic herbal wellness handcrafted in Surat, Gujarat.',
  profileImage: '',
  facebook: 'https://www.facebook.com/Roopotkarsh-Vilepan-106128397412060/?ref=pages_you_manage',
  instagram: 'https://www.instagram.com/labdhiherbs/',
  youtube: '',
  twitter: '',
};

const DEFAULT_SETTINGS: SiteSettingsData = {
  profile: DEFAULT_PROFILE,
  aboutUs: {
    title: 'Rooted in Pure Botanical Wisdom',
    subtitle:
      'Labdhi Herbs was founded with a simple, uncompromising promise: to bring pure, unadulterated Ayurvedic wellness directly from mother nature to your daily care routine.',
    description:
      'We carefully source wild Jatamansi, Saffron, raw sandalwood, and fresh neem leaves to craft skin face packs, hair restoration oils, and joint-relieving remedies. Every formulation is free from artificial preservatives, harsh parabens, synthetic dyes & added chemicals.',
    image:
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=1000',
    badgeTitle: 'Surat Heritage',
    badgeText: 'Formulated at Surat, Gujarat with authentic Ayurvedic processes.',
    highlights: [
      '100% Organic Extracts',
      'Handcrafted Small Batches',
      'Zero Paraben & Sulfates',
      'Dermatologically Gentle',
    ],
    ctaText: 'Shop Authentic Products',
    ctaLink: '#products',
    content:
      '<p>Labdhi Herbs was founded in Surat with a commitment to pure, chemical-free herbal formulations rooted in genuine Gujarati Ayurvedic heritage. Every formulation is handcrafted using 100% botanical ingredients at peak potency.</p>',
  },
  termsAndConditions:
    '<h2>Terms &amp; Conditions</h2><p>Welcome to Labdhi Herbs. By accessing or using our website and purchasing our Ayurvedic formulations, you agree to comply with and be bound by our terms and conditions.</p><h3>Orders and Deliveries</h3><p>All herbal preparations are dispatched from Surat, Gujarat within 24 to 48 business hours with verified tracking.</p>',
  privacyPolicy:
    '<h2>Privacy Policy</h2><p>Your privacy is of utmost importance to us. Labdhi Herbs collects only essential customer information required to process and dispatch your orders safely. We never sell or share your personal data with third-party marketers.</p>',
  refundPolicy:
    '<h2>Refund &amp; Cancellation Policy</h2><p>We stand behind the authentic quality of every botanical remedy. If you receive a damaged, leaked, or incorrect product, notify us within 48 hours of delivery at support@labdhiherbs.com with photos for immediate resolution or replacement.</p>',
  shippingPolicy:
    '<h2>Shipping Policy</h2><p>Labdhi Herbs delivers across all pin codes in India. Orders are processed from our Surat laboratory. Typical delivery timelines range between 3 to 7 business days depending on location.</p>',
  faq: [
    {
      question: 'Are Labdhi Herbs products 100% chemical-free?',
      answer:
        'Yes, all our formulations are crafted exclusively with pure botanical extracts, essential oils, and traditional herbs without parabens, mineral oils, or synthetic fragrances.',
      order: 1,
      isActive: true,
    },
    {
      question: 'Where are the products manufactured and dispatched from?',
      answer:
        'Every product is freshly formulated and dispatched directly from our dedicated workshop located in Surat, Gujarat.',
      order: 2,
      isActive: true,
    },
    {
      question: 'How long does delivery take across India?',
      answer:
        'Orders are packed and dispatched within 24 hours. Delivery typically takes 3–5 working days for metros and 5–7 working days for other locations.',
      order: 3,
      isActive: true,
    },
  ],
  copyrightText: 'Copyright 2026 © Labdhi Herbs. All rights reserved.',
  copyrightYear: 2026,
  logoLight: '',
  logoDark: '',
  favicon: '',
  banners: [],
  siteName: 'Labdhi Herbs',
  siteTagline: 'Pure Ayurvedic Formulations',
  supportEmail: 'support@labdhiherbs.com',
  supportPhone: '+91 93283 49328',
  whatsappNumber: '+91 93283 49328',
  address: '40, Jay Ambe Society, Makkai Pool Rd, Adajan, Surat, Gujarat 395009',
  city: 'Surat',
  state: 'Gujarat',
  pincode: '395009',
  googleMapsLink: '',
  social: {
    facebook: 'https://www.facebook.com/Roopotkarsh-Vilepan-106128397412060/?ref=pages_you_manage',
    instagram: 'https://www.instagram.com/labdhiherbs/',
    youtube: '',
    twitter: '',
  },
  // Operations & System Configuration
  maintenanceMode: false,
  gstEnabled: true,
  igst: 18,
  cgst: 9,
  sgst: 9,
  userLoginEnabled: true,
  paymentMode: 'both',
  reviewManagementEnabled: true,
  blogManagementEnabled: true,
  metaTitle: 'Labdhi Herbs — Pure Ayurvedic & Herbal Wellness Formulations',
  metaDescription:
    '100% pure Ayurvedic formulations handcrafted in Surat, Gujarat. Chemical-free hair oils, face packs, and joint care remedies.',
  metaKeywords: 'Labdhi Herbs, Ayurvedic Hair Oil, Surat Gujarat, Herbal Face Pack',
  pageHeaders: {
    shop: {
      title: 'Explore Our Herbal Collection',
      subtitle:
        'Handcrafted with 100% pure botanical extracts from Surat, Gujarat. Free from artificial dyes, parabens, and harsh chemicals.',
    },
    subCategories: {
      title: 'Targeted Herbal Formulations',
      subtitle:
        'Explore specialized remedies crafted for your specific skin, scalp, and wellness needs.',
    },
    stories: {
      title: 'Customer Stories & Transformations',
      subtitle:
        'Discover authentic video journeys, customer before & after results, and verified experiences of pure Gujarati Ayurveda.',
    },
    blog: {
      title: 'Knowledge for a Healthier, More Natural Life',
      subtitle:
        'Explore time-tested Ayurvedic routines, botanical ingredient guides, and hair, skin, and joint care wisdom from our Surat herbalists.',
    },
    about: {
      title: 'Pure Herbal Wisdom Handcrafted in Surat',
      subtitle:
        'Discover our journey of restoring authentic Ayurvedic self-care with 100% chemical-free hair, skin, and joint care formulations.',
    },
  },
  deliveryCharges: {
    enabled: true,
    gujaratCharge: 50,
    outsideGujaratCharge: 100,
    freeDeliveryThreshold: 0,
    estimatedDeliveryGujarat: '2-3 business days',
    estimatedDeliveryOutsideGujarat: '4-7 business days',
  },
  currencies: [
    { code: 'INR', symbol: '₹', name: 'Indian Rupee', exchangeRate: 1, isActive: true, isDefault: true },
    { code: 'USD', symbol: '$', name: 'US Dollar', exchangeRate: 85, isActive: true, isDefault: false },
    { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', exchangeRate: 23, isActive: true, isDefault: false },
    { code: 'GBP', symbol: '£', name: 'British Pound', exchangeRate: 110, isActive: true, isDefault: false },
    { code: 'EUR', symbol: '€', name: 'Euro', exchangeRate: 92, isActive: true, isDefault: false },
    { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', exchangeRate: 62, isActive: true, isDefault: false },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', exchangeRate: 56, isActive: true, isDefault: false },
  ],
  internationalShipping: {
    enabled: true,
    defaultCharge: 2200,
    defaultFreeThreshold: 0,
    zones: [
      {
        id: 'middle-east',
        name: 'Middle East & Gulf',
        countries: ['United Arab Emirates', 'Saudi Arabia', 'Oman', 'Qatar', 'Kuwait', 'Bahrain'],
        deliveryCharge: 1200,
        freeDeliveryThreshold: 0,
        isActive: true,
      },
      {
        id: 'north-america',
        name: 'USA & Canada',
        countries: ['United States', 'Canada'],
        deliveryCharge: 1800,
        freeDeliveryThreshold: 0,
        isActive: true,
      },
      {
        id: 'europe-uk',
        name: 'UK & Europe',
        countries: ['United Kingdom', 'Germany', 'France', 'Italy', 'Spain', 'Netherlands', 'Switzerland'],
        deliveryCharge: 1600,
        freeDeliveryThreshold: 0,
        isActive: true,
      },
      {
        id: 'australasia',
        name: 'Australia & New Zealand',
        countries: ['Australia', 'New Zealand', 'Singapore'],
        deliveryCharge: 1700,
        freeDeliveryThreshold: 0,
        isActive: true,
      },
    ],
  },
};

interface SiteSettingsContextType {
  settings: SiteSettingsData;
  profile: AdminProfileData;
  loading: boolean;
  refetchSettings: () => Promise<void>;
}

const SiteSettingsContext = createContext<SiteSettingsContextType>({
  settings: DEFAULT_SETTINGS,
  profile: DEFAULT_PROFILE,
  loading: true,
  refetchSettings: async () => {},
});

const API = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000/api';

export function SiteSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettingsData>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch(`${API}/v1/site-settings`, {
        next: { revalidate: 120 },
      });
      const data = await res.json();
      if (data.success && data.data) {
        const d = data.data;
        const activePhone = d.supportPhone || d.profile?.adminPhone || DEFAULT_PROFILE.adminPhone;
        const activeEmail = d.supportEmail || d.profile?.adminEmail || DEFAULT_PROFILE.adminEmail;
        const activeAddress = d.address || d.profile?.address || DEFAULT_PROFILE.address;
        const activeCity = d.city || d.profile?.city || DEFAULT_PROFILE.city;
        const activeState = d.state || d.profile?.state || DEFAULT_PROFILE.state;
        const activeLogo = d.logoLight || d.logoDark || '';

        const mergedProfile: AdminProfileData = {
          ...DEFAULT_PROFILE,
          ...(d.profile || {}),
          adminEmail: activeEmail,
          adminPhone: activePhone,
          address: activeAddress,
          city: activeCity,
          state: activeState,
          country: d.profile?.country || 'India',
          facebook: d.social?.facebook || d.profile?.facebook || DEFAULT_PROFILE.facebook,
          instagram: d.social?.instagram || d.profile?.instagram || DEFAULT_PROFILE.instagram,
          youtube: d.social?.youtube || d.profile?.youtube || '',
          twitter: d.social?.twitter || d.profile?.twitter || '',
        };

        const finalSettings = {
          ...DEFAULT_SETTINGS,
          ...d,
          supportPhone: activePhone,
          supportEmail: activeEmail,
          whatsappNumber: d.whatsappNumber || activePhone,
          address: activeAddress,
          city: activeCity,
          state: activeState,
          logoLight: activeLogo,
          logoDark: activeLogo,
          aboutUs: {
            ...DEFAULT_SETTINGS.aboutUs,
            ...(d.aboutUs || {}),
            highlights:
              Array.isArray(d.aboutUs?.highlights) && d.aboutUs.highlights.length > 0
                ? d.aboutUs.highlights
                : DEFAULT_SETTINGS.aboutUs.highlights,
            content: d.aboutUs?.content || DEFAULT_SETTINGS.aboutUs.content,
          },
          termsAndConditions: d.termsAndConditions || DEFAULT_SETTINGS.termsAndConditions,
          privacyPolicy: d.privacyPolicy || DEFAULT_SETTINGS.privacyPolicy,
          refundPolicy: d.refundPolicy || DEFAULT_SETTINGS.refundPolicy,
          shippingPolicy: d.shippingPolicy || DEFAULT_SETTINGS.shippingPolicy,
          faq: Array.isArray(d.faq) && d.faq.length > 0 ? d.faq : DEFAULT_SETTINGS.faq,
          banners: Array.isArray(d.banners) ? d.banners : [],
          copyrightText: d.copyrightText || DEFAULT_SETTINGS.copyrightText,
          profile: mergedProfile,
          pageHeaders: {
            shop: { ...DEFAULT_SETTINGS.pageHeaders!.shop, ...(d.pageHeaders?.shop || {}) },
            subCategories: { ...DEFAULT_SETTINGS.pageHeaders!.subCategories, ...(d.pageHeaders?.subCategories || {}) },
            stories: { ...DEFAULT_SETTINGS.pageHeaders!.stories, ...(d.pageHeaders?.stories || {}) },
            blog: { ...DEFAULT_SETTINGS.pageHeaders!.blog, ...(d.pageHeaders?.blog || {}) },
            about: { ...DEFAULT_SETTINGS.pageHeaders!.about, ...(d.pageHeaders?.about || {}) },
          },
          deliveryCharges: {
            ...DEFAULT_SETTINGS.deliveryCharges!,
            ...(d.deliveryCharges || {}),
          },
          currencies: Array.isArray(d.currencies) && d.currencies.length > 0 ? d.currencies : DEFAULT_SETTINGS.currencies,
          internationalShipping: d.internationalShipping ? {
            ...DEFAULT_SETTINGS.internationalShipping!,
            ...d.internationalShipping,
            zones: Array.isArray(d.internationalShipping.zones) ? d.internationalShipping.zones : DEFAULT_SETTINGS.internationalShipping!.zones,
          } : DEFAULT_SETTINGS.internationalShipping,
        };

        setSettings(finalSettings);
        try {
          if (typeof window !== 'undefined') {
            localStorage.setItem('labdhi_cached_site_settings', JSON.stringify(finalSettings));
          }
        } catch (_) {}
      }
    } catch (_) {
      // Offline fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Instant hydration from cache to prevent layout shift
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('labdhi_cached_site_settings');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === 'object') {
            setSettings(parsed);
            setLoading(false);
          }
        }
      }
    } catch (_) {}

    fetchSettings();

    const handleUpdate = () => {
      fetchSettings();
    };
    window.addEventListener('site-settings-updated', handleUpdate);
    return () => window.removeEventListener('site-settings-updated', handleUpdate);
  }, [fetchSettings]);

  return (
    <SiteSettingsContext.Provider
      value={{
        settings,
        profile: settings.profile,
        loading,
        refetchSettings: fetchSettings,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
