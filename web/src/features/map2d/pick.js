/** Chuỗi theo ngôn ngữ từ tệp dữ liệu: `name` / `name_en`. */
export const pick = (obj, key, lang) => (lang === 'en' && obj?.[`${key}_en`]) || obj?.[key];
