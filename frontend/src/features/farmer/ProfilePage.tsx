import React, { useEffect, useState } from 'react';
import { Building2, Camera, CheckCircle2, MapPin, Phone, User } from 'lucide-react';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { compressImageToMaxKB } from '../../utils/imageCompress';
import { normalizeFarmerDistrict, translateDistrictText } from '../../utils/translateData';

export function ProfilePage() {
  const { data, updateFarmerProfile } = useAppData();
  const { user, updateUser } = useAuth();
  const { lang, t } = useLanguage();

  const isBuyer = user?.role === 'buyer';
  const activeProfile = isBuyer && user ? user : data.farmerProfile;
  const resolvedDistrict = isBuyer
    ? activeProfile.district
    : normalizeFarmerDistrict(activeProfile.businessOrVillage, activeProfile.district);

  const [name, setName] = useState(activeProfile.name);
  const [locationOrHub, setLocationOrHub] = useState(activeProfile.businessOrVillage);
  const [district, setDistrict] = useState(resolvedDistrict);
  const [phone, setPhone] = useState(activeProfile.phone);
  const [email, setEmail] = useState(activeProfile.email);
  const [avatarUrl, setAvatarUrl] = useState(activeProfile.avatarUrl || '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(activeProfile.name);
    setLocationOrHub(activeProfile.businessOrVillage);
    setDistrict(resolvedDistrict);
    setPhone(activeProfile.phone);
    setEmail(activeProfile.email);
    setAvatarUrl(activeProfile.avatarUrl || '');
  }, [activeProfile.id, activeProfile.name, activeProfile.businessOrVillage, resolvedDistrict, activeProfile.phone, activeProfile.email, activeProfile.avatarUrl]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setAvatarUrl(compressed);
    } catch {
      // ignore invalid image
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const patch = {
      name: name.trim(),
      businessOrVillage: locationOrHub.trim(),
      district: district.trim(),
      phone: phone.trim(),
      email: email.trim(),
      avatarUrl,
    };
    if (!isBuyer) {
      updateFarmerProfile(patch);
    }
    try {
      await updateUser(patch);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      // handled gracefully without crashing UI
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-2">
            <BackToDashboard />
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
                {isBuyer ? t.profile.buyerProfile : t.profile.myProfile}
              </h1>
              <p className="text-sm text-[#4B5563]">
                {isBuyer ? t.profile.buyerSubtitle : t.profile.farmerSubtitle}
              </p>
            </div>
          </div>
          <PageVoiceButton text={t.voiceScripts.profile} className="self-start" />
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8] p-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#E2E8E2] bg-[#DCFCE7] flex items-center justify-center text-[#166534]">
              {avatarUrl ? (
                <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
              ) : isBuyer ? (
                <Building2 className="h-9 w-9" />
              ) : (
                <User className="h-9 w-9" />
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-[#111827]">{name}</p>
              <p className="text-xs text-[#4B5563]">
                {translateDistrictText(locationOrHub, lang)} • {translateDistrictText(district, lang)}
              </p>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#166534] bg-white px-3 py-1.5 text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7]/50 transition">
                <Camera className="h-3.5 w-3.5" />
                {t.profile.uploadPhoto}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#111827] mb-3">
              <MapPin className="h-4 w-4 text-[#166534]" />
              {isBuyer ? t.profile.businessHub : t.profile.personalInfo}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {isBuyer ? t.profile.businessName : t.profile.fullName}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {isBuyer ? t.profile.deliveryHub : t.profile.villageMandal}
                </label>
                <input
                  type="text"
                  required
                  value={locationOrHub}
                  onChange={(e) => setLocationOrHub(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.profile.districtState}
                </label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#111827] mb-3">
              <Phone className="h-4 w-4 text-[#166534]" />
              {t.profile.contactDetails}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.profile.mobileNumber}
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.profile.emailAddress}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              className="rounded-xl bg-[#166534] hover:bg-[#14532D] px-6 py-2.5 text-sm font-bold text-white transition"
            >
              {t.profile.saveChanges}
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#059669]">
                <CheckCircle2 className="h-4 w-4" />
                {t.profile.profileUpdated}
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
