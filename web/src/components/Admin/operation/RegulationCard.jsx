import { useTranslation } from "react-i18next";
import { Panel, useFormat } from "../ui";

/** Quy định đang áp dụng, do máy chủ xét theo ngày, mực nước và lưu lượng (src/services/lienHo.js). */
export default function RegulationCard({ reg }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!reg) return null;
  if (!reg.applicable) return <Panel title={t("admin.operation.regTitle")}><p className="m-0 text-admin-muted">{reg.reason}</p></Panel>;

  const n = (v) => f.number(v, Number.isInteger(v) ? 0 : 2);
  const range = (v) => (Array.isArray(v) ? (v[0] === v[1] ? n(v[0]) : `${n(v[0])}–${n(v[1])}`) : n(v));
  const q = reg.q_out_required;
  const rows = [
    reg.mode && [t("admin.operation.regMode"), t(`operation.regMode.${reg.mode}`, reg.mode)],
    reg.table1 && [t("operation.regTable1"), `${range(reg.table1)} m`],
    reg.table2 && [t("operation.regTable2"), `${range(reg.table2)} m`],
    reg.flow_thresholds && [t("operation.regFlow"), `${n(reg.flow_thresholds.start)} / ${range(reg.flow_thresholds.maintain)} / >${n(reg.flow_thresholds.cut)} m³/s`],
    reg.table3 && [t("operation.regTable3"), reg.table3.map((s) => `${s.station} ${range(s.range)} m`).join("; ")],
    reg.level_range && [t("operation.regAnnex3"), `${range(reg.level_range)} m${reg.level_position ? `, ${t(`admin.operation.position.${reg.level_position}`)}` : ""}`],
    q && [t("operation.regQout"), `${q.min != null ? `≥ ${n(q.min)}` : range([q.from, q.to])} m³/s`],
    reg.min_flow != null && [t("admin.operation.minFlow"), `${n(reg.min_flow)} m³/s`],
    reg.authority && [t("operation.regAuthority"), reg.authority],
  ].filter(Boolean);
  const season = reg.season === "flood" ? `${t("operation.regFlood")}, ${reg.window}` : `${t("operation.regDry")}, ${t("operation.regPeriod")} ${reg.dry_period ?? "–"}`;

  return (
    <Panel title={t("admin.operation.regTitle")} actions={<span className="text-admin-muted">{reg.decision}, {season}</span>}>
      <p className="mb-3.5 mt-0 max-w-[100ch] font-medium">{reg.reason}</p>
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-separate border-spacing-0">
            <tbody>{rows.map(([label, value]) => (
              <tr key={label}>
                <th scope="row" className="w-[45%] border-t border-admin-line-soft py-2.5 pr-4 text-left font-normal text-admin-muted">{label}</th>
                <td className="border-t border-admin-line-soft py-2.5 font-medium tabular-nums">{value}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {reg.notes?.length > 0 && <ul className="mb-0 mt-3 list-disc pl-5 text-[13px] text-admin-muted">{reg.notes.map((x) => <li key={x}>{x}</li>)}</ul>}
    </Panel>
  );
}
