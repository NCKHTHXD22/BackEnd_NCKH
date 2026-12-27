import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AdminFrame from "../../components/Admin/shell/AdminFrame";
import Sidebar from "../../components/Admin/shell/Sidebar";
import Topbar from "../../components/Admin/shell/Topbar";
import { findNav } from "../../components/Admin/shell/nav";
import useWaitingCounts from "../../components/Admin/shell/useWaitingCounts";
import { FeedbackProvider } from "../../components/Admin/ui";
import { ADMIN_UNAUTHORIZED, removeAdminToken } from "../../services/auth";

export default function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const counts = useWaitingCounts(pathname);
  const [navOpen, setNavOpen] = useState(false);
  const mainRef = useRef(null);
  const menuRef = useRef(null);
  const closeRef = useRef(null);

  const leave = useCallback((state) => {
    removeAdminToken();
    navigate("/admin/login", { replace: true, state });
  }, [navigate]);

  // Phiên hết hạn: axiosClient báo khi API quản trị trả 401
  useEffect(() => {
    const onExpired = () => leave({ expired: true });
    window.addEventListener(ADMIN_UNAUTHORIZED, onExpired);
    return () => window.removeEventListener(ADMIN_UNAUTHORIZED, onExpired);
  }, [leave]);

  useEffect(() => { mainRef.current?.scrollTo(0, 0); }, [pathname]);

  const closeNav = useCallback(() => setNavOpen(false), []);

  useEffect(() => {
    if (!navOpen) return;
    const menuButton = menuRef.current;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") closeNav(); };
    // Mở rộng cửa sổ qua 900 px thì thanh bên thành cột cố định, không còn che nội dung
    const wide = window.matchMedia("(min-width: 900px)");
    const onWide = () => setNavOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      menuButton?.focus(); // chạy sau khi nội dung hết inert
    };
  }, [navOpen, closeNav]);

  return (
    <AdminFrame className="flex h-dvh overflow-hidden bg-admin-bg">
      <FeedbackProvider>
        <Sidebar open={navOpen} onClose={closeNav} closeRef={closeRef} counts={counts} />
        {navOpen && (
          <button type="button" tabIndex={-1} aria-label={t("admin.shell.closeNav")} onClick={closeNav}
            className="fixed inset-0 z-30 bg-admin-ink/50 min-[900px]:hidden" />
        )}
        <div className="flex min-w-0 flex-1 flex-col" inert={navOpen}>
          <Topbar current={findNav(pathname)} onMenu={() => setNavOpen(true)} menuRef={menuRef} navOpen={navOpen} onLogout={() => leave()} />
          <main ref={mainRef} className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </FeedbackProvider>
    </AdminFrame>
  );
}
