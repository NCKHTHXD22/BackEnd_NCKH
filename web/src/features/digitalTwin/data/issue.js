// Lúc phát báo của gói dự báo 24 giờ: chuỗi giờ Việt Nam, không kèm múi giờ.
export const issuedAt = s => new Date(`${s.slice(0, 19)}+07:00`);
export const isExpired = (s, hours = 24) => Date.now() - issuedAt(s).getTime() > hours * 3600e3;
