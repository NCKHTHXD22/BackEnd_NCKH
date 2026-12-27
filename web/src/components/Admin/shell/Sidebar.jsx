import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import logo from "../../../assets/images/Logo_V1_transparent.png";
import { NAV } from "./nav";

const FOOT = "flex min-h-[44px] flex-1 items-center rounded-lg px-3 text-admin-side-text no-underline admin-focus hover:text-white";

/** Từ 900 px trở lên là cột cố định; hẹp hơn thì là danh mục trượt ra khi bấm nút. */
export default function Sidebar({ open, onClose, closeRef, counts }) {
  const { t } = useTranslation();
  return (
    <aside id="admin-nav"
      className={`${open ? "flex" : "hidden"} fixed inset-y-0 left-0 z-40 w-[264px] max-w-[85vw] shrink-0 flex-col gap-3.5 overflow-y-auto bg-admin-side px-3 py-[18px] text-admin-side-text [scrollbar-color:theme(colors.admin.side-line)_transparent] [scrollbar-width:thin] min-[900px]:static min-[900px]:flex`}>
      <div className="flex items-center gap-3 px-2">
        <img src={logo} alt="" className="h-11 w-11 rounded-full bg-white object-contain" />
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold leading-tight text-white">{t("admin.brand.title")}</div>
          <div className="text-[13px] text-admin-side-muted">{t("admin.brand.basin")}</div>
        </div>
        <button ref={closeRef} type="button" onClick={onClose} aria-label={t("admin.shell.closeNav")}
          className="h-11 w-11 shrink-0 rounded-lg text-xl leading-none text-white admin-focus min-[900px]:hidden">×</button>
      </div>

      <nav aria-label={t("admin.shell.navLabel")} className="flex flex-col gap-2.5">
        {NAV.map((group) => (
          <div key={group.id} className="flex flex-col gap-0.5">
            <div className="px-3 pb-1 text-[13px] text-admin-side-muted">{t(`admin.groups.${group.id}`)}</div>
            {group.items.map((item) => (
              <NavLink key={item.id} to={item.path} onClick={onClose}
                className={({ isActive }) =>
                  `flex min-h-[42px] items-center gap-3 rounded-lg px-3 no-underline admin-focus ${
                    isActive ? "bg-admin-primary font-semibold text-white" : "font-medium text-admin-side-text hover:text-white"
                  }`}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                  <path d={item.icon} />
                </svg>
                <span className="flex-1">{t(`admin.nav.${item.id}`)}</span>
                {counts[item.badge] > 0 && (
                  <span className="min-w-[22px] rounded-full bg-admin-badge px-[7px] py-px text-center text-[13px] font-bold text-admin-badge-text">
                    {counts[item.badge]}
                    <span className="sr-only"> {t("admin.shell.waiting")}</span>
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="mt-auto flex gap-1 border-t border-admin-side-line pt-3">
        <Link to="/" className={FOOT}>{t("admin.shell.map2d")}</Link>
        <Link to="/ban-do-so" className={FOOT}>{t("admin.shell.map3d")}</Link>
      </div>
    </aside>
  );
}
