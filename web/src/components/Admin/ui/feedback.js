import { createContext, useContext } from "react";

export const FeedbackContext = createContext(null);

/**
 * { notify, confirm } dùng trong khu quản trị, thay alert/confirm/prompt của trình duyệt.
 * notify(message, { undo }) – undo là hàm (async) đưa về trạng thái trước; có undo thì thông báo giữ 9 giây.
 * confirm({ title, body, confirmLabel }) – trả Promise<boolean>.
 */
export const useFeedback = () => useContext(FeedbackContext);
