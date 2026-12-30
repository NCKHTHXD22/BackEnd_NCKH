import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaCheck, FaChevronDown, FaMapMarkedAlt } from 'react-icons/fa';
import { AREAS, areaUrl } from '../registry';
import useArea from '../useArea';

const STATUS_LOOK = { live: 'bg-emerald-100 text-emerald-900', sim: 'bg-amber-100 text-amber-950' };

/** Chọn khu vực trên thanh đầu trang. Đổi khu vực vẫn giữ kiểu bản đồ đang xem (2D hoặc 3D). */
export default function AreaSwitcher({ className = '' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const area = useArea();
  const box = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const away = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const choose = id => { setOpen(false); if (id !== area.id) navigate(areaUrl(pathname, id)); };

  return (
    <div ref={box} className={`relative min-w-0 ${className}`}>
      <button type="button" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(o => !o)} title={t('areas.choose')}
        className="flex h-10 max-w-full items-center gap-2 rounded-full border border-white/40 bg-white/10 pl-3 pr-3 text-left transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-3 focus-visible:outline-white">
        <FaMapMarkedAlt className="shrink-0" size={15} />
        <span className="sr-only">{t('areas.label')}</span>
        <span className="truncate text-sm font-bold">{t(`areas.${area.id}.name`)}</span>
        <FaChevronDown size={11} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-[1700] mt-2 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:mt-0 max-sm:w-auto">
          <h2 className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold">{t('areas.choose')}</h2>
          <ul>
            {AREAS.map(a => (
              <li key={a.id} className="border-b border-slate-200 last:border-0">
                <button type="button" aria-current={a.id === area.id || undefined} onClick={() => choose(a.id)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${a.id === area.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{t(`areas.${a.id}.name`)}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{t(`areas.${a.id}.about`)}</span>
                    <span className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-xs font-semibold ${STATUS_LOOK[a.status]}`}>{t(`areas.status.${a.status}`)}</span>
                  </span>
                  {a.id === area.id && <FaCheck className="mt-1 shrink-0 text-blue-700" size={14} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
