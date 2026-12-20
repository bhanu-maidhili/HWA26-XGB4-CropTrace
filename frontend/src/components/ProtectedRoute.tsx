import React, { useEffect, useRef } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleDashboardPath, getRoleLabel, UserRole } from '../data/types';
import { handoverService } from '../services/handoverService';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { user, authLoading } = useAuth();
  const location = useLocation();
  const loggedDenialRef = useRef<string>('');

  const isDenied = Boolean(!authLoading && user && user.role !== allowedRole);

  useEffect(() => {
    if (!isDenied || !user) return;
    const key = `${user.id}:${location.pathname}:${allowedRole}`;
    if (loggedDenialRef.current === key) return;
    loggedDenialRef.current = key;
    void handoverService.logAuditEvent({
      actor: user,
      action: 'ACCESS_DENIED_403',
      batchId: null,
      details: {
        attempted_path: location.pathname,
        user_role: user.role,
        required_role: allowedRole,
      },
    });
  }, [isDenied, user, location.pathname, allowedRole]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF8]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#166534] border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" state={{ from: location.pathname }} replace />;
  }

  if (user.role !== allowedRole) {
    const dashboardPath = getRoleDashboardPath(user.role);
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8F6] px-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-[#E2E8E2] bg-white p-7 text-center shadow-sm space-y-4"
        >
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#DC2626]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#DC2626]">
              403 — Access Denied
            </p>
            <h1 className="font-heading text-xl font-extrabold text-[#111827]">
              Permission Required
            </h1>
            <p className="text-sm text-[#4B5563]">
              You are signed in as <strong>{getRoleLabel(user.role)}</strong>, which does not have
              permission to view the <strong>{getRoleLabel(allowedRole)}</strong> portal.
            </p>
          </div>
          <Link
            to={dashboardPath}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#166534] hover:bg-[#14532D] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition"
          >
            Back to My Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
