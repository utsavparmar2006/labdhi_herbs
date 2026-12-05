'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import OriginalTransparentLogo from '../../../components/OriginalTransparentLogo';
import { Lock, Mail, Eye, EyeOff, ShieldCheck, ArrowRight, Loader2, AlertCircle, X, KeyRound, CheckCircle2 } from 'lucide-react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000/api';

export default function AdminLoginClient() {
  const router = useRouter();

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Status states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Forgot Password Modal states
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<'email' | 'otp'>('email');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showModalNewPassword, setShowModalNewPassword] = useState(false);
  const [showModalConfirmPassword, setShowModalConfirmPassword] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalSuccess, setModalSuccess] = useState('');

  useEffect(() => {
    // Prefill remembered email if saved
    if (typeof window !== 'undefined') {
      const savedEmail = localStorage.getItem('admin_remembered_email');
      if (savedEmail) {
        setEmail(savedEmail);
      }
    }
  }, []);

  useEffect(() => {
    if (!showForgotModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showForgotModal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmedEmail) {
      setErrorMessage('Please enter your administrator email address.');
      return;
    }

    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address (e.g. admin@example.com).');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your administrator password.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password, adminOnly: true }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Invalid admin email or password.');
      }

      // STRICT ROLE CHECK: Only 'admin' or 'order_manager' roles are permitted
      const userRole = data.data?.user?.role;
      if (userRole !== 'admin' && userRole !== 'order_manager') {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('user');
        }
        throw new Error('Access Denied: This account does not have administrator or order manager privileges.');
      }

      // Store Auth Tokens & User Profile for admin
      if (typeof window !== 'undefined') {
        if (data.data?.accessToken) {
          localStorage.setItem('accessToken', data.data.accessToken);
          localStorage.setItem('user', JSON.stringify(data.data.user));
          window.dispatchEvent(new Event('authChange'));
        }

        if (rememberMe) {
          localStorage.setItem('admin_remembered_email', email.trim());
        } else {
          localStorage.removeItem('admin_remembered_email');
        }
      }

      const targetRoute = userRole === 'order_manager' ? '/admin/orders' : '/admin/dashboard';
      setSuccessMessage(
        userRole === 'order_manager'
          ? 'Authentication successful! Opening Orders panel...'
          : 'Authentication successful! Opening dashboard...'
      );
      
      setTimeout(() => {
        setIsLoading(false);
        router.push(targetRoute);
      }, 1000);

    } catch (err: any) {
      setIsLoading(false);
      setErrorMessage(err.message || 'Unable to connect to server. Please check backend connection.');
    }
  };

  // Open Forgot Password Modal
  const handleOpenForgotModal = () => {
    setForgotEmail(email.trim() || '');
    setResetOtp('');
    setResetNewPassword('');
    setResetConfirmPassword('');
    setShowModalNewPassword(false);
    setShowModalConfirmPassword(false);
    setModalError('');
    setModalSuccess('');
    setForgotStep('email');
    setShowForgotModal(true);
  };

  // Request OTP for Admin
  const handleRequestOtp = async (e: React.FormEvent) => {
    const trimmedEmail = forgotEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmedEmail) {
      setModalError('Please enter your administrator email address.');
      return;
    }

    if (!emailRegex.test(trimmedEmail)) {
      setModalError('Please enter a valid administrator email address.');
      return;
    }

    setModalLoading(true);
    setModalError('');
    setModalSuccess('');

    try {
      const res = await fetch(`${API_BASE_URL}/v1/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to request password reset code.');
      }

      setModalSuccess(data.message || 'Verification code sent to your email.');
      setTimeout(() => {
        setForgotStep('otp');
        setModalSuccess('');
      }, 700);
    } catch (err: any) {
      setModalError(err.message || 'Could not send verification code. Please check email address.');
    } finally {
      setModalLoading(false);
    }
  };

  // Submit OTP & New Password for Admin
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = resetOtp.trim();
    if (!cleanOtp) {
      setModalError('Please enter the 6-digit verification code.');
      return;
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      setModalError('Verification code must be exactly 6 numeric digits.');
      return;
    }
    if (resetNewPassword.length < 6) {
      setModalError('Password must be at least 6 characters long.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setModalError('Passwords do not match. Please re-enter.');
      return;
    }

    setModalLoading(true);
    setModalError('');
    setModalSuccess('');

    try {
      const res = await fetch(`${API_BASE_URL}/v1/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          otp: resetOtp.trim(),
          newPassword: resetNewPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to reset password. Please verify the code.');
      }

      setEmail(forgotEmail.trim());
      setPassword('');
      setSuccessMessage('Password reset successfully! Please sign in with your new password.');
      setShowForgotModal(false);
    } catch (err: any) {
      setModalError(err.message || 'Could not reset password. Code may be invalid or expired.');
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#101F18] text-[#1A201C] flex items-center justify-center font-sans selection:bg-[#1F3A2E] selection:text-white">
      
      {/* Container Box */}
      <div className="w-full min-h-screen lg:min-h-[700px] lg:max-w-5xl lg:rounded-3xl lg:my-8 bg-white border border-[#EFE9DD] shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        
        {/* Left Panel: Desktop Brand & Visual Section (50% Width) */}
        <div className="lg:col-span-6 relative bg-[#14261E] text-white p-8 sm:p-12 flex flex-col justify-between overflow-hidden">
          
          {/* Subtle Background Pattern */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#1F3A2E] via-[#14261E] to-[#0A140F] opacity-90" />
          <img
            src="https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&q=80&w=1200"
            alt="Labdhi Herbs Admin Workshop"
            className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-20"
          />

          {/* Top Brand Header */}
          <div className="relative z-10 space-y-6">
            <div className="inline-block bg-white px-3.5 py-2 rounded-2xl shadow-sm border border-white/20">
              <OriginalTransparentLogo className="h-10 w-auto" isDarkBackground={false} />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[#D4A373] text-[11px] font-bold uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Portal 2.0</span>
              </div>
            </div>
          </div>

          {/* Middle Brand Message */}
          <div className="relative z-10 space-y-3 py-12">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
              Administrative Control & Operations Portal
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/70 font-light leading-relaxed max-w-sm">
              Manage inventory, customer orders, store formulations, and content metrics securely.
            </p>
          </div>

          {/* Bottom Security Footer */}
          <div className="relative z-10 pt-6 border-t border-white/10 flex items-center justify-between text-xs text-emerald-200/60 font-medium">
            <span>Labdhi Herbs © 2026</span>
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#D4A373]" /> 256-bit Encrypted
            </span>
          </div>

        </div>

        {/* Right Panel: Login Form (50% Width) */}
        <div className="lg:col-span-6 bg-white p-8 sm:p-14 flex flex-col justify-center space-y-8">
          
          {/* Header */}
          <div className="space-y-2 text-left">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A201C] tracking-tight">
              Welcome Back
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-light">
              Please enter your administrator credentials to sign in.
            </p>
          </div>

          {/* Feedback Alerts */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-3 leading-relaxed animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 leading-relaxed animate-in fade-in duration-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            
            {/* Email Field */}
            <div className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="labdhiclinic@gmail.com"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border border-[#EFE9DD] bg-[#F8F6F0]/50 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]/20 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-11 pr-11 py-3 rounded-2xl border border-[#EFE9DD] bg-[#F8F6F0]/50 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]/20 focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 p-0.5 text-slate-400 hover:text-slate-600 transition-colors"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password Row */}
            <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none font-medium">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded text-[#1F3A2E] focus:ring-[#1F3A2E]"
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={handleOpenForgotModal}
                className="text-[#1F3A2E] hover:underline font-bold transition-colors cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>

            {/* Primary Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 rounded-2xl bg-[#1F3A2E] hover:bg-[#15271F] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer mt-4"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4A373]" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In To Admin</span>
                  <ArrowRight className="w-4 h-4 text-[#D4A373]" />
                </>
              )}
            </button>

          </form>

          {/* Footer Security Note */}
          <div className="pt-4 border-t border-[#EFE9DD] text-center">
            <span className="text-[11px] text-slate-400 font-light flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              Restricted area • Authorized Labdhi Herbs administrators only.
            </span>
          </div>

        </div>

      </div>

      {/* Admin Password Recovery Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#EFE9DD] relative animate-in zoom-in-95 duration-200">
            
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-2xl bg-[#1F3A2E]/10 flex items-center justify-center text-[#1F3A2E]">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#14261E]">
                  Admin Password Recovery
                </h3>
                <p className="text-xs text-slate-500">
                  {forgotStep === 'email' ? 'Step 1 of 2: Verify Identity' : 'Step 2 of 2: Set New Password'}
                </p>
              </div>
            </div>

            {/* Alerts */}
            {modalError && (
              <div className="mb-4 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            {modalSuccess && (
              <div className="mb-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{modalSuccess}</span>
              </div>
            )}

            {/* Step 1: Email Input */}
            {forgotStep === 'email' && (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Enter your registered administrator email address. We will send a secure 6-digit verification code to your inbox.
                </p>

                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Admin Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="labdhiclinic@gmail.com"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl border border-[#EFE9DD] bg-[#F8F6F0]/50 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]/20 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="flex-1 py-3 rounded-2xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={modalLoading}
                    className="flex-1 py-3 rounded-2xl bg-[#1F3A2E] hover:bg-[#15271F] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                  >
                    {modalLoading ? <Loader2 className="w-4 h-4 animate-spin text-[#D4A373]" /> : 'Send Code'}
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: OTP & New Password */}
            {forgotStep === 'otp' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  A 6-digit verification code has been dispatched to <strong>{forgotEmail}</strong>. Please enter the code and your new password below.
                </p>

                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    placeholder="e.g. 583921"
                    className="w-full px-4 py-3 rounded-2xl border border-[#EFE9DD] bg-[#F8F6F0]/50 text-center text-lg tracking-widest font-mono text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]/20 focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showModalNewPassword ? 'text' : 'password'}
                      required
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full pl-4 pr-11 py-3 rounded-2xl border border-[#EFE9DD] bg-[#F8F6F0]/50 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]/20 focus:bg-white transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalNewPassword(!showModalNewPassword)}
                      className="absolute right-3.5 top-3.5 p-0.5 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      title={showModalNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showModalNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showModalConfirmPassword ? 'text' : 'password'}
                      required
                      value={resetConfirmPassword}
                      onChange={(e) => setResetConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full pl-4 pr-11 py-3 rounded-2xl border border-[#EFE9DD] bg-[#F8F6F0]/50 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#1F3A2E]/20 focus:bg-white transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalConfirmPassword(!showModalConfirmPassword)}
                      className="absolute right-3.5 top-3.5 p-0.5 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      title={showModalConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showModalConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setForgotStep('email')}
                    className="flex-1 py-3 rounded-2xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={modalLoading}
                    className="flex-1 py-3 rounded-2xl bg-[#1F3A2E] hover:bg-[#15271F] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                  >
                    {modalLoading ? <Loader2 className="w-4 h-4 animate-spin text-[#D4A373]" /> : 'Update Password'}
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
