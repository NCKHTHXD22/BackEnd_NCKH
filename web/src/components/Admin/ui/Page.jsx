/** Khung một tab: tiêu đề trang, mô tả ngắn, nút bên phải. */
export function Page({ title, description, actions, children }) {
  return (
    <div className="flex flex-col gap-5 px-4 pb-10 pt-6 min-[900px]:px-8 min-[900px]:pt-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-2xl font-bold leading-tight tracking-[-0.01em]">{title}</h1>
          {description && <p className="mb-0 mt-1 max-w-[84ch] text-pretty text-admin-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

/** Khối nội dung nền trắng, viền mảnh. */
export function Panel({ title, actions, className = "", children }) {
  return (
    <section className={`rounded-[10px] border border-admin-line bg-white px-5 py-5 min-[900px]:px-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-base font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
