import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FeedbackContext } from "./feedback";
import Button from "./Button";

const UNDO_MS = 9000;
const PLAIN_MS = 7000;
const TOAST_BUTTON = "min-h-[44px] rounded-lg text-white admin-focus";

function ConfirmDialog({ title, body, confirmLabel, onClose }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
  }, []);
  // Esc phát sự kiện "cancel"; để React gỡ hộp thoại thay vì trình duyệt tự đóng
  return (
    <dialog ref={ref} aria-labelledby="admin-confirm-title" onCancel={(e) => { e.preventDefault(); onClose(false); }}
      className="w-[calc(100vw-32px)] max-w-[440px] rounded-[10px] border border-admin-line bg-white p-6 text-sm text-admin-ink backdrop:bg-admin-side/60">
      <h2 id="admin-confirm-title" className="m-0 text-base font-semibold">{title}</h2>
      {body && <p className="mb-0 mt-2 text-admin-muted">{body}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button autoFocus onClick={() => onClose(false)}>{t("admin.common.cancel")}</Button>
        <Button variant="danger" onClick={() => onClose(true)}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}

export default function FeedbackProvider({ children }) {
  const { t } = useTranslation();
  const [toast, setToast] = useState(null);       // { id, message, undo }
  const [question, setQuestion] = useState(null); // { title, body, confirmLabel, resolve }

  const notify = useCallback((message, { undo } = {}) => setToast({ id: Symbol(), message, undo }), []);
  const confirm = useCallback((q) => new Promise((resolve) => setQuestion({ ...q, resolve })), []);
  const api = useMemo(() => ({ notify, confirm }), [notify, confirm]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? UNDO_MS : PLAIN_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const undo = async () => {
    const { undo: revert } = toast;
    setToast(null);
    try {
      await revert();
      notify(t("admin.common.undone"));
    } catch {
      notify(t("admin.common.undoFailed"));
    }
  };

  return (
    <FeedbackContext.Provider value={api}>
      {children}
      {/* Vùng role=status luôn có mặt để trình đọc màn hình đọc được thông báo mới */}
      <div role="status" className="fixed right-4 top-[76px] z-50 max-w-[calc(100vw-32px)]">
        {toast && (
          <div className="flex items-center gap-3 rounded-[10px] bg-admin-ink py-2 pl-[18px] pr-2 text-white">
            <span>{toast.message}</span>
            {toast.undo && (
              <button type="button" onClick={undo} className={`${TOAST_BUTTON} whitespace-nowrap bg-admin-side-line px-3.5 font-semibold`}>
                {t("admin.common.undo")}
              </button>
            )}
            <button type="button" onClick={() => setToast(null)} aria-label={t("admin.common.closeToast")}
              className={`${TOAST_BUTTON} w-11 shrink-0 text-xl leading-none`}>×</button>
          </div>
        )}
      </div>
      {question && (
        <ConfirmDialog {...question} onClose={(ok) => { question.resolve(ok); setQuestion(null); }} />
      )}
    </FeedbackContext.Provider>
  );
}
