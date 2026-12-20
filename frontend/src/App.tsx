import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminLayout, BuyerLayout, FarmerLayout, TransporterLayout } from './components/PortalLayouts';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppDataProvider } from './context/AppDataContext';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { LandingAuthPage } from './features/landing/LandingAuthPage';
import { PublicTracePage } from './features/trace/PublicTracePage';

const AdminAuditLogsPage = lazy(() =>
  import('./features/admin/AdminAuditLogsPage').then((m) => ({ default: m.AdminAuditLogsPage }))
);
const AdminDashboard = lazy(() =>
  import('./features/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminIntegrityPage = lazy(() =>
  import('./features/admin/AdminIntegrityPage').then((m) => ({ default: m.AdminIntegrityPage }))
);
const BuyerDashboard = lazy(() =>
  import('./features/buyer/BuyerDashboard').then((m) => ({ default: m.BuyerDashboard }))
);
const BuyerOrders = lazy(() =>
  import('./features/buyer/BuyerOrders').then((m) => ({ default: m.BuyerOrders }))
);
const BuyerRequests = lazy(() =>
  import('./features/buyer/BuyerRequests').then((m) => ({ default: m.BuyerRequests }))
);
const BuyerVerificationPage = lazy(() =>
  import('./features/buyer/BuyerVerificationPage').then((m) => ({ default: m.BuyerVerificationPage }))
);
const Marketplace = lazy(() =>
  import('./features/buyer/Marketplace').then((m) => ({ default: m.Marketplace }))
);
const CropsPage = lazy(() =>
  import('./features/farmer/CropsPage').then((m) => ({ default: m.CropsPage }))
);
const DiseaseDetectPage = lazy(() =>
  import('./features/farmer/DiseaseDetectPage').then((m) => ({ default: m.DiseaseDetectPage }))
);
const FarmerDashboard = lazy(() =>
  import('./features/farmer/FarmerDashboard').then((m) => ({ default: m.FarmerDashboard }))
);
const FarmerIncomePage = lazy(() =>
  import('./features/farmer/FarmerIncomePage').then((m) => ({ default: m.FarmerIncomePage }))
);
const HarvestsPage = lazy(() =>
  import('./features/farmer/HarvestsPage').then((m) => ({ default: m.HarvestsPage }))
);
const LandsPage = lazy(() =>
  import('./features/farmer/LandsPage').then((m) => ({ default: m.LandsPage }))
);
const ListingsPage = lazy(() =>
  import('./features/farmer/ListingsPage').then((m) => ({ default: m.ListingsPage }))
);
const LiveMarketTrackerPage = lazy(() =>
  import('./features/farmer/LiveMarketTrackerPage').then((m) => ({ default: m.LiveMarketTrackerPage }))
);
const OrdersPage = lazy(() =>
  import('./features/farmer/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const ProcurementPage = lazy(() =>
  import('./features/farmer/ProcurementPage').then((m) => ({ default: m.ProcurementPage }))
);
const ProfilePage = lazy(() =>
  import('./features/farmer/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const QRManagementPage = lazy(() =>
  import('./features/farmer/QRManagementPage').then((m) => ({ default: m.QRManagementPage }))
);
const SettingsPage = lazy(() =>
  import('./features/farmer/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const LogHandoverPage = lazy(() =>
  import('./features/trace/LogHandoverPage').then((m) => ({ default: m.LogHandoverPage }))
);
const TransporterDashboard = lazy(() =>
  import('./features/transporter/TransporterDashboard').then((m) => ({ default: m.TransporterDashboard }))
);
const TransporterHistoryPage = lazy(() =>
  import('./features/transporter/TransporterHistoryPage').then((m) => ({ default: m.TransporterHistoryPage }))
);
const TransporterPickupQueuePage = lazy(() =>
  import('./features/transporter/TransporterPickupQueuePage').then((m) => ({ default: m.TransporterPickupQueuePage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-8 text-sm font-semibold text-[#166534]">
      Loading...
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelectorAll('main').forEach((el) => {
      el.scrollTop = 0;
      const scrollParent = el.closest('.overflow-y-auto, .md\\:overflow-y-auto');
      if (scrollParent) scrollParent.scrollTop = 0;
      if (el.parentElement) el.parentElement.scrollTop = 0;
    });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppDataProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<LandingAuthPage />} />
                <Route path="/trace/:batchId" element={<PublicTracePage />} />
                <Route
                  path="/handover-scan"
                  element={
                    <ProtectedRoute allowedRole="transporter">
                      <Navigate to="/transporter/handover" replace />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/farmer"
                  element={
                    <ProtectedRoute allowedRole="farmer">
                      <FarmerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/farmer/dashboard" replace />} />
                  <Route path="dashboard" element={<FarmerDashboard />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="lands" element={<LandsPage />} />
                  <Route path="crops" element={<CropsPage />} />
                  <Route path="disease-detect" element={<DiseaseDetectPage />} />
                  <Route path="disease-history" element={<Navigate to="/farmer/disease-detect#history" replace />} />
                  <Route path="harvests" element={<HarvestsPage />} />
                  <Route path="qr" element={<QRManagementPage />} />
                  <Route path="listings" element={<ListingsPage />} />
                  <Route path="market-tracker" element={<LiveMarketTrackerPage />} />
                  <Route path="procurement" element={<ProcurementPage />} />
                  <Route path="orders" element={<OrdersPage />} />
                  <Route path="income" element={<FarmerIncomePage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                <Route
                  path="/buyer"
                  element={
                    <ProtectedRoute allowedRole="buyer">
                      <BuyerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/buyer/dashboard" replace />} />
                  <Route path="dashboard" element={<BuyerDashboard />} />
                  <Route path="marketplace" element={<Marketplace />} />
                  <Route path="verify" element={<BuyerVerificationPage />} />
                  <Route path="disease-detect" element={<DiseaseDetectPage />} />
                  <Route path="requests" element={<BuyerRequests />} />
                  <Route path="orders" element={<BuyerOrders />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                <Route
                  path="/transporter"
                  element={
                    <ProtectedRoute allowedRole="transporter">
                      <TransporterLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/transporter/dashboard" replace />} />
                  <Route path="dashboard" element={<TransporterDashboard />} />
                  <Route path="pickups" element={<TransporterPickupQueuePage />} />
                  <Route path="handover" element={<LogHandoverPage />} />
                  <Route path="history" element={<TransporterHistoryPage />} />
                </Route>

                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRole="admin">
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                  <Route path="integrity" element={<AdminIntegrityPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AppDataProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
