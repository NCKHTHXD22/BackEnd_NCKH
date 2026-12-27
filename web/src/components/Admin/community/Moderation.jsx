import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { afterDecision, readList, statusOptions } from "../../../page/admin/listState";
import { Button, Facts, Field, Panel, SplitView, StatusFilter, StatusPill, useAction, useApiError, useFormat, useLoad } from "../ui";
import MiniMap from "./MiniMap";
import Photos from "./Photos";

const PAGE = 20;
const KIND = { pending: "wait", approved: "ok", rejected: "bad" };

function Detail({ item, view, texts, api, extra, act, busy }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const before = { status: item.status, rejectReason: item.rejectReason || "" };
  const undo = () => api.restore(item._id, before);

  const approve = () => act("approve", () => api.approve(item._id), { done: () => t("admin.community.approved", { place: view.place }), undo });
  const reject = () => {
    const text = reason.trim();
    if (!text) return setMissing(true);
    return act("reject", () => api.reject(item._id, text), { done: () => t("admin.community.rejected", { place: view.place, reason: text }), undo });
  };
  const reopen = () => act("reopen", () => api.restore(item._id, { status: "pending" }), { done: () => t("admin.community.reopened", { place: view.place }), undo });

  return (
    <Panel>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><h2 className="m-0 text-lg font-bold">{view.place}</h2><div className="text-admin-muted">{view.line}</div></div>
          <StatusPill kind={KIND[item.status]}>{t(`admin.common.status.${item.status}`)}</StatusPill>
        </div>
        <div className="grid gap-4 min-[700px]:grid-cols-2">
          <Photos urls={view.photos} />
          <MiniMap key={item._id} lat={view.lat} lng={view.lng} />
        </div>
        <Facts items={view.facts} />
        <div className="border-t border-admin-line pt-5">
          {item.status === "pending" ? (
            <>
              <Field label={t("admin.community.reason")} value={reason} maxLength={500} placeholder={t("admin.community.reasonHint")}
                error={missing ? t("admin.community.needReason") : undefined} onChange={(e) => { setReason(e.target.value); setMissing(false); }} />
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="primary" busy={busy === "approve"} disabled={Boolean(busy)} onClick={approve}>{t("admin.common.approve")}</Button>
                <Button variant="danger" busy={busy === "reject"} disabled={Boolean(busy)} onClick={reject}>{t("admin.common.reject")}</Button>
                {extra?.(item)}
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">{t(`${texts}.${item.status}`)}</div>
                {item.rejectReason && <div className="text-[13px] text-admin-muted">{t("admin.community.reasonWas", { reason: item.rejectReason })}</div>}
              </div>
              <div className="flex flex-wrap gap-3">
                <Button busy={busy === "reopen"} disabled={Boolean(busy)} onClick={reopen}>{t("admin.common.reopen")}</Button>
                {extra?.(item)}
              </div>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}

/**
 * Khung duyệt dùng chung cho báo cáo ngập và yêu cầu cứu trợ.
 * load(params) trả { items, total, counts }; toView(item) trả { place, line, time, photos, lat, lng, facts }.
 * api: { approve(id), reject(id, reason), restore(id, state) }; texts: khóa i18n của câu trạng thái sau khi duyệt.
 * filter: phần lọc thêm; extra(item, { act, busy }) nút thêm; editor(item, { act, busy }) thay cho chi tiết khi đang sửa.
 */
export default function Moderation({ label, load, toView, api, texts, filter, extra, editor }) {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const [params, setParams] = useSearchParams();
  const { status, page, id } = readList(params);

  const { data, error, loading, reload } = useLoad(useCallback(
    () => load({ status: status === "all" ? undefined : status, page, limit: PAGE }), [load, status, page],
  ));
  const items = data?.items;
  const selected = items?.find((i) => i._id === id) ?? items?.[0];
  const change = (set) => setParams((p) => {
    const next = new URLSearchParams(p);
    for (const [k, v] of Object.entries(set)) { if (v == null) next.delete(k); else next.set(k, v); }
    return next;
  }, { replace: true });

  const { run: act, busy } = useAction(reload);
  const decide = (key, request, texts2) => {
    const doneId = selected._id;
    return act(key, request, texts2).then((ok) => { if (ok) setParams((p) => afterDecision(p, items, doneId), { replace: true }); });
  };

  // Trang cuối vừa hết mục: lùi về trang trước
  useEffect(() => {
    if (!loading && page > 1 && items?.length === 0) {
      setParams((p) => { const next = new URLSearchParams(p); next.set("page", page - 1); return next; }, { replace: true });
    }
  }, [loading, page, items, setParams]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <StatusFilter label={t("admin.common.filterStatus")} value={status} options={statusOptions(t, data?.counts)} onChange={(next) => change({ status: next, page: null, id: null })} />
        {filter?.({ onFilter: () => change({ page: null, id: null }) })}
      </div>
      <SplitView label={label} items={items} selectedId={selected?._id} loading={loading} error={error && explain(error)} onRetry={reload}
        onSelect={(next) => change({ id: next })} page={page} pageSize={PAGE} total={data?.total ?? 0} onPageChange={(next) => change({ page: next, id: null })}
        render={(item) => {
          const view = toView(item);
          return (
            <>
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0 font-bold">{view.place}</span>
                <StatusPill kind={KIND[item.status]}>{t(`admin.common.status.${item.status}`)}</StatusPill>
              </span>
              <span className="text-admin-muted">{view.line}</span>
              <span className="text-[13px] text-admin-muted">{f.dateTime(view.time)}</span>
            </>
          );
        }}
        detail={selected && (editor?.(selected, { act, busy }) || (
          <Detail key={`${selected._id}${selected.status}`} item={selected} view={toView(selected)} texts={texts} api={api} busy={busy} act={decide}
            extra={extra && ((item) => extra(item, { act: decide, busy }))} />
        ))} />
    </>
  );
}
