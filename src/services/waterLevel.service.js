import { waterLevelRepo } from "../infrastructure/repositories/waterLevel.repo.js";

const LEVELS = ["level1", "level2", "level3"];

/** Ngưỡng báo động phải tăng dần I ≤ II ≤ III; ngưỡng sửa tay được đánh dấu để đồng bộ PCTT không ghi đè. */
export const checkThresholds = data => {
    if (!data?.thresholds) return data;
    const values = LEVELS.map(k => data.thresholds[k] ?? null).map(v => (v === null || v === "" ? null : Number(v)));
    const known = values.filter(v => v !== null);
    if (known.some(v => !Number.isFinite(v)) || known.some((v, i) => i && v < known[i - 1])) {
        throw Object.assign(new Error("Ngưỡng báo động phải tăng dần: I ≤ II ≤ III"), { status: 400 });
    }
    return { ...data, thresholds: Object.fromEntries(LEVELS.map((k, i) => [k, values[i]])), thresholds_edited: data.thresholds_edited ?? true, thresholds_updated_at: new Date() };
};

export const waterLevelService = {
    getAll: () => waterLevelRepo.findAll(),
    getById: (id) => waterLevelRepo.findById(id),
    create: (data) => waterLevelRepo.create(data),
    update: (id, data) => waterLevelRepo.update(id, checkThresholds(data)),
    delete: (id) => waterLevelRepo.delete(id)
};
