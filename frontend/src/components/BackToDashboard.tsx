import { ArrowLeft } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getRoleDashboardPath } from '../data/types';

export function BackToDashboard() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const dashboardPath = user
    ? getRoleDashboardPath(user.role)
    : pathname.startsWith('/buyer')
    ? '/buyer/dashboard'
    : pathname.startsWith('/transporter')
    ? '/transporter/dashboard'
    : pathname.startsWith('/admin')
    ? '/admin/dashboard'
    : '/farmer/dashboard';

  return (
    <Link
      to={dashboardPath}
      className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#DCFCE7]/60 hover:border-[#166534]/40 px-2.5 py-1 text-xs font-semibold text-[#166534] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
    >
      <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t.sidebar.farmer.dashboard}</span>
    </Link>
  );
}
