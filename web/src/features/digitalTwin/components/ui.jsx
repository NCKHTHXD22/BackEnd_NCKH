import { FaTimes } from 'react-icons/fa';

// Lớp Tailwind dùng chung cho các bảng riêng của bản đồ 3D. Nút nổi và khung bảng chung lấy từ map2d/panels/ui.jsx.

export const PANEL =
  'bg-white rounded-2xl shadow-2xl shadow-blue-900/20 overflow-hidden text-sm border border-blue-100';
export const PANEL_HEAD =
  'bg-gradient-to-r from-blue-50 to-sky-50 px-3 py-2.5 border-b border-blue-100 font-semibold flex justify-between items-center gap-2 text-slate-700';

export function CloseButton({ onClick, label }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label}
      className="w-9 h-9 shrink-0 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/70 flex items-center justify-center">
      <FaTimes size={14} />
    </button>
  );
}
