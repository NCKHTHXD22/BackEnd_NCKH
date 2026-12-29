import { FaTimes } from 'react-icons/fa';

const BTN = 'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-lg shadow-slate-900/10 transition-colors focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-500';
const LOOK = {
  idle: 'bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-600',
  on: 'bg-blue-600 text-white',
  alert: 'bg-white text-orange-600 hover:bg-orange-50',
  main: 'bg-gradient-to-br from-blue-600 to-sky-500 text-white',
};

/** Nút vuông nổi trên bản đồ, có tên hiện khi rê chuột. */
export function ToolButton({ icon, label, active, look = 'idle', badge, side = 'right', onClick }) {
  return (
    <div className="group relative">
      <button type="button" onClick={onClick} aria-label={badge ? `${label} (${badge})` : label} aria-pressed={active} className={`${BTN} ${LOOK[active ? 'on' : look]}`}>
        {icon}
        {badge > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full border-2 border-white bg-red-600 px-1 text-center text-[11px] font-bold leading-4 text-white">{badge}</span>}
      </button>
      <span aria-hidden="true" className={`pointer-events-none absolute top-1/2 z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-800 px-2 py-1 text-xs text-white shadow-md group-hover:sm:block ${side === 'right' ? 'left-full ml-2' : 'right-full mr-2'}`}>{label}</span>
    </div>
  );
}

/** Khung bảng: bên trái trên máy tính, ngăn dưới đáy trên điện thoại. */
export function Panel({ title, icon, onClose, closeLabel, children }) {
  return (
    <section aria-label={title} className="absolute inset-x-2 bottom-2 z-[1002] flex max-h-[62%] animate-fade-in flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white text-sm shadow-2xl shadow-blue-900/20 sm:inset-x-auto sm:bottom-auto sm:left-[var(--rail,4rem)] sm:top-16 sm:max-h-[calc(100%-6rem)] sm:w-[340px]">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-blue-100 bg-gradient-to-r from-blue-50 to-sky-50 py-1.5 pl-3 pr-1.5 font-semibold text-slate-800">
        <h2 className="flex items-center gap-2 text-sm font-semibold">{icon} {title}</h2>
        <button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-800"><FaTimes /></button>
      </header>
      <div className="overflow-y-auto overscroll-contain">{children}</div>
    </section>
  );
}
