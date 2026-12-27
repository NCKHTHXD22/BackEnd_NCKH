/** Lỗi có mã HTTP dành cho API HEC. Plugin gửi lại khi gặp 409; các mã 4xx khác là bị từ chối. */
export class HecError extends Error {
    constructor(status, message, { retryAfter } = {}) {
        super(message);
        this.status = status;
        this.retryAfter = retryAfter;
    }
}
