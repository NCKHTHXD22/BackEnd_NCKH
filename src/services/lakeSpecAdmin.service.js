// Sửa thông số hồ trên trang quản trị, và nạp lại từ lakeSpecsData.js mà không ghi đè phần đã sửa tay.
import LakeSpec from "../core/entities/LakeSpec.js";
import ZVCurve from "../core/entities/ZVCurve.js";

const fail = (status, message) => Object.assign(new Error(message), { status });

/** Trường được phép sửa. Bỏ trống được, trừ ba mực nước. */
const NUMBERS = ["MNC", "MNDBT", "MNGC", "total_volume", "capacity_mw", "max_turbine_flow"];
const REQUIRED = ["MNC", "MNDBT", "MNGC"];

export const updateLakeSpec = async (lakeId, body, admin) => {
    const before = await LakeSpec.findOne({ lake_id: Number(lakeId) }).lean();
    if (!before) throw fail(404, "Không có hồ này");
    // Giá trị phải đúng như lúc người sửa mở biểu mẫu, nếu không sẽ đè lên thay đổi của người khác
    if (body?.updated_at && Date.parse(body.updated_at) !== before.updated_at?.getTime()) throw fail(409, "Thông số vừa được người khác thay đổi. Hãy tải lại trang rồi sửa lại.");
    const set = {};
    for (const key of NUMBERS) {
        if (body?.[key] === undefined) continue;
        const empty = body[key] === null || body[key] === "";
        const value = empty ? null : Number(body[key]);
        if (!empty && (!Number.isFinite(value) || value < 0)) throw fail(400, `${key} phải là số không âm`);
        if (empty && REQUIRED.includes(key)) throw fail(400, `${key} không được để trống`);
        if (value !== (before[key] ?? null)) set[key] = value;
    }
    const next = { ...before, ...set };
    if (!(next.MNC <= next.MNDBT && next.MNDBT <= next.MNGC)) throw fail(400, "Mực nước phải theo thứ tự: chết ≤ dâng bình thường ≤ gia cường");
    if (Number.isFinite(next.crest) && next.MNGC > next.crest) throw fail(400, `Mực nước gia cường không được cao hơn đỉnh đập (${next.crest} m)`);
    if (!Object.keys(set).length) return { before, after: before, changed: [] };

    // restore: hoàn tác đưa về đúng giá trị cũ nên trường đó không còn là "đã sửa tay"
    const touched = Object.keys(set), kept = Array.isArray(body.edited_fields) ? body.edited_fields.filter(k => NUMBERS.includes(k)) : [...new Set([...(before.edited_fields ?? []), ...touched])];
    const after = await LakeSpec.findOneAndUpdate({ lake_id: before.lake_id, updated_at: before.updated_at ?? null },
        { $set: { ...set, edited_fields: kept, edited_by: admin?.name || admin?.username, updated_at: new Date() } }, { returnDocument: "after" }).lean();
    if (!after) throw fail(409, "Thông số vừa được người khác thay đổi. Hãy tải lại trang rồi sửa lại.");
    return { before, after, changed: touched };
};

/** Ghi thông số gốc vào CSDL, giữ nguyên các trường đã sửa trên trang quản trị. Trả về từng dòng kết quả. */
export const seedLakeSpecs = async (specs, curves) => {
    const results = [];
    const edited = new Map((await LakeSpec.find({}, { lake_id: 1, edited_fields: 1 }).lean()).map(s => [s.lake_id, s.edited_fields ?? []]));
    for (const spec of specs) {
        const keep = edited.get(spec.lake_id) ?? [];
        const set = Object.fromEntries(Object.entries(spec).filter(([k]) => !keep.includes(k)));
        await LakeSpec.findOneAndUpdate({ lake_id: spec.lake_id }, { $set: { ...set, updated_at: new Date() } }, { upsert: true });
        results.push(`✅ LakeSpec: ${spec.name} (id=${spec.lake_id})${keep.length ? ` – giữ giá trị đã sửa tay: ${keep.join(", ")}` : ""}`);
    }
    for (const curve of curves) {
        await ZVCurve.findOneAndUpdate({ lake_id: curve.lake_id }, { $set: { ...curve, updated_at: new Date() } }, { upsert: true });
        results.push(`✅ ZVCurve: ${curve.name} (id=${curve.lake_id})`);
    }
    return results;
};

export const listLakeSpecs = async () => {
    const [specs, curves] = await Promise.all([LakeSpec.find({}).sort({ lake_id: 1 }).lean(), ZVCurve.distinct("lake_id")]);
    const has = new Set(curves);
    return specs.map(s => ({ ...s, has_zv: has.has(s.lake_id) }));
};
