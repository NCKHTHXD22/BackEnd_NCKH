// Ô type="number" của trình duyệt bỏ mất dấu phẩy ("26,5" thành 265), nên số thập phân nhập bằng ô chữ rồi tự đọc.
export const DECIMAL_PATTERN = "\\s*-?\\d+([.,]\\d+)?\\s*";

/** "26,5" hoặc "26.5" → 26.5; ô trống → null; không phải số → NaN */
export const parseDecimal = (text) => {
  const s = String(text ?? "").trim();
  if (!s) return null;
  return /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : NaN;
};

/** Số đang lưu → chữ trong ô, theo dấu thập phân của ngôn ngữ đang chọn */
export const toDecimalText = (value, language) => (value == null ? "" : language === "vi" ? String(value).replace(".", ",") : String(value));
