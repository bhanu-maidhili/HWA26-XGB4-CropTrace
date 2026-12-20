import React, { useState } from 'react';
import { Bell, CheckCheck, Globe, HelpCircle, Lock, RotateCcw } from 'lucide-react';
import { BackToDashboard } from '../../components/BackToDashboard';
import { triggerOnboardingTour } from '../../components/OnboardingGuideModal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguagePreference } from '../../data/types';
import { filterNotificationsForRole } from '../../utils/format';
import { normalizeFarmerDistrict, translateDistrictText, translateNotificationItem } from '../../utils/translateData';

export function SettingsPage() {
  const { user, updateUser, changePassword } = useAuth();
  const { lang: currentLang, setLang, t } = useLanguage();
  const {
    data,
    updateFarmerProfile,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  } = useAppData();

  const isBuyer = user?.role === 'buyer';
  const visibleNotifications = filterNotificationsForRole(
    data.notifications,
    user?.role ?? 'farmer',
    user?.name
  );
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdStatus, setPwdStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [resetNotice, setResetNotice] = useState(false);

  const handleLanguageChange = (lang: LanguagePreference) => {
    setLang(lang);
    if (!isBuyer) {
      updateFarmerProfile({ language: lang });
    }
    updateUser({ language: lang });
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      setPwdStatus({ ok: false, message: t.settings.pwdMismatch });
      return;
    }
    const res = await changePassword(currentPwd, newPwd);
    setPwdStatus(res);
    if (res.ok) {
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
              {t.settings.title}
            </h1>
            <p className="text-sm text-[#4B5563]">
              {t.settings.subtitle}
            </p>
          </div>
        </div>
        <PageVoiceButton text={t.voiceScripts.settings} className="self-start" />
      </div>

      {/* Notification Centre */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-[#111827]">
            <Bell className="h-5 w-5 text-[#166534]" />
            {t.settings.notificationCentre}
          </h2>
          <button
            type="button"
            onClick={() => markAllNotificationsRead()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534] hover:underline"
          >
            <CheckCheck className="h-4 w-4" />
            {t.settings.markAllAsRead}
          </button>
        </div>

        <div className="mt-3 divide-y divide-[#E2E8E2]">
          {visibleNotifications.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#4B5563]">{t.settings.noAlerts}</p>
          ) : (
            visibleNotifications.map((n) => {
              const localizedN = translateNotificationItem(n, currentLang);
              return (
              <div
                key={n.id}
                className={`py-3 px-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  n.read ? '' : 'bg-[#DCFCE7]/35'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-[#111827]">{localizedN.title}</p>
                  <p className="text-xs text-[#4B5563]">{localizedN.description}</p>
                  <p className="text-[11px] text-[#4B5563] mt-0.5">{localizedN.timestamp}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="self-start sm:self-center rounded-lg border border-[#166534] px-3 py-1 text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7] transition"
                  >
                    {t.settings.markRead}
                  </button>
                )}
              </div>
              );
            })
          )}
        </div>
      </section>

      {/* Account & Language Settings + Password Management */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card space-y-4">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-[#111827]">
            <Globe className="h-5 w-5 text-[#166534]" />
            {t.settings.accountLangTitle}
          </h2>

          <div>
            <p className="text-xs font-semibold text-[#4B5563] mb-2">{t.settings.interfaceLang}</p>
            <div className="grid grid-cols-3 rounded-xl bg-[#F1F5F1] p-1 gap-1">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  currentLang === 'en' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('te')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  currentLang === 'te' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563]'
                }`}
              >
                తెలుగు
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('hi')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  currentLang === 'hi' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563]'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3.5 text-xs space-y-1">
            <p className="font-semibold text-[#111827]">
              {t.settings.accountEmail}: {user?.email || data.farmerProfile.email}
            </p>
            <p className="text-[#4B5563]">
              {t.settings.registeredDistrict}:{' '}
              {translateDistrictText(
                isBuyer
                  ? user?.district || ''
                  : normalizeFarmerDistrict(
                      user?.businessOrVillage || data.farmerProfile.businessOrVillage,
                      user?.district || data.farmerProfile.district
                    ),
                currentLang
              )}
            </p>
          </div>

          <div className="pt-2 border-t border-[#E2E8E2] flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setResetNotice(true);
                setTimeout(() => setResetNotice(false), 3000);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-semibold text-[#111827] transition"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.settings.restoreDemo}
            </button>
            <button
              type="button"
              onClick={triggerOnboardingTour}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/30 bg-[#DCFCE7]/50 hover:bg-[#DCFCE7] px-3.5 py-2 text-xs font-bold text-[#166534] transition"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {t.onboarding.replayBtn}
            </button>
            {resetNotice && (
              <p className="w-full mt-1 text-xs font-semibold text-[#059669]">
                {t.settings.demoRestored}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-[#111827]">
            <Lock className="h-5 w-5 text-[#166534]" />
            {t.settings.passwordTitle}
          </h2>

          <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                {t.settings.currentPassword}
              </label>
              <input
                type="password"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                {t.settings.newPassword}
              </label>
              <input
                type="password"
                required
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                {t.settings.confirmNewPassword}
              </label>
              <input
                type="password"
                required
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
              />
            </div>

            {pwdStatus && (
              <p
                className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                  pwdStatus.ok
                    ? 'bg-[#D1FAE5] text-[#059669]'
                    : 'bg-[#FEE2E2] text-[#DC2626]'
                }`}
              >
                {pwdStatus.message}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-sm font-bold text-white transition"
            >
              {t.settings.updatePassword}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
