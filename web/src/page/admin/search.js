const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

/** Có chứa từ cần tìm không; không phân biệt hoa thường và dấu tiếng Việt. */
export const matches = (query, ...texts) => plain(texts.join(" ")).includes(plain(query).trim());
