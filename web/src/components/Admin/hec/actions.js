import adminApi from "../../../api/adminApi";

/** Trạng thái hiển thị của một bộ: loại nhãn và khóa i18n admin.hec.status.*. */
export const runStatus = (run) => {
  if (run.review_status === "approved") return run.is_active ? { kind: "using", key: "using" } : { kind: "ok", key: "approved" };
  return run.review_status === "rejected" ? { kind: "bad", key: "rejected" } : { kind: "wait", key: "pending" };
};

const review = (run, body) => adminApi.reviewHecRun(run._id, { ...body, updatedAt: run.updatedAt });

/** Đưa bộ số liệu về đúng trạng thái trước thao tác, kể cả bản đang dùng của hồ bị thay chỗ. */
export const undoReview = async (before, { run, previous_active }) => {
  if (before.review_status === "pending") await review(run, { decision: "reopen" });
  else if (before.review_status === "rejected") await review(run, { decision: "reject", note: before.review_note });
  else {
    await review(run, {
      decision: "approve", lake_id: before.lake_id, lake_location: before.lake_location, note: before.review_note, activate: before.is_active,
    });
  }
  if (previous_active) {
    const previous = await adminApi.hecRun(previous_active._id);
    await adminApi.activateHecRun(previous._id, previous.updatedAt);
  }
};

export const downloadRun = async (run) => {
  const { data } = await adminApi.exportHecRun(run._id);
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${run.run_name}_${run.executed_at.slice(0, 10)}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
