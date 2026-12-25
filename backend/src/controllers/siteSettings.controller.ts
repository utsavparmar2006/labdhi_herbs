import { Request, Response } from 'express';
import SiteSettings from '../models/SiteSettings.model.js';
import { verifyAndSendTestEmail } from '../utils/mailer.js';
import { cache, CACHE_KEYS } from '../utils/cache.js';

// Helper to invalidate cached site settings whenever any admin updates them
const invalidateSiteSettingsCache = () => {
  cache.del(CACHE_KEYS.SITE_SETTINGS);
};

/**
 * Get site settings (creates default if none exists) - Cached in RAM for ultra-fast response
 */
export const getSiteSettings = async (req: Request, res: Response) => {
  try {
    const cached = cache.get(CACHE_KEYS.SITE_SETTINGS);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      return res.status(200).json({ success: true, data: cached });
    }

    let settings: any = await SiteSettings.findOne().lean();
    if (!settings) {
      settings = await SiteSettings.create({});
      settings = (settings as any).toObject ? (settings as any).toObject() : settings;
    }

    cache.set(CACHE_KEYS.SITE_SETTINGS, settings, 600); // 10 minutes cache
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.status(200).json({ success: true, data: settings });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Update full site settings (admin only)
 */
export const updateSiteSettings = async (req: Request, res: Response) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) {
      settings = await SiteSettings.create(req.body);
    } else {
      Object.assign(settings, req.body);
      await settings.save();
    }
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'Site settings updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update profile section
 */
export const updateProfile = async (req: Request, res: Response) => {
  try {
    const profileData = req.body;
    const updateObj: any = { profile: profileData };

    // Sync corresponding top-level site fields for convenience
    if (profileData.adminPhone) {
      updateObj.supportPhone = profileData.adminPhone;
    }
    if (profileData.adminEmail) {
      updateObj.supportEmail = profileData.adminEmail;
    }
    if (profileData.address) {
      updateObj.address = profileData.address;
    }
    if (profileData.city) {
      updateObj.city = profileData.city;
    }
    if (profileData.state) {
      updateObj.state = profileData.state;
    }
    if (profileData.footerDescription !== undefined) {
      updateObj.footerDescription = profileData.footerDescription;
    }
    if (profileData.whatsappNumber !== undefined) {
      updateObj.whatsappNumber = profileData.whatsappNumber;
    }
    if (profileData.footerSocialTitle !== undefined) {
      updateObj.footerSocialTitle = profileData.footerSocialTitle;
    }
    if (profileData.footerSocialDescription !== undefined) {
      updateObj.footerSocialDescription = profileData.footerSocialDescription;
    }
    if (profileData.facebook || profileData.instagram || profileData.youtube || profileData.twitter) {
      updateObj.social = {
        facebook: profileData.facebook || '',
        instagram: profileData.instagram || '',
        youtube: profileData.youtube || '',
        twitter: profileData.twitter || '',
      };
    }

    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: updateObj },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'Profile updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update About Us content
 */
export const updateAboutUs = async (req: Request, res: Response) => {
  try {
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { aboutUs: req.body } },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'About Us updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update a legal policy section
 */
export const updateLegalPolicy = async (req: Request, res: Response) => {
  const { section } = req.params; // e.g. 'termsAndConditions', 'privacyPolicy', etc.
  const validSections = ['termsAndConditions', 'privacyPolicy', 'refundPolicy', 'shippingPolicy'];
  if (!validSections.includes(section)) {
    return res.status(400).json({ success: false, message: 'Invalid section name' });
  }
  try {
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { [section]: req.body.content } },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: `${section} updated successfully`, data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update FAQ list
 */
export const updateFaq = async (req: Request, res: Response) => {
  try {
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { faq: req.body } },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'FAQ updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update copyright
 */
export const updateCopyright = async (req: Request, res: Response) => {
  try {
    const { copyrightText, copyrightYear } = req.body;
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { copyrightText, copyrightYear } },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'Copyright updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update logos & favicon
 */
export const updateLogos = async (req: Request, res: Response) => {
  try {
    const { logoLight, logoDark, favicon } = req.body;
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { logoLight, logoDark, favicon } },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'Logos updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update banners list
 */
export const updateBanners = async (req: Request, res: Response) => {
  try {
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { banners: req.body } },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'Banners updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update general site settings
 */
export const updateGeneralSettings = async (req: Request, res: Response) => {
  try {
    const {
      siteName,
      siteTagline,
      supportEmail,
      supportPhone,
      whatsappNumber,
      address,
      city,
      state,
      pincode,
      googleMapsLink,
      social,
      metaTitle,
      metaDescription,
      metaKeywords,
      maintenanceMode,
      gstEnabled,
      igst,
      cgst,
      sgst,
      userLoginEnabled,
      paymentMode,
      reviewManagementEnabled,
      blogManagementEnabled,
      footerSocialTitle,
      footerSocialDescription,
    } = req.body;

    const updateData: any = {
      siteName,
      siteTagline,
      ...(footerSocialTitle !== undefined ? { footerSocialTitle } : {}),
      ...(footerSocialDescription !== undefined ? { footerSocialDescription } : {}),
      supportEmail,
      supportPhone,
      whatsappNumber,
      address,
      city,
      state,
      pincode,
      googleMapsLink,
      social,
      metaTitle,
      metaDescription,
      metaKeywords,
    };

    if (maintenanceMode !== undefined) updateData.maintenanceMode = maintenanceMode;
    if (gstEnabled !== undefined) updateData.gstEnabled = gstEnabled;
    if (igst !== undefined) updateData.igst = Number(igst);
    if (cgst !== undefined) updateData.cgst = Number(cgst);
    if (sgst !== undefined) updateData.sgst = Number(sgst);
    if (userLoginEnabled !== undefined) updateData.userLoginEnabled = userLoginEnabled;
    if (paymentMode !== undefined) updateData.paymentMode = paymentMode;
    if (reviewManagementEnabled !== undefined) updateData.reviewManagementEnabled = reviewManagementEnabled;
    if (blogManagementEnabled !== undefined) updateData.blogManagementEnabled = blogManagementEnabled;

    // Two-way sync with profile fields for full consistency across all components
    if (supportPhone) updateData['profile.adminPhone'] = supportPhone;
    if (supportEmail) updateData['profile.adminEmail'] = supportEmail;
    if (address) updateData['profile.address'] = address;
    if (city) updateData['profile.city'] = city;
    if (state) updateData['profile.state'] = state;
    if (social) {
      if (social.facebook !== undefined) updateData['profile.facebook'] = social.facebook;
      if (social.instagram !== undefined) updateData['profile.instagram'] = social.instagram;
      if (social.youtube !== undefined) updateData['profile.youtube'] = social.youtube;
      if (social.twitter !== undefined) updateData['profile.twitter'] = social.twitter;
    }

    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: updateData },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({ success: true, message: 'Site settings updated successfully', data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update Page Headers & Banners configuration
 */
export const updatePageHeaders = async (req: Request, res: Response) => {
  try {
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { pageHeaders: req.body } },
      { new: true, upsert: true }
    );
    invalidateSiteSettingsCache();
    res.status(200).json({
      success: true,
      message: 'Page headers updated successfully',
      data: settings.pageHeaders,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update SMTP / Sender Email settings
 */
export const updateSmtpConfig = async (req: Request, res: Response) => {
  try {
    const {
      senderEmail,
      senderName,
      smtpHost,
      smtpPort,
      smtpUser,
      smtpPass,
      enableOrderEmails,
    } = req.body;

    const settings = await SiteSettings.findOneAndUpdate(
      {},
      {
        $set: {
          'smtpConfig.senderEmail': senderEmail,
          'smtpConfig.senderName': senderName,
          'smtpConfig.smtpHost': smtpHost || 'smtp.gmail.com',
          'smtpConfig.smtpPort': Number(smtpPort) || 587,
          'smtpConfig.smtpUser': smtpUser,
          'smtpConfig.smtpPass': smtpPass,
          'smtpConfig.enableOrderEmails': enableOrderEmails !== false,
        },
      },
      { new: true, upsert: true }
    );

    invalidateSiteSettingsCache();
    res.status(200).json({
      success: true,
      message: 'Email & SMTP settings saved successfully',
      data: settings.smtpConfig,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update Delivery Charges (Gujarat vs Outside Gujarat)
 */
export const updateDeliveryCharges = async (req: Request, res: Response) => {
  try {
    const {
      enabled,
      gujaratCharge,
      outsideGujaratCharge,
      freeDeliveryThreshold,
      estimatedDeliveryGujarat,
      estimatedDeliveryOutsideGujarat,
    } = req.body;

    const settings = await SiteSettings.findOneAndUpdate(
      {},
      {
        $set: {
          'deliveryCharges.enabled': enabled !== false,
          'deliveryCharges.gujaratCharge': Math.max(0, Number(gujaratCharge) || 0),
          'deliveryCharges.outsideGujaratCharge': Math.max(0, Number(outsideGujaratCharge) || 0),
          'deliveryCharges.freeDeliveryThreshold': Math.max(0, Number(freeDeliveryThreshold) || 0),
          'deliveryCharges.estimatedDeliveryGujarat': (estimatedDeliveryGujarat || '2-3 business days').trim(),
          'deliveryCharges.estimatedDeliveryOutsideGujarat': (estimatedDeliveryOutsideGujarat || '4-7 business days').trim(),
        },
      },
      { new: true, upsert: true }
    );

    invalidateSiteSettingsCache();
    res.status(200).json({
      success: true,
      message: 'Delivery charges updated successfully',
      data: settings.deliveryCharges,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update Currencies and conversion rates
 */
export const updateCurrencies = async (req: Request, res: Response) => {
  try {
    const { currencies } = req.body;
    if (!Array.isArray(currencies)) {
      return res.status(400).json({ success: false, message: 'Currencies must be an array' });
    }

    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set: { currencies } },
      { new: true, upsert: true }
    );

    invalidateSiteSettingsCache();
    res.status(200).json({
      success: true,
      message: 'Currency settings saved successfully',
      data: settings.currencies,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Update International Shipping Configuration & Zones
 */
export const updateInternationalShipping = async (req: Request, res: Response) => {
  try {
    const { enabled, defaultCharge, defaultFreeThreshold, zones } = req.body;

    const settings = await SiteSettings.findOneAndUpdate(
      {},
      {
        $set: {
          'internationalShipping.enabled': enabled !== false,
          'internationalShipping.defaultCharge': Math.max(0, Number(defaultCharge) || 0),
          'internationalShipping.defaultFreeThreshold': Math.max(0, Number(defaultFreeThreshold) || 0),
          'internationalShipping.zones': Array.isArray(zones) ? zones : [],
        },
      },
      { new: true, upsert: true }
    );

    invalidateSiteSettingsCache();
    res.status(200).json({
      success: true,
      message: 'International shipping zones saved successfully',
      data: settings.internationalShipping,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};



/**
 * Send test SMTP email from admin panel
 */
export const sendTestSmtpEmail = async (req: Request, res: Response) => {
  try {
    const { toEmail, smtpConfig } = req.body;
    const settings = await SiteSettings.findOne();
    const activeConfig = smtpConfig || settings?.smtpConfig || {};

    const targetEmail = toEmail || activeConfig.senderEmail || settings?.profile?.adminEmail || 'support@labdhiherbs.com';

    const result = await verifyAndSendTestEmail(targetEmail, {
      host: activeConfig.smtpHost || 'smtp.gmail.com',
      port: Number(activeConfig.smtpPort) || 587,
      user: activeConfig.smtpUser,
      pass: activeConfig.smtpPass,
      senderName: activeConfig.senderName || 'Labdhi Herbs',
    });

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Seed initial site settings if not present
 */
export const seedSiteSettings = async () => {
  try {
    const existing = await SiteSettings.findOne();
    if (!existing) {
      await SiteSettings.create({});
      console.log('✅ Default site settings seeded');
    }
  } catch (error) {
    console.error('❌ Error seeding site settings:', error);
  }
};
