/** Lưới "nhãn – giá trị". items: [{ label, value }]; columns: 2 hoặc 3 */
export default function Facts({ items, columns = 2 }) {
  return (
    <dl className={`m-0 grid grid-cols-1 gap-x-6 gap-y-3.5 ${columns === 3 ? "min-[700px]:grid-cols-3" : "min-[500px]:grid-cols-2"}`}>
      {items.map((f) => (
        <div key={f.label} className="min-w-0">
          <dt className="text-[13px] text-admin-muted">{f.label}</dt>
          <dd className="m-0 break-words font-medium">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
