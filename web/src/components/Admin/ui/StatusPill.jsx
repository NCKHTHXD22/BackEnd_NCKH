const KIND = {
  wait: "bg-admin-wait-bg text-admin-wait",
  ok: "bg-admin-ok-bg text-admin-ok",
  using: "bg-admin-using-bg text-admin-using",
  bad: "bg-admin-bad-bg text-admin-bad",
  off: "bg-admin-off-bg text-admin-off",
};

/** Nhãn trạng thái: luôn có chữ, không chỉ có màu. */
export default function StatusPill({ kind, children, className = "" }) {
  return (
    <span className={`inline-flex h-fit items-center whitespace-nowrap rounded-full px-2.5 py-[3px] text-[13px] font-semibold ${KIND[kind]} ${className}`}>
      {children}
    </span>
  );
}
