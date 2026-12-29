/** Thanh chức năng của bản đồ 3D: cột bên trái trên máy tính, thanh dưới đáy trên điện thoại. Mỗi nút luôn có tên. */
export default function ToolRail({ groups, label }) {
  return (
    <nav aria-label={label} className="relative z-[1000] flex shrink-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] sm:absolute sm:left-3 sm:top-3 sm:w-[4.5rem] sm:flex-col sm:rounded-2xl sm:border-0 sm:p-1 sm:shadow-lg sm:shadow-slate-900/20">
      {groups.map((items, i) => (
        <div key={i} className={`flex flex-auto sm:flex-col sm:gap-0.5 ${i ? 'sm:mt-1 sm:border-t sm:border-slate-200 sm:pt-1' : ''}`}>
          {items.map(({ id, icon, name, title, badge, active, onClick }) => (
            <button key={id} type="button" onClick={onClick} title={title} aria-pressed={active} aria-label={badge ? `${title} (${badge})` : title}
              className={`relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[11px] font-semibold leading-none transition-colors focus-visible:outline focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 sm:w-full sm:flex-none sm:rounded-xl ${active ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'}`}>
              <span className="relative text-lg">
                {icon}
                {badge > 0 && <span className="absolute -right-3.5 -top-2 min-w-[1.125rem] rounded-full border-2 border-white bg-red-600 px-0.5 text-center text-[10px] font-bold leading-[0.95rem] text-white">{badge}</span>}
              </span>
              <span className="whitespace-nowrap">{name}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
