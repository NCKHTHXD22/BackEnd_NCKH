/** Bộ lọc trạng thái kèm số lượng. options: [{ value, label, count? }] */
export default function StatusFilter({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)}
            className={`min-h-[44px] whitespace-nowrap rounded-lg border px-3.5 text-sm font-semibold admin-focus ${
              on ? "border-admin-primary bg-admin-using-bg text-admin-using" : "border-admin-control bg-white text-admin-off hover:bg-admin-bg"
            }`}>
            {o.label}{o.count != null && ` (${o.count})`}
          </button>
        );
      })}
    </div>
  );
}
