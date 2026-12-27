import { useMemo } from "react";
import { useTranslation } from "react-i18next";

const TIME_ZONE = "Asia/Ho_Chi_Minh";
const NONE = "–";

/** Số theo ngôn ngữ đang chọn (vi: 2.380,5), giờ luôn theo Việt Nam. */
export function createFormat(language) {
  const locale = language === "vi" ? "vi-VN" : "en-GB";
  const dateTime = new Intl.DateTimeFormat(locale, {
    timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const date = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric" });
  const dayMonth = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit" });
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  const asDate = (value) => {
    const d = value == null || value === "" ? null : new Date(value);
    return d && !Number.isNaN(d.getTime()) ? d : null;
  };

  return {
    number: (value, digits = 0) =>
      value == null || value === "" || !Number.isFinite(Number(value))
        ? NONE
        : Number(value).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }),
    dateTime: (value) => {
      const d = asDate(value);
      if (!d) return NONE;
      const p = Object.fromEntries(dateTime.formatToParts(d).map((x) => [x.type, x.value]));
      return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
    },
    date: (value) => {
      const d = asDate(value);
      return d ? date.format(d) : NONE;
    },
    dayMonth: (value) => dayMonth.format(new Date(value)),
    hour: (value) => hour.format(new Date(value)),
  };
}

export default function useFormat() {
  const { i18n } = useTranslation();
  return useMemo(() => createFormat(i18n.language), [i18n.language]);
}
