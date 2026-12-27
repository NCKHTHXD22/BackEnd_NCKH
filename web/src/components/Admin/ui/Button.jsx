import { Link } from "react-router-dom";

const BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold no-underline " +
  "admin-focus disabled:cursor-not-allowed disabled:opacity-60";

// Mỗi vùng chỉ có một nút primary
const VARIANT = {
  primary: "border border-admin-primary bg-admin-primary px-[18px] text-white [&:not(:disabled)]:hover:bg-admin-primary-dark",
  secondary: "border border-admin-control bg-white px-4 text-admin-ink [&:not(:disabled)]:hover:bg-admin-bg",
  danger: "border border-admin-danger-line bg-white px-4 text-admin-danger [&:not(:disabled)]:hover:bg-admin-bad-bg",
  link: "px-2 text-admin-primary [&:not(:disabled)]:hover:underline",
  "link-danger": "px-2 text-admin-danger [&:not(:disabled)]:hover:underline",
};

export default function Button({ variant = "secondary", to, busy = false, disabled = false, className = "", ...props }) {
  const cls = `${BASE} ${VARIANT[variant]} ${className}`;
  if (to) return <Link to={to} className={cls} {...props} />;
  return <button type="button" className={cls} disabled={disabled || busy} aria-busy={busy || undefined} {...props} />;
}
