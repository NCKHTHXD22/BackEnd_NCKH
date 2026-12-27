import { useCallback, useRef, useState } from "react";
import { useFeedback } from "./feedback";
import useApiError from "./useApiError";

/**
 * Chạy một thao tác thay đổi: khóa nút trong lúc gửi, báo kết quả, gọi onDone, kèm Hoàn tác nếu có.
 * run(key, () => request, { done: (result) => message, undo: (result) => request }) – trả result, hoặc undefined khi lỗi.
 */
export default function useAction(onDone) {
  const { notify } = useFeedback();
  const explain = useApiError();
  const [busy, setBusy] = useState(null);
  const sending = useRef(false);

  const run = useCallback(async (key, request, { done, undo } = {}) => {
    if (sending.current) return undefined;
    sending.current = true;
    setBusy(key);
    try {
      const result = await request();
      notify(done(result), undo && { undo: async () => { await undo(result); await onDone?.(); } });
      await onDone?.(result);
      return result ?? true;
    } catch (error) {
      notify(explain(error));
      if (error?.response?.status === 409) await onDone?.();
      return undefined;
    } finally {
      sending.current = false;
      setBusy(null);
    }
  }, [notify, explain, onDone]);

  return { run, busy };
}
