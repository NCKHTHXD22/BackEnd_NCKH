import { LAKE_MAPPING, PARAMETER } from "../../api/config/hec.js";

// "Q_ve DM", "q-Ve-dm" và "Q về ĐM" là một tên
export const plain = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Gợi ý hồ và vị trí từ tên lần chạy. Không khớp thì lấy vị trí có thực đo, để người duyệt tự chọn hồ. */
export const suggestLake = (runName, series) => {
    const names = [...new Set(series.filter(s => s.parameter === PARAMETER.model).map(s => s.location))];
    for (const name of names) {
        const hit = LAKE_MAPPING.find(m => plain(m.run) === plain(runName) && plain(m.location) === plain(name));
        if (hit) return { lake_id: hit.lake_id, lake_location: name };
    }
    // Lần chạy bị đổi tên nhưng vị trí thì vẫn đúng tên riêng
    for (const name of names) {
        const hit = LAKE_MAPPING.filter(m => plain(m.location) === plain(name));
        if (hit.length === 1 && plain(name) !== "qvao") return { lake_id: hit[0].lake_id, lake_location: name };
    }
    const observed = new Set(series.filter(s => s.parameter === PARAMETER.observed).map(s => s.location));
    return { lake_id: undefined, lake_location: names.find(n => observed.has(n)) ?? names[0] };
};
