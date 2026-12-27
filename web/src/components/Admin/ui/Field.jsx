import { useId } from "react";
import { DECIMAL_PATTERN } from "./decimal";

const CONTROL =
  "min-h-[44px] w-full rounded-lg border bg-white px-3 text-sm font-normal text-admin-ink placeholder:text-admin-muted " +
  "admin-focus disabled:bg-admin-bg disabled:text-admin-muted";

/** Ô nhập có nhãn. as: "input" | "select" | "textarea"; select thì truyền <option> làm children. type="decimal": số nhận cả dấu phẩy. */
export default function Field({ label, hint, error, as: Control = "input", className = "", type, ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold text-admin-ink">{label}</label>
      <Control
        id={id}
        className={`${CONTROL} ${Control === "textarea" ? "py-2.5" : ""} ${error ? "border-admin-danger" : "border-admin-field"}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...(type === "decimal" ? { type: "text", inputMode: "decimal", autoComplete: "off", pattern: DECIMAL_PATTERN } : type && { type })}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} role={error ? "alert" : undefined}
          className={`m-0 text-[13px] ${error ? "font-semibold text-admin-danger" : "text-admin-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}
