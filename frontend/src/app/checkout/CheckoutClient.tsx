'use client';

import React, { useState, useEffect, useId } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '../../context/CartContext';
import {
  createOrder,
  getCoupons,
  validateCoupon as apiValidateCoupon,
  getRazorpayKeyId,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from '../../services/api';
import { loadRazorpayScript } from '../../utils/loadRazorpay';
import OriginalTransparentLogo from '../../components/OriginalTransparentLogo';
import AuthModal from '../../components/AuthModal';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useToast } from '../../context/ToastContext';
import { GLOBAL_COUNTRIES, COUNTRIES_BY_NAME, CountryInfo } from '../../utils/geoCurrency';
import {
  ShieldCheck,
  Truck,
  Globe,
  CheckCircle2,
  Lock,
  ArrowRight,
  ShoppingBag,
  Tag,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  Building,
  CreditCard,
  Banknote,
  QrCode,
  AlertCircle,
  X,
  ChevronRight,
  UserCheck,
  LogIn,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import OptimizedImage from '../../components/OptimizedImage';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Delhi NCR',
  'Chandigarh',
];

const AVAILABLE_COUPONS = [
  { code: 'HERBAL10', desc: '10% OFF on entire order', type: 'percent', value: 10, min: 0 },
  { code: 'WELCOME50', desc: '₹50 FLAT OFF on orders above ₹299', type: 'flat', value: 50, min: 299 },
  { code: 'AYURVEDA15', desc: '15% OFF on orders above ₹499', type: 'percent', value: 15, min: 499 },
];

export default function CheckoutClient() {
  const router = useRouter();
  const { items, totalAmount, clearCart } = useCart();
  const { settings, profile } = useSiteSettings();
  const {
    currentCurrency,
    formatPrice,
    customerCountry: detectedCountry,
    setCustomerCountry,
  } = useCurrency();
  const supportPhone = settings.supportPhone || profile.adminPhone || '+91 93283 49328';

  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    landmark: '',
    city: 'Surat',
    state: 'Gujarat',
    country: 'India',
    pincode: '',
    notes: '',
  });

  // Auth & Customer Account State (Real e-commerce mandatory login)
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'online'>('cod');
  const [onlineType, setOnlineType] = useState<'upi' | 'card' | 'netbanking'>('upi');

  // Dynamic Coupons State
  const [availableCoupons, setAvailableCoupons] = useState<Array<{ code: string; desc: string; type: string; value: number; min: number }>>(AVAILABLE_COUPONS);

  // Sync user profile & auto-populate shipping info
  useEffect(() => {
    const syncUser = () => {
      if (typeof window !== 'undefined') {
        const token = localStorage.getItem('accessToken');
        const userStr = localStorage.getItem('user');

        if (token && userStr) {
          try {
            const user = JSON.parse(userStr);
            setCurrentUser(user);
            setFormData((prev) => ({
              ...prev,
              fullName: user.name || prev.fullName,
              email: user.email || prev.email,
              phone: user.phone || prev.phone,
              address: user.address || prev.address,
              city: user.city || prev.city || 'Surat',
              state: user.state || prev.state || 'Gujarat',
              pincode: user.pincode || prev.pincode,
            }));
          } catch (e) {
            setCurrentUser(null);
          }
        } else {
          setCurrentUser(null);
        }
        setAuthChecked(true);
      }
    };

    syncUser();
    window.addEventListener('authChange', syncUser);
    return () => {
      window.removeEventListener('authChange', syncUser);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadDynamicCoupons = async () => {
      try {
        const res = await getCoupons({ showOnlyPublic: true });
        if (res.success && Array.isArray(res.data) && res.data.length > 0 && isMounted) {
          const formatted = res.data.map((c) => ({
            code: c.code,
            desc:
              c.type === 'percentage'
                ? `${c.value}% OFF on entire order`
                : c.type === 'fixed_amount'
                ? `₹${c.value} FLAT OFF`
                : 'Free Express Delivery',
            type: c.type === 'percentage' ? 'percent' : 'flat',
            value: c.value,
            min: c.minimumRequirement === 'amount' ? c.minAmount : 0,
          }));
          setAvailableCoupons(formatted);
        }
      } catch (err) {
        // Fallback to static initial promotions
      }
    };
    loadDynamicCoupons();
    return () => {
      isMounted = false;
    };
  }, []);

  // Coupon State
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    description: string;
  } | null>(null);
  const [couponError, setCouponError] = useState('');

  // UI State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [razorpayKeyId, setRazorpayKeyId] = useState<string>('');
  const { showToast } = useToast();

  const showError = (msg: string) => {
    setErrorMessage(msg);
    showToast(msg, 'error');
  };

  const showWarning = (msg: string) => {
    setErrorMessage(msg);
    showToast(msg, 'warning');
  };

  useEffect(() => {
    let isMounted = true;
    getRazorpayKeyId()
      .then((res) => {
        if (isMounted && res?.keyId) {
          setRazorpayKeyId(res.keyId);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Delivery Charges configuration from Admin Site Settings
  const deliveryConfig = settings?.deliveryCharges || {
    enabled: true,
    gujaratCharge: 50,
    outsideGujaratCharge: 100,
    freeDeliveryThreshold: 0,
    estimatedDeliveryGujarat: '2-3 business days',
    estimatedDeliveryOutsideGujarat: '4-7 business days',
  };

  // Auto-detect foreign country if detectedCountry from CurrencyContext is international
  useEffect(() => {
    if (detectedCountry && detectedCountry.name && detectedCountry.name !== 'India') {
      setFormData((prev) => {
        if (!prev.country || prev.country === 'India') {
          return {
            ...prev,
            country: detectedCountry.name,
            state: 'Outside India',
            city: '',
          };
        }
        return prev;
      });
    }
  }, [detectedCountry]);

  // Determine destination country & state
  const customerCountry = (formData.country || 'India').trim();
  const isIndia = customerCountry.toLowerCase() === 'india';
  const isGujarat = isIndia && (formData.state || 'Gujarat').trim().toLowerCase() === 'gujarat';

  // Enforce online payment for international orders (COD disabled)
  useEffect(() => {
    if (!isIndia && paymentMethod === 'cod') {
      setPaymentMethod('online');
    }
  }, [isIndia, paymentMethod]);

  const isFreeShippingCoupon =
    appliedCoupon?.description?.toLowerCase().includes('free shipping') || false;
  const freeThreshold = Number(deliveryConfig.freeDeliveryThreshold) || 0;
  const isFreeThresholdMet = freeThreshold > 0 && totalAmount >= freeThreshold;

  let shipping = 0;
  if (isFreeShippingCoupon) {
    shipping = 0;
  } else if (isIndia) {
    if (deliveryConfig.enabled === false || isFreeThresholdMet) {
      shipping = 0;
    } else {
      shipping = isGujarat
        ? Number(deliveryConfig.gujaratCharge ?? 50)
        : Number(deliveryConfig.outsideGujaratCharge ?? 100);
    }
  } else {
    // International Shipping Calculation via Zone Matching
    const intlConfig = settings?.internationalShipping;
    if (intlConfig && intlConfig.enabled !== false) {
      const destCountry = customerCountry.toLowerCase();
      const matchedZone = intlConfig.zones?.find(
        (z) =>
          z.isActive !== false &&
          Array.isArray(z.countries) &&
          z.countries.some((c) => c.toLowerCase() === destCountry)
      );

      if (matchedZone) {
        const zoneFreeThreshold = Number(matchedZone.freeDeliveryThreshold) || 0;
        if (zoneFreeThreshold > 0 && totalAmount >= zoneFreeThreshold) {
          shipping = 0;
        } else {
          shipping = Number(matchedZone.deliveryCharge ?? 1500);
        }
      } else {
        const defaultFree = Number(intlConfig.defaultFreeThreshold) || 0;
        if (defaultFree > 0 && totalAmount >= defaultFree) {
          shipping = 0;
        } else {
          shipping = Number(intlConfig.defaultCharge ?? 2200);
        }
      }
    } else {
      shipping = 0;
    }
  }

  // Calculations
  const subtotal = totalAmount;
  const discount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const finalTotal = Math.max(0, subtotal - discount + shipping);

  // Form Input Change Handler
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    if (name === 'phone') {
      let cleanDigits = value.replace(/\D/g, '');
      if (isIndia) {
        // Automatically handle country code prefix or leading 0 when pasted
        if (cleanDigits.startsWith('91') && cleanDigits.length > 10) {
          cleanDigits = cleanDigits.slice(2);
        } else if (cleanDigits.startsWith('0') && cleanDigits.length > 10) {
          cleanDigits = cleanDigits.slice(1);
        }
        cleanDigits = cleanDigits.slice(0, 10);
      } else {
        cleanDigits = cleanDigits.slice(0, 15);
      }
      setFormData((prev) => ({ ...prev, phone: cleanDigits }));
      return;
    }
    if (name === 'pincode') {
      const cleanPin = value.replace(/\D/g, '').slice(0, 6);
      // Auto-detect Gujarat if pincode starts with 36, 37, 38, 39
      if (cleanPin.length >= 2) {
        const prefix = cleanPin.slice(0, 2);
        if (['36', '37', '38', '39'].includes(prefix) && (!formData.state || formData.state === 'Gujarat')) {
          setFormData((prev) => ({ ...prev, pincode: cleanPin, state: 'Gujarat' }));
          return;
        }
      }
      setFormData((prev) => ({ ...prev, pincode: cleanPin }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Coupon Validation & Apply
  const handleApplyCoupon = async (codeToApply?: string) => {
    const code = (codeToApply || couponInput).trim().toUpperCase();
    setCouponError('');

    if (!code) {
      setCouponError('Please enter a promo code');
      return;
    }

    try {
      const res = await apiValidateCoupon({
        code,
        subtotal,
        itemsCount: items.length,
        paymentMethod,
      });

      if (res.success && res.data) {
        setAppliedCoupon({
          code: res.data.code,
          discountAmount: res.data.discountAmount,
          description: res.data.description,
        });
        showToast(`Promo coupon "${res.data.code}" applied! You saved ₹${res.data.discountAmount}`, 'success');
        setCouponInput('');
        return;
      } else if (res.message) {
        setCouponError(res.message);
        showToast(res.message, 'error');
        return;
      }
    } catch (apiErr) {
      console.warn('API coupon validation fallback:', apiErr);
    }

    // Fallback to local coupons if server endpoint uncontactable
    const coupon = availableCoupons.find((c) => c.code === code);
    if (!coupon) {
      const err = 'Invalid promo code. Try HERBAL10 for 10% off.';
      setCouponError(err);
      showToast(err, 'error');
      return;
    }

    if (subtotal < coupon.min) {
      const err = `This code requires a minimum order of ₹${coupon.min}`;
      setCouponError(err);
      showToast(err, 'error');
      return;
    }

    let calculatedDiscount = 0;
    if (coupon.type === 'percent') {
      calculatedDiscount = Math.round((subtotal * coupon.value) / 100);
    } else {
      calculatedDiscount = Math.min(coupon.value, subtotal);
    }

    setAppliedCoupon({
      code: coupon.code,
      discountAmount: calculatedDiscount,
      description: coupon.desc,
    });
    showToast(`Promo code "${coupon.code}" applied successfully!`, 'success');
    setCouponInput('');
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError('');
    showToast('Promo coupon removed', 'info');
  };

  // Form Submit & Place Order
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    // Real-world e-commerce requirement: User MUST be logged in
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token || !currentUser) {
      showError('Please sign in or create an account to complete your order.');
      setIsAuthOpen(true);
      return;
    }

    // Validations
    if (!formData.fullName.trim()) {
      showError('Please enter your full recipient name');
      return;
    }

    const cleanPhone = formData.phone.replace(/[^\d+]/g, '');
    if (isIndia) {
      const pureDigits = cleanPhone.replace(/\D/g, '');
      if (pureDigits.length !== 10) {
        showError('Please enter a valid 10-digit Indian mobile number');
        return;
      }
    } else {
      if (cleanPhone.length < 6) {
        showError('Please enter a valid mobile number with country dial code');
        return;
      }
    }

    if (!formData.email.trim() || !formData.email.includes('@')) {
      showError('Please enter a valid email address for order notifications');
      return;
    }

    if (!formData.address.trim()) {
      showError('Please enter your complete delivery street address');
      return;
    }

    if (!formData.city.trim()) {
      showError('Please enter your city');
      return;
    }

    const cleanPincode = formData.pincode.trim();
    if (isIndia) {
      const numericPin = cleanPincode.replace(/\D/g, '');
      if (numericPin.length !== 6) {
        showError('Please enter a valid 6-digit postal PIN code');
        return;
      }
    } else {
      if (!cleanPincode) {
        showError('Please enter your postal / ZIP code');
        return;
      }
    }

    if (!isIndia && paymentMethod === 'cod') {
      showError('Cash on Delivery is available for domestic deliveries in India only. Please choose Online Payment.');
      return;
    }

    if (items.length === 0) {
      showError('Your shopping cart is empty');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        customer: {
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          phone: cleanPhone,
        },
        shippingAddress: {
          fullName: formData.fullName.trim(),
          phone: cleanPhone,
          address: formData.address.trim(),
          landmark: formData.landmark.trim(),
          city: formData.city.trim(),
          state: (formData.state || (isIndia ? 'Gujarat' : 'Outside India')).trim(),
          pincode: cleanPincode,
          country: customerCountry,
        },
        items: items.map((i) => ({
          product: {
            id: i.product.id,
            name: i.product.name,
            price: Number(i.product.price || 0),
            image: i.product.image,
            category: i.product.category,
          },
          quantity: i.quantity,
        })),
        paymentMethod,
        currency: currentCurrency.code,
        exchangeRate: currentCurrency.exchangeRate,
        couponCode: appliedCoupon ? appliedCoupon.code : '',
        shipping,
        notes: formData.notes.trim(),
      };

      if (paymentMethod === 'cod') {
        const res = await createOrder(payload);

        if (res.success && res.data?.orderId) {
          clearCart();
          showToast('Order placed successfully! Cash on Delivery confirmed.', 'success');
          router.push(`/order-success/${res.data.orderId}`);
        } else {
          showError(res.message || 'Failed to place order. Please check your details.');
          setIsSubmitting(false);
        }
        return;
      }

      // Online Payment via Razorpay
      const isRazorpayLoaded = await loadRazorpayScript();
      if (!isRazorpayLoaded) {
        showError(
          'Unable to load Razorpay payment SDK. Please check your network connection or select Cash on Delivery.'
        );
        setIsSubmitting(false);
        return;
      }

      // 1. Create order in MongoDB first with payment status 'pending'
      const orderRes = await createOrder(payload);
      if (!orderRes.success || !orderRes.data?.orderId) {
        showError(orderRes.message || 'Failed to initiate order. Please try again.');
        setIsSubmitting(false);
        return;
      }

      const createdOrder = orderRes.data;
      let razorpayOrderData = (orderRes as any).razorpay;

      // 2. If razorpay order was not generated in createOrder, create it via payment API
      if (!razorpayOrderData?.id) {
        const rzpRes = await createRazorpayOrder({
          amount: createdOrder.pricing.total,
          orderId: createdOrder.orderId,
        });

        if (!rzpRes.success || !rzpRes.data) {
          showError(
            rzpRes.message ||
              'Payment gateway initialization failed. Please check your keys or choose Cash on Delivery.'
          );
          setIsSubmitting(false);
          return;
        }

        razorpayOrderData = rzpRes.data;
      }

      // 3. Resolve keyId
      let keyId = razorpayOrderData.keyId;
      if (!keyId) {
        const keyRes = await getRazorpayKeyId();
        keyId = keyRes.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
      }

      if (!keyId) {
        showError(
          'Razorpay Test Key ID is not configured. Please contact administrator or choose Cash on Delivery.'
        );
        setIsSubmitting(false);
        return;
      }

      // 4. Launch Razorpay Checkout Modal
      const rzpOptions = {
        key: keyId,
        amount: razorpayOrderData.amount,
        currency: razorpayOrderData.currency || 'INR',
        name: 'Labdhi Herbs',
        description: `Ayurvedic Order #${createdOrder.orderId}`,
        image: '/uploads/logo/Main-logo-531.jpg',
        order_id: razorpayOrderData.id,
        handler: async function (response: any) {
          try {
            setIsSubmitting(true);
            const verifyRes = await verifyRazorpayPayment({
              orderId: createdOrder.orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });

            if (verifyRes.success) {
              clearCart();
              showToast('Payment verified successfully!', 'success');
              router.push(`/order-success/${createdOrder.orderId}?payment=success`);
            } else {
              showError(
                verifyRes.message ||
                  'Payment verification failed. If money was debited, please contact customer support.'
              );
              setIsSubmitting(false);
            }
          } catch (verifyErr: any) {
            showError(verifyErr.message || 'An error occurred while verifying payment.');
            setIsSubmitting(false);
          }
        },
        prefill: {
          name: formData.fullName.trim(),
          email: formData.email.trim(),
          contact: cleanPhone,
        },
        notes: {
          orderId: createdOrder.orderId,
          address: `${formData.address}, ${formData.city}, ${formData.state} - ${cleanPincode}`,
        },
        theme: {
          color: '#1F3A2E',
        },
        modal: {
          ondismiss: function () {
            setIsSubmitting(false);
            showWarning('Payment was cancelled or closed. You can retry paying or select Cash on Delivery.');
          },
        },
      };

      const razorpayInstance = new (window as any).Razorpay(rzpOptions);
      razorpayInstance.on('payment.failed', function (response: any) {
        setIsSubmitting(false);
        showError(
          `Payment failed: ${response.error?.description || 'Transaction was declined.'}`
        );
      });
      razorpayInstance.open();
    } catch (err: any) {
      showError(err.message || 'An unexpected error occurred. Please try again.');
      setIsSubmitting(false);
    }
  };

  // If cart is empty and user visits checkout directly
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8F6F0] text-[#1A201C] flex flex-col justify-between">
        <header className="border-b border-[#EFE9DD] bg-white py-4 px-6">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <Link href="/" className="inline-block">
              <OriginalTransparentLogo className="h-10 w-auto" />
            </Link>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>256-Bit SSL Encrypted</span>
            </div>
          </div>
        </header>

        <main className="max-w-md mx-auto px-4 py-20 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-[#1F3A2E]/10 text-[#1F3A2E] flex items-center justify-center">
            <ShoppingBag className="w-10 h-10 text-[#1F3A2E]" />
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A201C]">
              Your Shopping Bag is Empty
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-light leading-relaxed">
              Explore our handcrafted Ayurvedic formulations and add pure herbal wellness to your bag.
            </p>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-[#1F3A2E] hover:bg-[#15271F] text-white text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer"
          >
            <span>Explore Formulations</span>
            <ArrowRight className="w-4 h-4 text-[#D4A373]" />
          </Link>
        </main>

        <footer className="border-t border-[#EFE9DD] bg-white py-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Labdhi Herbs. All rights reserved. Handcrafted in Surat, Gujarat.
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#1A201C] font-sans selection:bg-[#1F3A2E] selection:text-[#EFE9DD]">
      
      {/* Distraction-Free Professional Checkout Header */}
      <header className="sticky top-0 z-30 border-b border-[#EFE9DD] bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-3">
            <OriginalTransparentLogo className="h-9 sm:h-11 w-auto" />
          </Link>

          {/* Trust Guarantees */}
          <div className="hidden sm:flex items-center gap-6 text-xs text-slate-600 font-medium">
            <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>100% Authentic Ayurveda</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>Bank-Grade 256-Bit SSL</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <Phone className="w-3.5 h-3.5 text-[#B58A5A]" />
              <span>Support: {supportPhone}</span>
            </div>
          </div>

          <Link
            href="/shop"
            className="text-xs font-bold text-[#1F3A2E] hover:underline flex items-center gap-1"
          >
            <span>Continue Shopping</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Main Checkout Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        
        {/* Progress Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-8">
          <Link href="/shop" className="hover:text-[#1F3A2E]">
            Shop
          </Link>
          <ChevronRight className="w-3 h-3 text-slate-400" />
          <span className="font-semibold text-[#1F3A2E]">Secure Checkout</span>
          <ChevronRight className="w-3 h-3 text-slate-400" />
          <span className="text-slate-400">Confirmation</span>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span className="flex-1 font-medium">{errorMessage}</span>
            <button
              onClick={() => setErrorMessage('')}
              className="text-red-400 hover:text-red-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <form onSubmit={handlePlaceOrder}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            
            {/* Left Column: Multi-Step Delivery & Payment Form */}
            <div className="lg:col-span-7 space-y-6">

              {/* Real-World E-Commerce: Account Authentication Status Banner */}
              {currentUser ? (
                <div className="p-4 sm:p-4.5 rounded-3xl bg-emerald-50/80 border border-emerald-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-[#1F3A2E] text-[#D4A373] flex items-center justify-center font-bold text-sm shadow-xs uppercase shrink-0">
                      {currentUser.name ? currentUser.name.charAt(0) : 'U'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="font-bold text-emerald-950 text-sm truncate max-w-[180px] sm:max-w-none">
                          {currentUser.name}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wide whitespace-nowrap border border-emerald-200/60 shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Verified Account</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-700/90 truncate mt-0.5">
                        {currentUser.email}{currentUser.phone ? ` • ${currentUser.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-emerald-200/60 shrink-0">
                    <span className="text-[10px] text-emerald-600 font-light sm:hidden">
                      Order will be linked to your account
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.removeItem('accessToken');
                        localStorage.removeItem('user');
                        window.dispatchEvent(new Event('authChange'));
                        setIsAuthOpen(true);
                      }}
                      className="text-xs font-bold text-[#1F3A2E] hover:text-[#B58A5A] underline underline-offset-2 cursor-pointer shrink-0 py-0.5"
                    >
                      Change Account
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4.5 rounded-3xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-amber-950 text-sm flex items-center gap-1.5">
                        <span>Sign In to Complete Your Order</span>
                        <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold uppercase">
                          Required
                        </span>
                      </h4>
                      <p className="text-[11px] text-amber-800 leading-snug mt-0.5">
                        Sign in or register in 10 seconds to link this order to your account, track live delivery, and download invoices.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAuthOpen(true)}
                    className="px-4 py-2.5 rounded-2xl bg-[#1F3A2E] hover:bg-[#15271F] text-white font-bold text-xs shrink-0 shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#D4A373]" />
                    <span>Sign In / Register</span>
                  </button>
                </div>
              )}
              
              {/* Step 1: Customer Contact & Delivery Address */}
              <div className="bg-white rounded-3xl border border-[#EFE9DD] p-6 sm:p-8 shadow-xs space-y-6">
                <div className="flex items-center justify-between border-b border-[#EFE9DD] pb-4">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#1F3A2E] text-[#D4A373] flex items-center justify-center font-serif text-xs font-bold">
                      1
                    </span>
                    <h2 className="font-serif text-lg font-bold text-[#1A201C]">
                      Contact Information & Delivery Address
                    </h2>
                  </div>
                  <span className="text-[11px] text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    Dispatched from Surat
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Destination Country / Region Selector */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[#B58A5A]" />
                        <span>Destination Country / Region</span>
                        <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-emerald-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        {isIndia ? '🇮🇳 Domestic Delivery' : '✈️ Worldwide International Courier'}
                      </span>
                    </label>
                    <select
                      name="country"
                      value={formData.country}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = COUNTRIES_BY_NAME.get(val.toLowerCase());
                        setFormData((prev) => ({
                          ...prev,
                          country: val,
                          state: val === 'India' ? (prev.state === 'Outside India' ? 'Gujarat' : prev.state) : '',
                        }));
                        if (matched) {
                          setCustomerCountry(matched);
                        }
                      }}
                      className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#1F3A2E] cursor-pointer"
                    >
                      {GLOBAL_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.name}>
                          {c.flag} {c.name} ({c.dialCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Full Name */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <span>Recipient Full Name</span>
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      required
                      value={formData.fullName}
                      onChange={handleInputChange}
                      placeholder="e.g. Priya Sharma"
                      className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                    />
                  </div>

                  {/* Phone Number */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#B58A5A]" />
                      <span>Mobile Number</span>
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-3.5 text-xs text-slate-400 font-bold">
                        {COUNTRIES_BY_NAME.get((formData.country || 'India').toLowerCase())?.dialCode || (isIndia ? '+91' : '+')}
                      </span>
                      <input
                        type="tel"
                        name="phone"
                        required
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={isIndia ? 10 : 15}
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder={isIndia ? '9876543210' : 'Mobile phone number'}
                        className="w-full pl-14 pr-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400">Used for courier delivery updates &amp; tracking</p>
                  </div>

                  {/* Email */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-[#B58A5A]" />
                      <span>Email Address</span>
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="recipient@example.com"
                      className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                    />
                    <p className="text-[10px] text-slate-400">Order invoice &amp; tracking link sent here</p>
                  </div>

                  {/* Street Address */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#B58A5A]" />
                      <span>Complete Street Address (Flat / House No., Building, Area)</span>
                      <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="address"
                      required
                      rows={2}
                      value={formData.address}
                      onChange={handleInputChange}
                      placeholder="e.g. 402, Shivam Residency, Near Parle Point, Athwa Lines"
                      className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                    />
                  </div>

                  {/* Landmark */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      Nearby Landmark (Optional)
                    </label>
                    <input
                      type="text"
                      name="landmark"
                      value={formData.landmark}
                      onChange={handleInputChange}
                      placeholder="e.g. Opposite Park or Central Plaza"
                      className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                    />
                  </div>

                  {/* Postal Pincode */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <span>{isIndia ? 'Postal PIN Code' : 'Postal / ZIP Code'}</span>
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        name="pincode"
                        required
                        maxLength={isIndia ? 6 : 12}
                        value={formData.pincode}
                        onChange={handleInputChange}
                        placeholder={isIndia ? 'e.g. 395007' : 'e.g. 90210 / SW1A 1AA'}
                        className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                      />
                      {formData.pincode.length >= (isIndia ? 6 : 3) && (
                        <span className="absolute right-3 top-3 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                          ✓ Delivery Active
                        </span>
                      )}
                    </div>
                  </div>

                  {/* City */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Building className="w-3.5 h-3.5 text-[#B58A5A]" />
                      <span>City / Town</span>
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="city"
                      required
                      value={formData.city}
                      onChange={handleInputChange}
                      placeholder={isIndia ? 'Surat' : 'e.g. London, Dubai, Toronto'}
                      className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                    />
                  </div>

                  {/* State */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <span>{isIndia ? 'State' : 'State / Province / Region'}</span>
                      <span className="text-red-500">*</span>
                    </label>
                    {isIndia ? (
                      <select
                        name="state"
                        required
                        value={formData.state}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#1F3A2E] cursor-pointer"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        name="state"
                        required
                        value={formData.state}
                        onChange={handleInputChange}
                        placeholder="e.g. California, Greater London, Ontario, Dubai"
                        className="w-full px-4 py-3 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                      />
                    )}
                    <div className="flex items-center justify-between pt-1 px-1">
                      <span className="text-[11px] text-slate-500">
                        {isIndia
                          ? isGujarat
                            ? '🌿 Gujarat State (Local Courier Zone)'
                            : `🚚 Interstate Zone: ${formData.state || 'Rest of India'}`
                          : `✈️ International Courier: ${formData.country}`}
                      </span>
                      <span className="text-[11px] font-bold text-[#1F3A2E]">
                        Shipping: {shipping === 0 ? 'FREE' : formatPrice(shipping, { showCode: true })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Shipping Method */}
              <div className="bg-white rounded-3xl border border-[#EFE9DD] p-6 sm:p-8 shadow-xs space-y-4">
                <div className="flex items-center gap-3 border-b border-[#EFE9DD] pb-4">
                  <span className="w-7 h-7 rounded-full bg-[#1F3A2E] text-[#D4A373] flex items-center justify-center font-serif text-xs font-bold">
                    2
                  </span>
                  <h2 className="font-serif text-lg font-bold text-[#1A201C]">
                    Shipping &amp; Delivery Method
                  </h2>
                </div>

                <div className="p-4 rounded-2xl bg-[#F8F6F0] border-2 border-[#1F3A2E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#1F3A2E] text-[#D4A373] flex items-center justify-center shrink-0 shadow-xs">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#1A201C]">
                          {isIndia
                            ? isGujarat
                              ? 'Gujarat Local Express (Surat Dispatch)'
                              : `National Express Courier (${formData.state || 'Rest of India'})`
                            : `International Express Courier (${formData.country})`}
                        </span>
                        {shipping === 0 ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            FREE DELIVERY {isFreeThresholdMet ? '(Offer Applied)' : ''}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#1F3A2E] bg-[#1F3A2E]/10 px-2 py-0.5 rounded-full">
                            {isIndia ? (isGujarat ? 'Within Gujarat' : 'Interstate Courier') : 'International Air Express'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 font-light mt-0.5">
                        {isIndia
                          ? isGujarat
                            ? (deliveryConfig.estimatedDeliveryGujarat || '2-3 business days')
                            : (deliveryConfig.estimatedDeliveryOutsideGujarat || '4-7 business days')
                          : '7-12 business days with door-to-door international courier tracking.'}
                      </p>
                    </div>
                  </div>

                  <span className={`text-sm font-bold shrink-0 ${shipping === 0 ? 'text-emerald-700' : 'text-[#1F3A2E]'}`}>
                    {shipping === 0 ? 'FREE' : formatPrice(shipping, { showCode: true })}
                  </span>
                </div>
              </div>

              {/* Step 3: Payment Method */}
              <div className="bg-white rounded-3xl border border-[#EFE9DD] p-6 sm:p-8 shadow-xs space-y-6">
                <div className="flex items-center justify-between border-b border-[#EFE9DD] pb-4">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#1F3A2E] text-[#D4A373] flex items-center justify-center font-serif text-xs font-bold">
                      3
                    </span>
                    <h2 className="font-serif text-lg font-bold text-[#1A201C]">
                      Select Payment Method
                    </h2>
                  </div>
                  <span className="text-[11px] text-slate-400">Zero Convenience Fee</span>
                </div>

                <div className="space-y-3">
                  {/* Cash on Delivery (COD) Option */}
                  {isIndia ? (
                    <label
                      onClick={() => setPaymentMethod('cod')}
                      className={`flex items-start gap-4 p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                        paymentMethod === 'cod'
                          ? 'border-[#1F3A2E] bg-emerald-50/40 shadow-xs'
                          : 'border-[#EFE9DD] bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'cod'}
                        onChange={() => setPaymentMethod('cod')}
                        className="mt-1 w-4 h-4 text-[#1F3A2E] focus:ring-[#1F3A2E] cursor-pointer"
                      />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs sm:text-sm font-bold text-[#1A201C] flex items-center gap-2">
                            <Banknote className="w-4 h-4 text-emerald-700" />
                            <span>Cash on Delivery (COD)</span>
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            Most Popular in India
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-light leading-relaxed">
                          Pay in cash or via UPI QR code directly to the courier executive upon doorstep delivery.
                        </p>
                      </div>
                    </label>
                  ) : (
                    <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50/80 text-stone-500 opacity-80">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold flex items-center gap-2 text-stone-600">
                          <Banknote className="w-4 h-4 text-stone-400" />
                          <span>Cash on Delivery (COD)</span>
                        </span>
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                          India Domestic Only
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-1">
                        Cross-border international parcels cannot support retail COD. Orders to {formData.country} are processed securely via Online Payment.
                      </p>
                    </div>
                  )}

                  {/* Online Payment (UPI, Cards, Netbanking) Option */}
                  <label
                    onClick={() => setPaymentMethod('online')}
                    className={`flex items-start gap-4 p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                      paymentMethod === 'online'
                        ? 'border-[#1F3A2E] bg-emerald-50/40 shadow-xs'
                        : 'border-[#EFE9DD] bg-white hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'online'}
                      onChange={() => setPaymentMethod('online')}
                      className="mt-1 w-4 h-4 text-[#1F3A2E] focus:ring-[#1F3A2E] cursor-pointer"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[#1A201C] flex items-center gap-2">
                          <QrCode className="w-4 h-4 text-[#B58A5A]" />
                          <span>Instant Online Payment (Razorpay Global)</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                            <span>Test Mode</span>
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            International Cards Accepted
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 font-light leading-relaxed">
                        Pay securely with all International Credit &amp; Debit Cards (Visa, Mastercard, Amex), UPI (Google Pay, PhonePe), or NetBanking.
                      </p>

                      {paymentMethod === 'online' && (
                        <div className="pt-3 space-y-3">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#EFE9DD] font-semibold text-slate-700">
                              UPI / QR
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#EFE9DD] font-semibold text-slate-700">
                              GPay / PhonePe
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#EFE9DD] font-semibold text-slate-700">
                              Cards (Visa/Mastercard/RuPay)
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#EFE9DD] font-semibold text-slate-700">
                              50+ NetBanking
                            </span>
                          </div>

                          {razorpayKeyId && razorpayKeyId.startsWith('rzp_live_') ? (
                            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-slate-600 space-y-1">
                              <div className="flex items-center gap-2 text-emerald-900 font-bold">
                                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                <span>100% Secure &amp; Verified Payment</span>
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed">
                                Transactions are protected with 256-bit bank-grade encryption via official Razorpay gateway. All major UPI apps, Debit/Credit cards, NetBanking, and International cards supported.
                              </p>
                            </div>
                          ) : (
                            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-600 space-y-1">
                              <div className="flex items-center gap-2 text-amber-900 font-bold">
                                <ShieldCheck className="w-4 h-4 text-amber-600" />
                                <span>Razorpay Test Mode Active</span>
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed">
                                No real money will be charged. In the Razorpay popup, you can use any test UPI ID (e.g. <span className="font-mono font-bold text-[#1F3A2E]">success@razorpay</span>) or test card (<span className="font-mono font-bold text-[#1F3A2E]">4111 1111 1111 1111</span>) to test the flow end-to-end.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </label>
                </div>

                {/* Delivery Notes */}
                <div className="space-y-1.5 pt-2">
                  <label className="text-xs font-bold text-slate-700">
                    Special Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    name="notes"
                    value={formData.notes}
                    onChange={handleInputChange}
                    placeholder="e.g. Please leave package with security guard if unavailable"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#EFE9DD] text-xs focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                  />
                </div>
              </div>

            </div>

            {/* Right Column: Sticky Order Summary & Price Breakdown */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
              
              <div className="bg-white rounded-3xl border border-[#EFE9DD] p-6 sm:p-7 shadow-xs space-y-6">
                
                <div className="flex items-center justify-between border-b border-[#EFE9DD] pb-4">
                  <h3 className="font-serif text-base font-bold text-[#1A201C] flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#D4A373]" />
                    <span>Order Summary</span>
                  </h3>
                  <span className="text-xs text-slate-500 font-light">
                    {items.length} {items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {/* Items Mini List */}
                <div className="max-h-60 overflow-y-auto space-y-3 pr-1">
                  {items.map(({ product, quantity }) => (
                    <div key={product.id} className="flex items-center gap-3.5 text-xs">
                      <div className="relative w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-[#EFE9DD]">
                        <OptimizedImage
                          maxWidth={256}
                          sizes="48px"
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=800';
                          }}
                        />
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#1F3A2E] text-[#D4A373] text-[9px] font-bold flex items-center justify-center">
                          {quantity}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="font-serif font-bold text-[#1A201C] truncate">
                          {product.name}
                        </h4>
                        <span className="text-[10px] text-slate-400 block truncate">
                          {product.category}
                        </span>
                      </div>

                      <span className="font-bold text-[#1F3A2E] shrink-0">
                        {formatPrice(Number(product.price || 0) * quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Promotional Coupon Card */}
                <div className="pt-4 border-t border-[#EFE9DD] space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#B58A5A]" />
                      <span>Promotional Discount Code</span>
                    </label>
                  </div>

                  {appliedCoupon ? (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Coupon &quot;{appliedCoupon.code}&quot; Applied!</span>
                        </div>
                        <p className="text-[11px] text-emerald-700 font-light">
                          You saved {formatPrice(appliedCoupon.discountAmount)} on this order
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-emerald-700 hover:text-red-600 font-bold text-xs p-1"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="e.g. HERBAL10"
                          className="flex-1 px-3.5 py-2 rounded-xl border border-[#EFE9DD] text-xs font-semibold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]"
                        />
                        <button
                          type="button"
                          onClick={() => handleApplyCoupon()}
                          className="px-4 py-2 rounded-xl bg-[#1F3A2E] hover:bg-[#15271F] text-white text-xs font-bold transition-all cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>

                      {couponError && (
                        <p className="text-[11px] text-red-600 font-medium">{couponError}</p>
                      )}

                      {/* Quick Apply Badge Suggestion */}
                      {availableCoupons.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 pt-1">
                          <Sparkles className="w-3 h-3 text-[#B58A5A]" />
                          <span>Available:</span>
                          {availableCoupons.slice(0, 3).map((cp) => (
                            <button
                              key={cp.code}
                              type="button"
                              onClick={() => handleApplyCoupon(cp.code)}
                              className="font-bold text-[#1F3A2E] underline hover:text-[#B58A5A] cursor-pointer mr-1"
                            >
                              {cp.code} ({cp.type === 'percent' ? `${cp.value}% Off` : `${formatPrice(cp.value)} Flat`})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="pt-4 border-t border-[#EFE9DD] space-y-2.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Items Subtotal:</span>
                    <span className="font-bold text-slate-800">{formatPrice(subtotal)}</span>
                  </div>

                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Promo Coupon Discount:</span>
                      <span className="font-bold text-emerald-700">−{formatPrice(discount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600">
                    <span className="flex items-center gap-1">
                      <span>
                        {isIndia
                          ? `Delivery (${isGujarat ? 'Within Gujarat' : `Outside Gujarat — ${formData.state || 'National'}`}):`
                          : `International Delivery (${formData.country}):`}
                      </span>
                    </span>
                    <span className={shipping === 0 ? 'text-emerald-700 font-bold' : 'font-bold text-slate-800'}>
                      {shipping === 0 ? `FREE ${isFreeThresholdMet ? '(Offer)' : ''}` : formatPrice(shipping, { showCode: true })}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>GST &amp; Packaging:</span>
                    <span className="text-slate-400">Included</span>
                  </div>

                  <div className="pt-3 border-t border-[#EFE9DD] flex justify-between items-baseline">
                    <div>
                      <span className="font-serif text-sm font-bold text-[#1A201C] block">
                        Total Payable:
                      </span>
                      <span className="text-[10px] text-slate-400 font-light">
                        Inclusive of all taxes
                      </span>
                    </div>
                    <span className="font-serif text-2xl font-bold text-[#1F3A2E]">
                      {formatPrice(finalTotal)}
                    </span>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 rounded-2xl bg-[#1F3A2E] hover:bg-[#15271F] text-white text-xs font-bold uppercase tracking-wider transition-all shadow-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <span>Processing Secure Order...</span>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-[#D4A373]" />
                      <span>
                        {paymentMethod === 'cod'
                          ? `Place Order — Cash on Delivery (${formatPrice(finalTotal)})`
                          : `Pay ${formatPrice(finalTotal)} via Razorpay`}
                      </span>
                    </>
                  )}
                </button>

                {/* Security Badges */}
                <div className="grid grid-cols-2 gap-3 pt-2 text-[10px] text-slate-500 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Safe & Tested Ayurveda</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#1F3A2E]" />
                    <span>Express Surat Dispatch</span>
                  </div>
                </div>

              </div>

            </div>

          </div>
        </form>

      </main>

      {/* Footer */}
      <footer className="border-t border-[#EFE9DD] bg-white py-6 mt-12 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Labdhi Herbs. All rights reserved. Handcrafted in Surat, Gujarat.
      </footer>

      {/* Account Login / Registration Modal for Checkout */}
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

    </div>
  );
}
