// Mức cảnh báo của hồ → loại nhãn và khóa i18n admin.operation.state.*
const LEVEL_KIND = { danger: "bad", warning: "wait", watch: "wait", low: "off", ok: "ok", normal: "ok" };
export const levelKind = (level) => LEVEL_KIND[level] ?? "off";
export const levelKey = (level) => (level === "ok" ? "normal" : level);
