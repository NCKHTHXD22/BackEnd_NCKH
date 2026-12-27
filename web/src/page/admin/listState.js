// Trạng thái danh sách nằm trên thanh địa chỉ: ?status=&page=&id=. Dùng chung cho duyệt dữ liệu HEC, báo cáo ngập, cứu trợ.
const STATUSES = ["pending", "approved", "rejected", "all"];

export const readList = (params) => ({
  status: STATUSES.includes(params.get("status")) ? params.get("status") : "pending",
  page: Math.max(1, Number.parseInt(params.get("page"), 10) || 1),
  id: params.get("id"),
});

export const statusOptions = (t, counts) =>
  STATUSES.map((value) => ({
    value,
    label: t(`admin.common.status.${value}`),
    count: counts && (value === "all" ? counts.pending + counts.approved + counts.rejected : counts[value]),
  }));

/** Quyết định xong thì mở mục kế tiếp trong danh sách và cuộn lên đầu. */
export const afterDecision = (params, items, doneId) => {
  const at = items?.findIndex((i) => i._id === doneId) ?? -1;
  const next = at < 0 ? null : items[at + 1] ?? items[at - 1];
  const result = new URLSearchParams(params);
  if (next) result.set("id", next._id); else result.delete("id");
  document.querySelector("main")?.scrollTo(0, 0);
  return result;
};
