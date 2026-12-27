import ExcelJS from "exceljs";
import HecSeries from "../../core/entities/HecSeries.js";
import { clean, timeAt } from "./series.js";
import { HecError } from "./error.js";

const EXCEL_ROWS = 1_048_576;
const VN = 7 * 3600e3;
// Bảng tính lưu ngày không kèm múi giờ nên cộng sẵn 7 giờ và ghi rõ ở tiêu đề cột
const vnDate = t => new Date(t + VN);
const vnText = t => vnDate(t).toISOString().slice(0, 19).replace("T", " ");
// Tên vị trí do máy ngoài gửi lên: không để bảng tính hiểu là công thức
const safe = s => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
const csvCell = s => (/[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);

/** Ghép các chuỗi có thể khác bước thời gian theo một cột thời điểm chung, trả về từng dòng một. */
function* rows(series) {
    const at = series.map(() => 0);
    for (;;) {
        let t = Infinity;
        series.forEach((s, k) => { if (at[k] < s.values.length) t = Math.min(t, timeAt(s, at[k])); });
        if (t === Infinity) return;
        yield [t, ...series.map((s, k) => (at[k] < s.values.length && timeAt(s, at[k]) === t ? clean(s.values[at[k]++]) : null))];
    }
}

export const fileName = (run, ext) => `${run.run_name}_${vnText(run.executed_at.getTime()).slice(0, 10)}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").replace(/[^\w-]+/g, "_") + `.${ext}`;

/** Ghi thẳng ra luồng trả lời, đúng bước thời gian gốc. */
export const exportRun = async (run, format, res) => {
    const series = await HecSeries.find({ run_id: run._id }).sort({ index: 1 }).lean();
    if (!series.length) throw new HecError(404, "Bộ số liệu này không có chuỗi nào");
    const heads = ["Thời điểm (giờ Việt Nam)", ...series.map(s => safe(`${s.location} / ${s.parameter} (${s.unit ?? ""})`))];
    res.set("Content-Disposition", `attachment; filename="${fileName(run, format)}"`);

    if (format === "csv") {
        res.type("text/csv; charset=utf-8");
        let buffer = `\uFEFF${heads.map(csvCell).join(",")}\r\n`;
        for (const [t, ...values] of rows(series)) {
            buffer += `${vnText(t)},${values.map(v => v ?? "").join(",")}\r\n`;
            if (buffer.length > 1 << 16) {
                if (!res.write(buffer)) await new Promise(r => { res.once("drain", r); res.once("close", r); });
                if (res.destroyed) return;
                buffer = "";
            }
        }
        res.end(buffer);
        return;
    }

    res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    const book = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: res });
    const info = book.addWorksheet("Thông tin");
    info.columns = [{ width: 26 }, { width: 60 }];
    for (const row of [
        ["Dự án", safe(run.project ?? "")], ["Lần chạy", safe(run.run_name ?? "")], ["Phần mềm", `${run.engine} ${run.engine_version ?? ""}`],
        ["Chạy mô hình lúc", vnText(run.executed_at.getTime())], ["Kỳ tính từ", vnText(run.period_start.getTime())], ["Kỳ tính đến", vnText(run.period_end.getTime())],
        ["Số chuỗi", series.length],
    ]) info.addRow(row).commit();
    info.commit();

    let sheet, n = 0, part = 0;
    const open = () => {
        sheet = book.addWorksheet(part ? `Số liệu ${part + 1}` : "Số liệu", { views: [{ state: "frozen", ySplit: 1 }] });
        sheet.columns = heads.map((_, i) => ({ width: i ? 22 : 24, ...(i ? {} : { style: { numFmt: "dd/mm/yyyy hh:mm" } }) }));
        sheet.addRow(heads).commit();
        n = 1; part++;
    };
    open();
    for (const [t, ...values] of rows(series)) {
        if (n === EXCEL_ROWS) { sheet.commit(); open(); }
        sheet.addRow([vnDate(t), ...values]).commit();
        n++;
        // Nhường vòng lặp sự kiện để máy chủ vẫn trả lời yêu cầu khác khi xuất tệp lớn
        if (n % 5000 === 0) { await new Promise(setImmediate); if (res.destroyed) return; }
    }
    sheet.commit();
    await book.commit();
};
