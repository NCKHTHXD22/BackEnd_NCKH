import React, { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, fontFamily: 'monospace', color: '#ef4444' }}>
          <h2>Lỗi hiển thị trang</h2>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{String(this.state.error)}</pre>
          <button onClick={() => this.setState({ error: null })} style={{ marginTop: 12, padding: '8px 16px', cursor: 'pointer' }}>
            Thử lại
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
import AdminLogin from "./page/admin/Login";
import AdminRegister from "./page/admin/Register";
import AdminLayout from "./page/admin/Layout";
import Overview from "./page/admin/Overview";
import Operation from "./page/admin/Operation";
import HecReview from "./page/admin/HecReview";
import HecLibrary from "./page/admin/HecLibrary";
import HecDevices from "./page/admin/HecDevices";
import Stations from "./page/admin/Stations";
import Lakes from "./page/admin/Lakes";
import Sources from "./page/admin/Sources";
import Reports from "./page/admin/Reports";
import Relief from "./page/admin/Relief";
import Users from "./page/admin/Users";
import Admins from "./page/admin/Admins";
import AuditLog from "./page/admin/AuditLog";
import ReportsPublic from "./page/Home/Reports";
import HomePage from "./page/Home/HomePage";

// Bản đồ số 3D (CesiumJS ~4 MB) – tải lười để không làm chậm trang bản đồ 2D
const DigitalTwinPage = lazy(() => import("./features/digitalTwin/DigitalTwinPage"));
const PageLoading = () => (
  <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm animate-pulse-soft">…</div>
);

function RequireAdmin({ children }) {
  const token = localStorage.getItem("adminToken");
  if (!token) return <Navigate to="/admin/login" replace />;
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-gray-100">
        <div className="flex-1 flex flex-col">
          <Routes>
            {/* Admin auth pages (riêng, không dùng layout) */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/register" element={<AdminRegister />} />
            {/* /admin/forgot-password ẩn tạm — chưa có dịch vụ email để reset mật khẩu thật */}

            {/* Public routes — bản đồ tại root */}
            <Route path="/" element={<HomePage />} />
            <Route path="/reports" element={<ReportsPublic />} />
            <Route path="/ban-do-so" element={<Suspense fallback={<PageLoading />}><DigitalTwinPage /></Suspense>} />
            <Route path="/digital-twin" element={<Navigate to="/ban-do-so" replace />} />

            {/* Admin protected routes */}
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              }
            >
              <Route path="dashboard" element={<Overview />} />
              <Route path="operation" element={<Operation />} />
              <Route path="hec/review" element={<HecReview />} />
              <Route path="hec/library" element={<HecLibrary />} />
              <Route path="hec/devices" element={<HecDevices />} />
              <Route path="stations" element={<Stations />} />
              <Route path="lakes" element={<Lakes />} />
              <Route path="sources" element={<Sources />} />
              <Route path="reports" element={<Reports />} />
              <Route path="relief" element={<Relief />} />
              <Route path="users" element={<Users />} />
              <Route path="admins" element={<Admins />} />
              <Route path="audit" element={<AuditLog />} />
              {/* Đường dẫn cũ */}
              {["pending", "approved", "rejected"].map((status) => (
                <Route key={status} path={status} element={<Navigate to={`/admin/reports?status=${status}`} replace />} />
              ))}
              <Route index element={<Navigate to="dashboard" replace />} />
            </Route>

            {/* 404 redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

export default App;