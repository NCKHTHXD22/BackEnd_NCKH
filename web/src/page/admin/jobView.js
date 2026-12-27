export const JOB_KIND = { ok: "ok", empty: "wait", late: "wait", never: "off", running: "using", error: "bad" };

/** Lịch cron → câu dễ đọc. Máy chủ chỉ dùng ba dạng: phút cố định mỗi giờ, vài phút trong giờ, và mỗi n phút. */
export const scheduleText = (cron, t) => {
  const minute = cron.split(" ")[0];
  if (minute.startsWith("*/")) return t("admin.sources.everyMinutes", { minutes: minute.slice(2) });
  const list = minute.split(",").map((m) => m.padStart(2, "0"));
  return list.length > 1 ? t("admin.sources.atMinutes", { minutes: list.join(", ") }) : t("admin.sources.atMinute", { minute: list[0] });
};
