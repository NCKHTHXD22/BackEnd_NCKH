import * as hecIngest from "../../services/hecIngest.service.js";

export const handle = fn => async (req, res) => {
    try {
        res.json((await fn(req)) ?? { success: true });
    } catch (err) {
        const known = err instanceof hecIngest.HecError;
        if (!known) console.error("❌ [HEC]", err);
        if (known && err.retryAfter) res.set("Retry-After", String(err.retryAfter));
        // Lỗi ngoài dự kiến trả 500: plugin giữ kết quả trong hàng đợi và gửi lại
        res.status(known ? err.status : 500).json({ error: known ? err.message : "Lỗi máy chủ" });
    }
};

const text = req => (Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "");

export const createHecRun = handle(req => hecIngest.createRun(text(req), req.hecOwner));
export const putHecChunk = handle(req => hecIngest.putChunk(req.params.id, req.query.chunk, text(req)));
export const completeHecRun = handle(req => hecIngest.completeRun(req.params.id));
export const listHecRuns = handle(async req => ({ runs: await hecIngest.listRuns(req.hecOwner) }));
