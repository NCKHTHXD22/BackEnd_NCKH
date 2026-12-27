import { useTranslation } from "react-i18next";
import { FaBars, FaSignOutAlt } from "react-icons/fa";
import { Button } from "../ui";

export default function Topbar({ current, onMenu, menuRef, navOpen, onLogout }) {
  const { t, i18n } = useTranslation();
  const toggleLang = () => {
    const next = i18n.language === "vi" ? "en" : "vi";
    i18n.changeLanguage(next);
    localStorage.setItem("lang", next);
  };
  return (
    <header className="flex min-h-[64px] shrink-0 items-center gap-2 border-b border-admin-line bg-white px-4 py-2 min-[900px]:gap-3 min-[900px]:px-8">
      <button ref={menuRef} type="button" onClick={onMenu} aria-label={t("admin.shell.openNav")} aria-expanded={navOpen} aria-controls="admin-nav"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-admin-control bg-white admin-focus min-[900px]:hidden">
        <FaBars aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 text-admin-muted">
        {current && (
          <>
            <span className="hidden min-[900px]:inline">{t(`admin.groups.${current.group}`)}<span aria-hidden="true"> / </span></span>
            <span className="font-semibold text-admin-ink">{t(`admin.nav.${current.item}`)}</span>
          </>
        )}
      </div>
      <Button onClick={toggleLang} aria-label={t("admin.shell.switchLang")}>
        <span className={i18n.language === "vi" ? "" : "font-normal text-admin-muted"}>VI</span>
        <span aria-hidden="true">/</span>
        <span className={i18n.language === "vi" ? "font-normal text-admin-muted" : ""}>EN</span>
      </Button>
      <Button onClick={onLogout}>
        <FaSignOutAlt aria-hidden="true" className="min-[600px]:hidden" />
        <span className="sr-only min-[600px]:not-sr-only">{t("admin.shell.logout")}</span>
      </Button>
    </header>
  );
}
