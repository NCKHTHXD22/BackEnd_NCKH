// Liệt kê thông báo duyệt/từ chối báo cáo ẩn danh từng bị lưu thành thông báo công khai (user = null).
// CHỈ ĐỌC, không xóa gì. Chạy: node src/script/listLeakedNotifications.js
import mongoose from "mongoose";
import { connectDB } from "../api/config/database.js";
import Notification from "../core/entities/Notification.js";

export const LEAKED = { user: null, type: { $in: ["post_approved", "post_rejected"] } };

if (process.argv[1]?.endsWith("listLeakedNotifications.js")) {
    await connectDB();
    const rows = await Notification.find(LEAKED).sort({ createdAt: -1 }).lean();
    console.log(`${rows.length} thông báo bị lộ:`);
    for (const r of rows) console.log(`${r._id}  ${r.createdAt?.toISOString()}  ${r.type}  ${r.content}`);
    console.log("\nMuốn xóa thì lọc collection notifications bằng đúng điều kiện:", JSON.stringify(LEAKED));
    await mongoose.disconnect();
}
