import { useTranslation } from "react-i18next";
import { StatusPill, useFormat } from "../ui";

const KIND = { ok: "ok", look: "wait", fail: "bad" };
const CELL = "border-t border-admin-line-soft px-3 py-2.5 text-left";

/** Bảng sáu tiêu chí chấm tự động của vị trí đang xét. */
export default function RunChecks({ result, thresholds }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!result?.has_observed) return <p className="m-0 text-admin-muted">{t("admin.hec.noObserved")}</p>;

  const percent = (v) => (v == null ? "–" : `${v > 0 ? "+" : ""}${f.number(v, 1)}%`);
  const band = ({ ok, look }) => t("admin.hec.rule.band", { ok, look });
  const show = {
    nse: (v) => [f.number(v, 2), t("admin.hec.rule.nse", { ok: f.number(thresholds.nse.ok, 2), look: f.number(thresholds.nse.look, 2) })],
    volume_bias_pct: (v) => [percent(v), band(thresholds.volume_bias_pct)],
    peak_bias_pct: (v) => [percent(v), band(thresholds.peak_bias_pct)],
    peak_time_hours: (v) => [
      v == null ? "–" : v === 0 ? t("admin.hec.onTime") : t(v < 0 ? "admin.hec.early" : "admin.hec.late", { hours: f.number(Math.abs(v), 1) }),
      t("admin.hec.rule.peakTime", { hours: thresholds.peak_time_hours.ok }),
    ],
    shift_hours: (v) => [v == null ? "–" : t("admin.hec.hours", { hours: f.number(Math.abs(v)) }), t("admin.hec.rule.shift", { hours: thresholds.shift_hours.look })],
    missing_pct: (v) => [v == null ? "–" : `${f.number(v, 1)}%`, t("admin.hec.rule.missing", { percent: thresholds.missing_pct.look })],
  };
  const failed = result.items.some((i) => i.status === "fail");
  return (
    <>
      <div role="region" aria-label={t("admin.hec.checksTitle")} tabIndex={0} className="overflow-x-auto admin-focus">
        <table className="w-full min-w-[560px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>{["criterion", "result", "threshold", "rating"].map((k) => (
              <th key={k} scope="col" className="px-3 pb-2 text-left text-[13px] font-semibold text-admin-muted">{t(`admin.hec.${k}`)}</th>
            ))}</tr>
          </thead>
          <tbody>
            {result.items.map((item) => {
              const [value, rule] = show[item.key](item.value);
              return (
                <tr key={item.key}>
                  <td className={`${CELL} font-medium`}>{t(`admin.hec.check.${item.key}`)}</td>
                  <td className={`${CELL} tabular-nums`}>{value}</td>
                  <td className={`${CELL} text-admin-muted`}>{rule}</td>
                  <td className={CELL}><StatusPill kind={KIND[item.status]}>{t(`admin.hec.grade.${item.status}`)}</StatusPill></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {failed && <p className="mb-0 mt-3 rounded-lg bg-admin-bad-bg px-3.5 py-2.5 text-admin-bad">{t("admin.hec.advice")}</p>}
    </>
  );
}
