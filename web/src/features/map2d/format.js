import { useTranslation } from 'react-i18next';

/** Số và giờ theo ngôn ngữ đang chọn; không có số liệu thì là dấu gạch. */
export function useMapFormat() {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-GB' : 'vi-VN';
  const number = (v, digits = 2) => (v == null ? '–' : v.toLocaleString(locale, { maximumFractionDigits: digits }));
  const time = v => (v ? new Date(v).toLocaleString(locale, { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '–');
  const clock = v => (v ? new Date(v).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : '–');
  return { number, time, clock };
}
