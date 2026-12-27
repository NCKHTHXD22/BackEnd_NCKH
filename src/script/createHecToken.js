// Tạo mã truy cập cho một máy chạy plugin hec_push. Chạy: node src/script/createHecToken.js <ten-may>
import crypto from "node:crypto";

const name = process.argv[2];
if (!/^[\w-]+$/.test(name || "")) {
    console.error("Cách dùng: node src/script/createHecToken.js <ten-may>   (chữ không dấu, số, - hoặc _)");
    process.exit(1);
}
const token = crypto.randomBytes(32).toString("base64url");
const hash = crypto.createHash("sha256").update(token).digest("hex");

console.log(`Mã truy cập (chỉ hiện một lần, nhập vào máy ${name} bằng lệnh keyring):\n  ${token}\n`);
console.log(`Thêm vào .env của server (nhiều máy thì nối bằng dấu phẩy):\n  HEC_PUSH_TOKENS=${name}:${hash}`);
