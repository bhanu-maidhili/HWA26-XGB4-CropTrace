import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminLayout, BuyerLayout, FarmerLayout, TransporterLayout } from './components/PortalLayouts';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppDataProvider } from './context/AppDataContext';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { AdminAuditLogsPage } from './features/admin/AdminAuditLogsPage';
import { AdminDashboard } from './features/admin/AdminDashboard';
import { AdminIntegrityPage } from './features/admin/AdminIntegrityPage';
import { BuyerDashboard } from './features/buyer/BuyerDashboard';
import { BuyerOrders } from './features/buyer/BuyerOrders';
import { BuyerRequests } from './features/buyer/BuyerRequests';
import { BuyerVerificationPage } from './features/buyer/BuyerVerificationPage';
import { Marketplace } from './features/buyer/Marketplace';
import { CropsPage } from './features/farmer/CropsPage';
import { DiseaseDetectPage } from './features/farmer/DiseaseDetectPage';
import { FarmerDashboard } from './features/farmer/FarmerDashboard';
import { FarmerIncomePage } from './features/farmer/FarmerIncomePage';
import { HarvestsPage } from './features/farmer/HarvestsPage';
import { LandsPage } from './features/farmer/LandsPage';
import { ListingsPage } from './features/farmer/ListingsPage';
import { LiveMarketTrackerPage } from './features/farmer/LiveMarketTrackerPage';
import { OrdersPage } from './features/farmer/OrdersPage';
import { ProcurementPage } from './features/farmer/ProcurementPage';
import { ProfilePage } from './features/farmer/ProfilePage';
import { QRManagementPage } from './features/farmer/QRManagementPage';
import { SettingsPage } from './features/farmer/SettingsPage';
import { LandingAuthPage } from './features/landing/LandingAuthPage';
import { LogHandoverPage } from './features/trace/LogHandoverPage';
import { PublicTracePage } from './features/trace/PublicTracePage';
import { TransporterDashboard } from './features/transporter/TransporterDashboard';
import { TransporterHistoryPage } from './features/transporter/TransporterHistoryPage';
import { TransporterPickupQueuePage } from './features/transporter/TransporterPickupQueuePage';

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
        </BrowserRouter>
      </AppDataProvider>
    </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
