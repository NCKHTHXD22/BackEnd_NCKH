import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import Moderation from "../../components/Admin/community/Moderation";
import PostEditor from "../../components/Admin/community/PostEditor";
import { postView } from "../../components/Admin/community/postView";
import { Button, Field, Page, useFeedback, useFormat } from "../../components/Admin/ui";
import { REPORT_TYPES } from "../../utils/reportTypes";

const API = { approve: adminApi.approvePost, reject: adminApi.rejectPost, restore: adminApi.restorePost };

export default function Reports() {
  const { t } = useTranslation();
  const f = useFormat();
  const { confirm } = useFeedback();
  const [type, setType] = useState("");
  const [editing, setEditing] = useState(null);
  const load = useCallback((params) => adminApi.posts({ ...params, type: type || undefined }), [type]);

  const remove = async (post, act) => {
    const place = postView(post, t, f).place;
    const ok = await confirm({ title: t("admin.posts.deleteTitle"), body: t("admin.posts.deleteBody", { place }), confirmLabel: t("admin.common.delete") });
    if (ok) act("delete", () => adminApi.deletePost(post._id), { done: () => t("admin.posts.deleted", { place }) });
  };
  const save = async (post, act, body, before) => {
    const ok = await act("edit", () => adminApi.updatePost(post._id, body), {
      done: () => t("admin.posts.saved"), undo: () => adminApi.updatePost(post._id, before),
    });
    if (ok) setEditing(null);
  };

  return (
    <Page title={t("admin.nav.reports")} description={t("admin.pages.reports")}>
      <Moderation label={t("admin.posts.list")} load={load} toView={(post) => postView(post, t, f)} api={API} texts="admin.posts.state"
        filter={({ onFilter }) => (
          <Field as="select" label={t("admin.posts.type")} className="w-[200px]" value={type} onChange={(e) => { setType(e.target.value); onFilter(); }}>
            <option value="">{t("admin.posts.allTypes")}</option>
            {REPORT_TYPES.map((r) => <option key={r.value} value={r.value}>{t(r.i18nKey)}</option>)}
          </Field>
        )}
        extra={(post, { act, busy }) => (
          <>
            <Button disabled={Boolean(busy)} onClick={() => setEditing(post._id)}>{t("admin.posts.edit")}</Button>
            <Button variant="link-danger" disabled={Boolean(busy)} onClick={() => remove(post, act)}>{t("admin.common.delete")}</Button>
          </>
        )}
        editor={(post, { act, busy }) => editing === post._id && (
          <PostEditor key={post._id} post={post} busy={Boolean(busy)} onCancel={() => setEditing(null)} onSave={(body, before) => save(post, act, body, before)} />
        )} />
    </Page>
  );
}
