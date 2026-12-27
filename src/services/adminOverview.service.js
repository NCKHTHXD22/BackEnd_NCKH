import FloodPost from "../core/entities/FloodPost.js";
import Help from "../core/entities/Help.js";
import Admin from "../core/entities/Admin.js";
import User from "../core/entities/User.js";
import InflowLake from "../core/entities/InflowLake.js";
import LakeSpec from "../core/entities/LakeSpec.js";
import { pendingCount } from "./hec/review.service.js";
import { listJobs } from "./jobs.service.js";

/** Số việc đang chờ, dùng cho huy hiệu ở thanh bên và khối đầu trang tổng quan. */
export const waiting = async () => {
    const [hec, posts, help, admins] = await Promise.all([
        pendingCount(), FloodPost.countDocuments({ status: "pending" }), Help.countDocuments({ status: "pending" }), Admin.countDocuments({ status: "pending" }),
    ]);
    return { hec, posts, help, admins };
};

const VN = 7 * 3600e3;
/** Đầu tuần (thứ Hai), đầu tháng, đầu năm theo giờ Việt Nam. */
export const periodStarts = (now = new Date()) => {
    const vn = new Date(now.getTime() + VN);
    const at = (y, m, d) => new Date(Date.UTC(y, m, d) - VN);
    const y = vn.getUTCFullYear(), m = vn.getUTCMonth(), d = vn.getUTCDate();
    return { week: at(y, m, d - ((vn.getUTCDay() + 6) % 7)), month: at(y, m, 1), year: at(y, 0, 1) };
};

export const overview = async () => {
    const since = periodStarts();
    const count = from => User.countDocuments({ createdAt: { $gte: from } });
    const [todo, posts, week, month, year, lakes, specs, jobs] = await Promise.all([
        waiting(),
        FloodPost.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
        count(since.week), count(since.month), count(since.year),
        InflowLake.find({}, { Id_Lake: 1, name: 1, htl: 1, qvao: 1, luuluongxa: 1, lastUpdate: 1 }).lean(),
        LakeSpec.find({}, { lake_id: 1, name: 1, MNC: 1, MNDBT: 1, MNGC: 1 }).lean(),
        listJobs(),
    ]);
    const spec = new Map(specs.map(s => [s.lake_id, s]));
    return {
        waiting: todo,
        posts: Object.fromEntries(["pending", "approved", "rejected"].map(s => [s, posts.find(p => p._id === s)?.n ?? 0])),
        new_users: { week, month, year },
        lakes: lakes.filter(l => spec.has(l.Id_Lake)).map(l => {
            const s = spec.get(l.Id_Lake);
            return { lake_id: l.Id_Lake, htl: l.htl, q_in: l.qvao, q_out: l.luuluongxa, time: l.lastUpdate, MNC: s.MNC, MNDBT: s.MNDBT, MNGC: s.MNGC };
        }),
        jobs,
    };
};
