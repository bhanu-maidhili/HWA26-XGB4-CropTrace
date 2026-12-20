import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  IndianRupee,
  Menu,
  QrCode,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LanguageSelector } from '../../components/LanguageSelector';
import { Logo } from '../../components/Logo';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getRoleDashboardPath, UserRole } from '../../data/types';
import { parseAuthIdentifier } from '../../services/authService';
import { RateLimitError } from '../../utils/rateLimiter';
import { GuestAIDetectModal } from './GuestAIDetectModal';
import { HowItWorks } from './HowItWorks';

type AuthMode = 'login' | 'register' | 'forgot';

export function LandingAuthPage() {
  const { login, register, verifySignupOtp, resendSignupOtp, demoLogin, resetPassword } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [role, setRole] = useState<UserRole>('farmer');
  const [mode, setMode] = useState<AuthMode>('login');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [district, setDistrict] = useState('');
  const [otpPending, setOtpPending] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState('');

  const [resetIdentifier, setResetIdentifier] = useState('ramesh.naidu@croptrace.in');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const focusLoginCard = (e: React.MouseEvent) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    document.getElementById('auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => emailInputRef.current?.focus(), 250);
  };

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    setError('');
    setResetSuccess('');
    setOtpPending(false);
    setOtpNotice('');
    if (mode === 'login') {
      setIdentifier('');
      setPassword('');
    } else if (mode === 'forgot') {
      setResetIdentifier(
        nextRole === 'farmer'
          ? 'ramesh.naidu@croptrace.in'
          : nextRole === 'buyer'
          ? 'procurement@freshmart.in'
          : nextRole === 'transporter'
          ? 'logistics@croptrace.in'
          : 'admin@croptrace.in'
      );
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setResetSuccess('');
    setOtpPending(false);
    setOtpCode('');
    setOtpNotice('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (nextMode === 'register') {
      setPassword('');
      setConfirmPassword('');
      setIdentifier('');
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setTimeout(() => {
          document.getElementById('auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
      }
    } else if (nextMode === 'login') {
      setIdentifier('');
      setPassword('');
    } else {
      setResetIdentifier(
        role === 'farmer'
          ? 'ramesh.naidu@croptrace.in'
          : role === 'buyer'
          ? 'procurement@freshmart.in'
          : role === 'transporter'
          ? 'logistics@croptrace.in'
          : 'admin@croptrace.in'
      );
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  const navigateByRole = (targetRole: UserRole) => {
    navigate(getRoleDashboardPath(targetRole));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetSuccess('');

    if (mode === 'forgot') {
      if (newPassword !== confirmNewPassword) {
        setError(t.auth.newPwdMismatch);
        return;
      }
      setSubmitting(true);
      try {
        const res = await resetPassword(resetIdentifier, newPassword);
        if (!res.ok) {
          setError(res.message);
          return;
        }
        setResetSuccess(res.message);
        setNewPassword('');
        setConfirmNewPassword('');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register' && otpPending) {
      setSubmitting(true);
      setOtpNotice('');
      try {
        const verified = await verifySignupOtp({
          email: pendingEmail,
          token: otpCode,
          role,
          name: role === 'buyer' ? businessName.trim() || name.trim() : name.trim(),
          businessOrVillage: role === 'buyer' ? businessName.trim() : undefined,
          district,
        });
        navigateByRole(verified.role);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to verify OTP.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      setError(t.auth.pwdMismatch);
      return;
    }

    const parsedId = parseAuthIdentifier(identifier);
    if (parsedId.kind === 'invalid') {
      setError('Enter a valid email address or 10-digit mobile number.');
      return;
    }

    if (mode === 'register' && password.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const authed = await login({ role, identifier, password });
        navigateByRole(authed.role);
      } else {
        const res = await register({
          role,
          name: role === 'buyer' ? businessName.trim() || name.trim() : name.trim(),
          businessOrVillage: role === 'buyer' ? businessName.trim() : undefined,
          district,
          identifier,
          password,
        });
        if (res.needsEmailOtp) {
          setPendingEmail(res.email);
          setOtpCode('');
          setOtpNotice('');
          setOtpPending(true);
        } else if (res.user) {
          navigateByRole(res.user.role);
        }
      }
    } catch (err) {
      if (err instanceof RateLimitError || (err as { status?: number })?.status === 429) {
        setError(`429: ${err instanceof Error ? err.message : 'Too Many Requests — please wait a few seconds.'}`);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to complete request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setOtpNotice('');
    setSubmitting(true);
    try {
      await resendSignupOtp(pendingEmail);
      setOtpNotice(t.auth.otpResent);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = (targetRole: UserRole) => {
    const authed = demoLogin(targetRole);
    navigateByRole(authed.role);
  };

  const inputCls =
    'w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] transition-all duration-200 focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-1';

  return (
    <div className="relative min-h-screen flex flex-col bg-transparent overflow-x-hidden">
      {/* Continuous fixed golden-hour farmland background + light mist veil */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src="/images/crop-field.jpg"
          alt=""
          className="h-full w-full object-cover object-center"
        />
      </div>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-gradient-to-b lg:bg-gradient-to-r from-[#F8FAF8]/90 via-[#F8FAF8]/[0.65] to-[#F8FAF8]/[0.25]"
      />

      {/* Top Navbar */}
      <header className="relative z-10 mx-auto w-full max-w-7xl px-4 py-3 sm:py-4 sm:px-6">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <Logo to="/" />

          <div className="flex items-center gap-2 sm:gap-4">
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5">
              <a
                href="#how-it-works"
                className="text-sm font-semibold text-[#111827] hover:text-[#166534] transition-colors duration-200 rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                {t.nav.howItWorks}
              </a>
              <a
                href="#features"
                className="text-sm font-semibold text-[#111827] hover:text-[#166534] transition-colors duration-200 rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                {t.nav.features}
              </a>
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#166534] hover:underline rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {t.nav.aiDetect}
              </button>
              <a
                href="#auth-card"
                onClick={focusLoginCard}
                className="inline-flex min-h-[40px] items-center rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
              >
                {t.nav.signIn}
              </a>
            </nav>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8E2] bg-white text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="mt-3 rounded-2xl border border-[#E2E8E2] bg-white p-4 shadow-lg md:hidden space-y-2">
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#F1F5F1]"
            >
              {t.nav.howItWorks}
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#F1F5F1]"
            >
              {t.nav.features}
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setAiModalOpen(true);
              }}
              className="flex w-full min-h-[44px] items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#166534] hover:bg-[#DCFCE7]/50"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {t.nav.aiDetect}
            </button>
            <a
              href="#auth-card"
              onClick={focusLoginCard}
              className="block rounded-xl bg-[#166534] px-3 py-2.5 text-center text-sm font-semibold text-white"
            >
              {t.nav.signIn}
            </a>
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1 bg-transparent">
        {/* Above-the-Fold Split Hero */}
        <section className="mx-auto max-w-7xl px-4 pt-4 pb-10 sm:px-6 lg:py-6">
          <div className="grid grid-cols-1 items-start lg:items-center gap-6 lg:gap-8 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <h1 className="animate-fade-up font-heading text-3xl font-extrabold tracking-tight text-[#111827] sm:text-5xl leading-[1.14]">
                {t.hero.titlePrefix}{' '}
                <span className="text-[#166534]">{t.hero.titleHighlight}</span>
              </h1>

              <ul className="mt-6 sm:mt-8 space-y-3 max-w-md opacity-100">
                <li className="flex items-center gap-3 opacity-100">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
                    <IndianRupee className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm sm:text-base font-bold text-[#111827]">
                    {t.hero.feat1Title}
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm sm:text-base font-bold text-[#111827]">
                    {t.hero.feat2Title}
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
                    <QrCode className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm sm:text-base font-bold text-[#111827]">
                    {t.hero.feat3Title}
                  </span>
                </li>
              </ul>

              <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E8E2] bg-white px-5 py-3 text-sm font-semibold text-[#111827] shadow-sm hover:bg-[#F1F5F1] active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                >
                  {t.hero.learnMore}
                  <ArrowDown className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                </a>
                <PageVoiceButton text={t.voiceScripts.landing} />
              </div>
            </div>

            {/* Right Login / Register / Forgot Password Card */}
            <div id="auth-card" className="lg:col-span-5">
              <div className="rounded-2xl border border-[#E2E8E2] bg-white p-4 sm:p-6 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight text-[#111827]">
                    {mode === 'login'
                      ? t.auth.loginTitle
                      : mode === 'register'
                      ? t.auth.registerTitle
                      : t.auth.resetTitle}
                  </h2>
                  <LanguageSelector compact />
                </div>
                <p className="mt-0.5 text-xs text-[#4B5563]">
                  {mode === 'forgot'
                    ? t.auth.forgotSubtitle
                    : role === 'farmer'
                    ? t.auth.farmerSubtitle
                    : role === 'buyer'
                    ? t.auth.buyerSubtitle
                    : role === 'transporter'
                    ? t.auth.transporterSubtitle
                    : t.auth.adminSubtitle}
                </p>

                {/* Role segmented toggle (4 roles) */}
                <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-[#F1F5F1] p-1">
                  <button
                    type="button"
                    onClick={() => handleRoleSwitch('farmer')}
                    className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs sm:text-sm font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                      role === 'farmer'
                        ? 'bg-[#166534] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {t.auth.farmer}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoleSwitch('buyer')}
                    className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs sm:text-sm font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                      role === 'buyer'
                        ? 'bg-[#D97706] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {t.auth.buyer}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoleSwitch('transporter')}
                    className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                      role === 'transporter'
                        ? 'bg-[#166534] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {t.auth.transporter}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoleSwitch('admin')}
                    className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                      role === 'admin'
                        ? 'bg-[#111827] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {t.auth.admin}
                  </button>
                </div>

                <form onSubmit={handleSubmit} className={`mt-3.5 ${mode === 'register' ? 'space-y-2.5' : 'space-y-3.5'}`}>
                  {mode === 'forgot' ? (
                    <>
                      <div>
                        <label htmlFor="reset-identifier" className="block text-xs font-semibold text-[#111827] mb-1">
                          {t.auth.emailOrMobile}
                        </label>
                        <input
                          id="reset-identifier"
                          ref={emailInputRef}
                          type="text"
                          required
                          value={resetIdentifier}
                          onChange={(e) => setResetIdentifier(e.target.value)}
                          placeholder={t.auth.identifierPlaceholder}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label htmlFor="reset-new-password" className="block text-xs font-semibold text-[#111827] mb-1">
                          {t.auth.newPassword}
                        </label>
                        <input
                          id="reset-new-password"
                          type="password"
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder={t.auth.newPasswordPlaceholder}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label htmlFor="reset-confirm-password" className="block text-xs font-semibold text-[#111827] mb-1">
                          {t.auth.confirmPassword}
                        </label>
                        <input
                          id="reset-confirm-password"
                          type="password"
                          required
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder={t.auth.confirmNewPasswordPlaceholder}
                          className={inputCls}
                        />
                      </div>
                    </>
                  ) : mode === 'register' && otpPending ? (
                    <>
                      <div className="rounded-xl border border-[#DCFCE7] bg-[#F8FAF8] p-3.5 text-xs text-[#111827] space-y-1">
                        <p className="font-bold text-[#166534]">{t.auth.otpTitle}</p>
                        <p className="text-[#4B5563]">
                          {t.auth.otpSubtitle}{' '}
                          <span className="font-semibold text-[#111827]">{pendingEmail}</span>
                        </p>
                      </div>
                      <div>
                        <label htmlFor="reg-email-otp" className="block text-xs font-semibold text-[#111827] mb-1">
                          {t.auth.otpLabel}
                        </label>
                        <input
                          id="reg-email-otp"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          required
                          autoFocus
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder={t.auth.otpPlaceholder}
                          className={`${inputCls} text-center tracking-[0.35em] font-bold`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleResendOtp}
                          className="font-semibold text-[#166534] hover:underline disabled:opacity-60"
                        >
                          {t.auth.resendOtp}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpPending(false);
                            setError('');
                            setOtpNotice('');
                          }}
                          className="font-semibold text-[#4B5563] hover:text-[#111827] hover:underline"
                        >
                          {t.auth.editDetails}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {mode === 'register' && (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label htmlFor="reg-name" className="block text-xs font-semibold text-[#111827] mb-1">
                                {t.auth.fullName}
                              </label>
                              <input
                                id="reg-name"
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder={role === 'farmer' ? t.auth.namePlaceholderFarmer : t.auth.namePlaceholderBuyer}
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label htmlFor="reg-district" className="block text-xs font-semibold text-[#111827] mb-1">
                                {t.auth.districtCity}
                              </label>
                              <input
                                id="reg-district"
                                type="text"
                                required
                                value={district}
                                onChange={(e) => setDistrict(e.target.value)}
                                placeholder={t.auth.districtPlaceholder}
                                className={inputCls}
                              />
                            </div>
                          </div>
                          {role === 'buyer' && (
                            <div>
                              <label htmlFor="reg-business" className="block text-xs font-semibold text-[#111827] mb-1">
                                {t.auth.businessName}
                              </label>
                              <input
                                id="reg-business"
                                type="text"
                                required
                                value={businessName}
                                onChange={(e) => setBusinessName(e.target.value)}
                                placeholder={t.auth.businessPlaceholder}
                                className={inputCls}
                              />
                            </div>
                          )}
                        </>
                      )}

                      <div>
                        <label htmlFor="auth-identifier" className="block text-xs font-semibold text-[#111827] mb-1">
                          {t.auth.emailOrMobile}
                        </label>
                        <input
                          id="auth-identifier"
                          ref={emailInputRef}
                          type="text"
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder={t.auth.identifierPlaceholder}
                          className={inputCls}
                        />
                      </div>

                      <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : ''}>
                        <div>
                          <label htmlFor="auth-password" className="block text-xs font-semibold text-[#111827] mb-1">
                            {t.auth.password}
                          </label>
                          <div className="relative">
                            <input
                              id="auth-password"
                              type={showPassword ? 'text' : 'password'}
                              required
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={t.auth.passwordPlaceholder}
                              className={`${inputCls} pr-10`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#6B7280] hover:text-[#111827] focus-visible:outline-none focus-visible:text-[#166534]"
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                            </button>
                          </div>
                        </div>

                        {mode === 'register' && (
                          <div>
                            <label htmlFor="reg-confirm-password" className="block text-xs font-semibold text-[#111827] mb-1">
                              {t.auth.confirmPassword}
                            </label>
                            <div className="relative">
                              <input
                                id="reg-confirm-password"
                                type={showConfirmPassword ? 'text' : 'password'}
                                required
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder={t.auth.confirmPasswordPlaceholder}
                                className={`${inputCls} pr-10`}
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmPassword((v) => !v)}
                                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#6B7280] hover:text-[#111827] focus-visible:outline-none focus-visible:text-[#166534]"
                              >
                                {showConfirmPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {error && (
                    <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                      {error}
                    </p>
                  )}

                  {(resetSuccess || otpNotice) && (
                    <p role="status" className="flex items-start gap-2 rounded-xl bg-[#D1FAE5] px-3 py-2 text-xs font-semibold text-[#047857]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{resetSuccess || otpNotice}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[44px] rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] disabled:opacity-60 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                  >
                    {mode === 'login' && t.auth.signIn}
                    {mode === 'register' && (otpPending ? t.auth.verifyOtp : t.auth.createAccount)}
                    {mode === 'forgot' && t.auth.updatePassword}
                  </button>
                </form>

                {/* Auth secondary links directly below primary CTA */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {mode === 'login' && (
                    <>
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="font-semibold text-[#4B5563] hover:text-[#166534] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded"
                      >
                        {t.auth.forgotPassword}
                      </button>
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-semibold text-[#166534] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded"
                      >
                        {t.auth.noAccount} <span className="font-bold">{t.auth.register}</span>
                      </button>
                    </>
                  )}

                  {mode === 'register' && (
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="inline-flex items-center gap-1 font-semibold text-[#166534] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.auth.alreadyRegistered}
                    </button>
                  )}

                  {mode === 'forgot' && (
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="inline-flex items-center gap-1 font-semibold text-[#166534] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.auth.backToSignIn}
                    </button>
                  )}
                </div>

                {/* Clean 2x2 Demo buttons directly below */}
                <div className="mt-3 border-t border-[#E2E8E2] pt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDemo('farmer')}
                    className="min-h-[40px] rounded-xl border-2 border-[#166534] bg-white px-2 py-1.5 text-[11px] sm:text-xs font-bold text-[#166534] hover:bg-[#DCFCE7] active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                  >
                    {t.auth.demoFarmer}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('buyer')}
                    className="min-h-[40px] rounded-xl border-2 border-[#B45309] bg-white px-2 py-1.5 text-[11px] sm:text-xs font-bold text-[#B45309] hover:bg-[#FEF3C7] active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] focus-visible:ring-offset-2"
                  >
                    {t.auth.demoBuyer}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('transporter')}
                    className="min-h-[40px] rounded-xl border-2 border-[#166534]/70 bg-[#F8FAF8] px-2 py-1.5 text-[11px] font-bold text-[#166534] hover:bg-[#DCFCE7] active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                  >
                    {t.auth.demoTransporter}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('admin')}
                    className="min-h-[40px] rounded-xl border-2 border-[#111827]/70 bg-[#F8FAF8] px-2 py-1.5 text-[11px] font-bold text-[#111827] hover:bg-[#E2E8E2]/60 active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2"
                  >
                    {t.auth.demoAdmin}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <HowItWorks />
      </main>

      <GuestAIDetectModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        onAuthNavigate={(targetMode) => {
          switchMode(targetMode);
          document.getElementById('auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => emailInputRef.current?.focus(), 250);
        }}
      />
    </div>
  );
}
