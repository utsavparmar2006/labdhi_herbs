import mongoose, { Document, Schema } from 'mongoose';

export interface ISiteSettings extends Document {
  // Profile Section (matching older website profile module)
  profile: {
    adminName: string;
    adminEmail: string;
    adminPhone: string;
    address: string;
    country: string;
    state: string;
    city: string;
    footerDescription?: string;
    profileImage: string;
    facebook: string;
    instagram: string;
    youtube: string;
    twitter: string;
  };
  footerDescription?: string;
  footerSocialTitle?: string;
  footerSocialDescription?: string;
  // About Us
  aboutUs: {
    title?: string;
    subtitle?: string;
    description?: string;
    image?: string;
    images?: string[];
    badgeTitle?: string;
    badgeText?: string;
    highlights?: string[];
    ctaText?: string;
    ctaLink?: string;
    content: string;
  };
  // Legal & Policy Content (rich text)
  termsAndConditions: string;
  privacyPolicy: string;
  refundPolicy: string;
  shippingPolicy: string;
  // FAQ
  faq: {
    question: string;
    answer: string;
    order: number;
    isActive: boolean;
  }[];
  // Copyright
  copyrightText: string;
  copyrightYear: number;
  // Logo
  logoLight: string;    // light background logo URL
  logoDark: string;     // dark background logo URL
  favicon: string;
  // Banners
  banners: {
    id: string;
    title: string;
    subtitle: string;
    image: string;
    link: string;
    isActive: boolean;
    order: number;
  }[];
  // Site Settings (General)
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
  // Social Media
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
  // SEO defaults
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  // Newsletter & Lead Auto-responder Configuration
  newsletterConfig?: {
    adminNotificationEmail: string;
    adminWhatsAppNumber: string;
    defaultCouponCode: string;
    welcomeEmailSubject: string;
    welcomeEmailBody: string;
    whatsappMessageTemplate: string;
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    smtpSenderName: string;
    autoSendEmail: boolean;
    autoSendWhatsApp: boolean;
    notifyAdmin: boolean;
    whatsappGatewayProvider?: string;
    whatsappApiUrl?: string;
    whatsappApiKey?: string;
    whatsappInstanceId?: string;
  };
  pageHeaders?: {
    shop: { title: string; subtitle: string };
    subCategories: { title: string; subtitle: string };
    stories: { title: string; subtitle: string };
    blog: { title: string; subtitle: string };
    about: { title: string; subtitle: string };
  };
  smtpConfig?: {
    senderEmail: string;
    senderName: string;
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    enableOrderEmails: boolean;
  };
  deliveryCharges?: {
    enabled: boolean;
    gujaratCharge: number;
    outsideGujaratCharge: number;
    freeDeliveryThreshold: number;
    estimatedDeliveryGujarat: string;
    estimatedDeliveryOutsideGujarat: string;
  };
  currencies?: Array<{
    code: string;
    symbol: string;
    name: string;
    exchangeRate: number;
    isActive: boolean;
    isDefault?: boolean;
  }>;
  internationalShipping?: {
    enabled: boolean;
    defaultCharge: number;
    defaultFreeThreshold: number;
    zones: Array<{
      id: string;
      name: string;
      countries: string[];
      deliveryCharge: number;
      freeDeliveryThreshold: number;
      isActive: boolean;
    }>;
  };
  updatedAt: Date;
  createdAt: Date;
}

const SiteSettingsSchema: Schema = new Schema(
  {
    profile: {
      adminName: { type: String, default: 'admin' },
      adminEmail: { type: String, default: 'support@labdhiherbs.com' },
      adminPhone: { type: String, default: '+91 93283 49328' },
      address: {
        type: String,
        default: '40, Jay Ambe Society, Makkai Pool Rd, Adajan, Surat, Gujarat 395009',
      },
      country: { type: String, default: 'India' },
      state: { type: String, default: 'Gujarat' },
      city: { type: String, default: 'Surat' },
    footerDescription: {
      type: String,
      default:
        'Pure Ayurvedic medicines, face packs, hair oils, skincare lotions, and authentic herbal wellness handcrafted in Surat, Gujarat.',
    },
    footerSocialTitle: {
      type: String,
      default: 'Follow Our Journey',
    },
    footerSocialDescription: {
      type: String,
      default:
        'Connect with us for daily botanical wellness insights, customer transformations, and herbal remedies.',
    },
      profileImage: { type: String, default: '' },
      facebook: {
        type: String,
        default: 'https://www.facebook.com/Roopotkarsh-Vilepan-106128397412060/?ref=pages_you_manage',
      },
      instagram: {
        type: String,
        default: 'https://www.instagram.com/labdhiherbs/',
      },
      youtube: { type: String, default: '' },
      twitter: { type: String, default: '' },
    },
    aboutUs: {
      title: {
        type: String,
        default: 'Rooted in Pure Botanical Wisdom',
      },
      subtitle: {
        type: String,
        default:
          'Labdhi Herbs was founded with a simple, uncompromising promise: to bring pure, unadulterated Ayurvedic wellness directly from mother nature to your daily care routine.',
      },
      description: {
        type: String,
        default:
          'We carefully source wild Jatamansi, Saffron, raw sandalwood, and fresh neem leaves to craft skin face packs, hair restoration oils, and joint-relieving remedies. Every formulation is free from artificial preservatives, harsh parabens, synthetic dyes & added chemicals.',
      },
      image: {
        type: String,
        default:
          'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=1000',
      },
      images: {
        type: [String],
        default: [],
      },
      badgeTitle: {
        type: String,
        default: 'Surat Heritage',
      },
      badgeText: {
        type: String,
        default: 'Formulated at Surat, Gujarat with authentic Ayurvedic processes.',
      },
      highlights: {
        type: [String],
        default: [
          '100% Organic Extracts',
          'Handcrafted Small Batches',
          'Zero Paraben & Sulfates',
          'Dermatologically Gentle',
        ],
      },
      ctaText: {
        type: String,
        default: 'Shop Authentic Products',
      },
      ctaLink: {
        type: String,
        default: '#products',
      },
      content: {
        type: String,
        default:
          'Labdhi Herbs is a Surat-based Ayurvedic brand crafting 100% chemical-free hair, skin, and joint care formulations using time-tested botanical ingredients.',
      },
    },
    termsAndConditions: {
      type: String,
      default:
        '<h2>Terms and Conditions</h2><p>Welcome to Labdhi Herbs. By accessing our website and purchasing our products, you agree to the following terms...</p>',
    },
    privacyPolicy: {
      type: String,
      default:
        '<h2>Privacy Policy</h2><p>At Labdhi Herbs, we are committed to protecting your personal information. This Privacy Policy explains how we collect, use, and safeguard your data...</p>',
    },
    refundPolicy: {
      type: String,
      default:
        '<h2>Refund Policy</h2><p>We want you to be completely satisfied with your purchase. If you are not satisfied, we offer a hassle-free return and refund process...</p>',
    },
    shippingPolicy: {
      type: String,
      default:
        '<h2>Shipping Policy</h2><p>We dispatch all orders within 1–2 business days from our Surat workshop. Standard delivery takes 5–7 business days across India...</p>',
    },
    faq: {
      type: [
        {
          question: { type: String, required: true },
          answer: { type: String, required: true },
          order: { type: Number, default: 0 },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [
        {
          question: 'Are Labdhi Herbs products 100% natural?',
          answer: 'Yes, all our products are crafted from 100% natural botanical extracts with no artificial chemicals, parabens, or synthetic additives.',
          order: 1,
          isActive: true,
        },
        {
          question: 'How long does shipping take?',
          answer: 'We dispatch all orders within 1–2 business days. Standard delivery typically takes 5–7 business days across India.',
          order: 2,
          isActive: true,
        },
        {
          question: 'Can I return or exchange a product?',
          answer: 'Yes, we offer a 7-day return policy for damaged or incorrect items. Please contact our support team with your order details.',
          order: 3,
          isActive: true,
        },
        {
          question: 'Are the products suitable for sensitive skin?',
          answer: 'Our formulations are gentle and designed for all skin types including sensitive skin. We recommend doing a patch test before first use.',
          order: 4,
          isActive: true,
        },
      ],
    },
    copyrightText: { type: String, default: '© 2025 Labdhi Herbs. All rights reserved.' },
    copyrightYear: { type: Number, default: 2025 },
    logoLight: { type: String, default: '/uploads/logo/Main-logo-531.jpg' },
    logoDark: { type: String, default: '/uploads/logo/Main-logo-531.jpg' },
    favicon: { type: String, default: '/favicon.ico' },
    banners: {
      type: [
        {
          id: { type: String, default: () => Math.random().toString(36).substr(2, 9) },
          title: { type: String, required: true },
          subtitle: { type: String, default: '' },
          image: { type: String, required: true },
          link: { type: String, default: '/shop' },
          isActive: { type: Boolean, default: true },
          order: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    siteName: { type: String, default: 'Labdhi Herbs' },
    siteTagline: { type: String, default: 'Pure Ayurvedic Formulations from Surat, Gujarat' },
    supportEmail: { type: String, default: 'support@labdhiherbs.com' },
    supportPhone: { type: String, default: '+91 93283 49328' },
    whatsappNumber: { type: String, default: '+919328349328' },
    address: { type: String, default: 'Labdhi Herbs Workshop, Surat' },
    city: { type: String, default: 'Surat' },
    state: { type: String, default: 'Gujarat' },
    pincode: { type: String, default: '395001' },
    googleMapsLink: { type: String, default: '' },
    social: {
      facebook: { type: String, default: '' },
      instagram: { type: String, default: '' },
      twitter: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    // Operations & System Configuration
    maintenanceMode: { type: Boolean, default: false },
    gstEnabled: { type: Boolean, default: true },
    igst: { type: Number, default: 18 },
    cgst: { type: Number, default: 9 },
    sgst: { type: Number, default: 9 },
    userLoginEnabled: { type: Boolean, default: true },
    paymentMode: { type: String, default: 'both' },
    reviewManagementEnabled: { type: Boolean, default: true },
    blogManagementEnabled: { type: Boolean, default: true },
    metaTitle: { type: String, default: 'Labdhi Herbs – Pure Ayurvedic Formulations from Surat' },
    metaDescription: {
      type: String,
      default:
        'Discover Labdhi Herbs – 100% natural hair, skin, and joint care formulations handcrafted in Surat, Gujarat with pure botanical extracts.',
    },
    metaKeywords: {
      type: String,
      default: 'Ayurvedic herbs, herbal products, natural skincare, hair care, joint care, Surat, Gujarat',
    },
    newsletterConfig: {
      adminNotificationEmail: { type: String, default: 'support@labdhiherbs.com' },
      adminWhatsAppNumber: { type: String, default: '+919328349328' },
      defaultCouponCode: { type: String, default: 'WELCOME10' },
      welcomeEmailSubject: {
        type: String,
        default: '🌿 Welcome to Labdhi Herbs, {name}! Your 10% Discount Code: {couponCode}',
      },
      welcomeEmailBody: {
        type: String,
        default:
          'Namaste {name} ji,\n\nWelcome to the Labdhi Herbs family! We are truly delighted to have you join our Ayurvedic wellness community.\n\nWe handcraft 100% natural, chemical-free herbal formulations for hair, skin, and joint care rooted in authentic Gujarati botanical wisdom.\n\n🎁 Here is your exclusive 10% OFF discount coupon for your first order:\nCoupon Code: {couponCode}\n\nUse this code at checkout to get an extra 10% discount on all formulations!\nShop botanical formulations: https://labdhiherbs.com/shop\n\nIf you need any guidance or have wellness questions, reply directly to this email or contact us at {adminPhone}.\n\nWarm regards,\nTeam Labdhi Herbs\nSurat, Gujarat',
      },
      whatsappMessageTemplate: {
        type: String,
        default:
          '🌿 *Namaste {name} ji!*\n\nWelcome to the *Labdhi Herbs* family! We are truly delighted to have you with us.\n\n🎁 As a welcome gift, here is your exclusive *10% OFF* discount coupon for your first order:\n👉 Voucher Code: *{couponCode}*\n\n✨ Handcrafted 100% natural Ayurvedic care direct from Surat, Gujarat.\n🛍️ Shop now: https://labdhiherbs.com/shop\n\nIf you need any guidance selecting the right formulation for your hair, skin, or joints, feel free to reply right here!\n\n_— Team Labdhi Herbs_',
      },
      smtpHost: { type: String, default: '' },
      smtpPort: { type: Number, default: 587 },
      smtpUser: { type: String, default: '' },
      smtpPass: { type: String, default: '' },
      smtpSenderName: { type: String, default: 'Labdhi Herbs' },
      autoSendEmail: { type: Boolean, default: true },
      autoSendWhatsApp: { type: Boolean, default: true },
      notifyAdmin: { type: Boolean, default: true },
      whatsappGatewayProvider: { type: String, default: 'none' },
      whatsappApiUrl: { type: String, default: '' },
      whatsappApiKey: { type: String, default: '' },
      whatsappInstanceId: { type: String, default: '' },
    },
    pageHeaders: {
      shop: {
        title: { type: String, default: 'Explore Our Herbal Collection' },
        subtitle: {
          type: String,
          default:
            'Handcrafted with 100% pure botanical extracts from Surat, Gujarat. Free from artificial dyes, parabens, and harsh chemicals.',
        },
      },
      subCategories: {
        title: { type: String, default: 'Targeted Herbal Formulations' },
        subtitle: {
          type: String,
          default:
            'Explore specialized remedies crafted for your specific skin, scalp, and wellness needs.',
        },
      },
      stories: {
        title: { type: String, default: 'Customer Stories & Transformations' },
        subtitle: {
          type: String,
          default:
            'Discover authentic video journeys, customer before & after results, and verified experiences of pure Gujarati Ayurveda.',
        },
      },
      blog: {
        title: { type: String, default: 'Knowledge for a Healthier, More Natural Life' },
        subtitle: {
          type: String,
          default:
            'Explore time-tested Ayurvedic routines, botanical ingredient guides, and hair, skin, and joint care wisdom from our Surat herbalists.',
        },
      },
      about: {
        title: { type: String, default: 'Pure Herbal Wisdom Handcrafted in Surat' },
        subtitle: {
          type: String,
          default:
            'Discover our journey of restoring authentic Ayurvedic self-care with 100% chemical-free hair, skin, and joint care formulations.',
        },
      },
    },
    smtpConfig: {
      senderEmail: { type: String, default: 'support@labdhiherbs.com' },
      senderName: { type: String, default: 'Labdhi Herbs Authentic Ayurveda' },
      smtpHost: { type: String, default: 'smtp.gmail.com' },
      smtpPort: { type: Number, default: 587 },
      smtpUser: { type: String, default: '' },
      smtpPass: { type: String, default: '' },
      enableOrderEmails: { type: Boolean, default: true },
    },
    deliveryCharges: {
      enabled: { type: Boolean, default: true },
      gujaratCharge: { type: Number, default: 50, min: 0 },
      outsideGujaratCharge: { type: Number, default: 100, min: 0 },
      freeDeliveryThreshold: { type: Number, default: 0, min: 0 },
      estimatedDeliveryGujarat: { type: String, default: '2-3 business days' },
      estimatedDeliveryOutsideGujarat: { type: String, default: '4-7 business days' },
    },
    currencies: {
      type: [
        {
          code: { type: String, required: true },
          symbol: { type: String, required: true },
          name: { type: String, required: true },
          exchangeRate: { type: Number, required: true, min: 0.001 },
          isActive: { type: Boolean, default: true },
          isDefault: { type: Boolean, default: false },
        },
      ],
      default: [
        { code: 'INR', symbol: '₹', name: 'Indian Rupee', exchangeRate: 1, isActive: true, isDefault: true },
        { code: 'USD', symbol: '$', name: 'US Dollar', exchangeRate: 85, isActive: true, isDefault: false },
        { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', exchangeRate: 23, isActive: true, isDefault: false },
        { code: 'GBP', symbol: '£', name: 'British Pound', exchangeRate: 110, isActive: true, isDefault: false },
        { code: 'EUR', symbol: '€', name: 'Euro', exchangeRate: 92, isActive: true, isDefault: false },
        { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', exchangeRate: 62, isActive: true, isDefault: false },
        { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', exchangeRate: 56, isActive: true, isDefault: false },
      ],
    },
    internationalShipping: {
      enabled: { type: Boolean, default: true },
      defaultCharge: { type: Number, default: 2200, min: 0 },
      defaultFreeThreshold: { type: Number, default: 0, min: 0 },
      zones: {
        type: [
          {
            id: { type: String, required: true },
            name: { type: String, required: true },
            countries: { type: [String], default: [] },
            deliveryCharge: { type: Number, default: 1500, min: 0 },
            freeDeliveryThreshold: { type: Number, default: 0, min: 0 },
            isActive: { type: Boolean, default: true },
          },
        ],
        default: [
          {
            id: 'gulf',
            name: 'Middle East & Gulf',
            countries: ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait', 'Bahrain'],
            deliveryCharge: 1200,
            freeDeliveryThreshold: 12000,
            isActive: true,
          },
          {
            id: 'na',
            name: 'North America (USA & Canada)',
            countries: ['United States', 'Canada'],
            deliveryCharge: 1800,
            freeDeliveryThreshold: 15000,
            isActive: true,
          },
          {
            id: 'europe_uk',
            name: 'Europe & United Kingdom',
            countries: ['United Kingdom', 'Germany', 'France', 'Italy', 'Spain', 'Netherlands', 'Switzerland', 'Ireland', 'Belgium', 'Austria', 'Sweden'],
            deliveryCharge: 1600,
            freeDeliveryThreshold: 14000,
            isActive: true,
          },
          {
            id: 'apac',
            name: 'Asia-Pacific & Australia',
            countries: ['Australia', 'New Zealand', 'Singapore', 'Malaysia', 'Japan'],
            deliveryCharge: 1500,
            freeDeliveryThreshold: 14000,
            isActive: true,
          },
        ],
      },
    },
  },
  {
    timestamps: true,
  }
);

const SiteSettings = mongoose.model<ISiteSettings>('SiteSettings', SiteSettingsSchema);
export default SiteSettings;
