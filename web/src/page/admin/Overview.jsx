import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { Button, ErrorState, Loading, Page, Panel, StatusPill, useApiError, useFeedback, useFormat, useLakes, useLoad } from "../../components/Admin/ui";
import { JOB_KIND } from "./jobView";

const TODO = [
  { key: "hec", to: "/admin/hec/review" },
  { key: "posts", to: "/admin/reports" },
  { key: "help", to: "/admin/relief" },
  { key: "admins", to: "/admin/admins" },
];
// Bốn hồ lớn vận hành theo Quyết định 2138
const MAIN_LAKES = [1, 2, 3, 4];
const POSTS = [["pending", "bg-admin-bar-wait"], ["approved", "bg-admin-bar-ok"], ["rejected", "bg-admin-bar-bad"]];
const JOBS_SHOWN = 4;

export default function Overview() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { notify } = useFeedback();
  const { lakeName } = useLakes();
  const { data, error, loading, reload } = useLoad(adminApi.overview);

  const refresh = () => { reload(); notify(t("admin.overview.reloaded")); };
  const actions = <Button busy={loading} onClick={refresh}>{t("admin.overview.reload")}</Button>;
  const header = { title: t("admin.nav.dashboard"), description: t("admin.pages.dashboard"), actions };
  if (!data) return <Page {...header}>{error ? <ErrorState message={explain(error)} onRetry={reload} /> : <Loading />}</Page>;

  const lakes = MAIN_LAKES.map((id) => data.lakes.find((l) => l.lake_id === id)).filter(Boolean);
  const mostPosts = Math.max(1, ...POSTS.map(([k]) => data.posts[k]));

  return (
    <Page {...header}>
      <Panel title={t("admin.overview.todoTitle")}>
        <ul className="m-0 list-none p-0">
          {TODO.map(({ key, to }) => (
            <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-admin-line-soft py-3 first:border-t-0 first:pt-0 last:pb-0">
              <span className={`w-11 text-right text-2xl font-bold tabular-nums ${data.waiting[key] ? "" : "text-admin-muted"}`}>{f.number(data.waiting[key])}</span>
              <span className="min-w-[180px] flex-1">
                <span className="font-semibold">{t(`admin.overview.todo.${key}.label`)}</span><br />
                <span className="text-[13px] text-admin-muted">{t(`admin.overview.todo.${key}.note`)}</span>
              </span>
              <Button to={to} className="min-[600px]:w-[150px]">{t(`admin.overview.todo.${key}.open`)}</Button>
            </li>
          ))}
        </ul>
      </Panel>
      <div className="grid gap-5 min-[1100px]:grid-cols-2">
        <Panel title={t("admin.overview.lakesTitle")} actions={<Button variant="link" to="/admin/operation">{t("admin.nav.operation")}</Button>}>
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {lakes.map((l) => {
              const fill = Math.min(1, Math.max(0, (l.htl - l.MNC) / (l.MNDBT - l.MNC)));
              return (
                <li key={l.lake_id}>
                  <div className="mb-1.5 flex justify-between gap-3">
                    <span className="font-medium">{lakeName(l.lake_id)}</span>
                    <span className="tabular-nums"><strong>{f.number(l.htl, 2)}</strong> <span className="text-admin-muted">{t("admin.overview.outOf", { level: f.number(l.MNDBT, 1) })}</span></span>
                  </div>
                  <div aria-hidden="true" className="h-2.5 rounded-full bg-admin-off-bg"><div className="h-full rounded-full bg-admin-primary" style={{ width: `${fill * 100}%` }} /></div>
                </li>
              );
            })}
          </ul>
          <p className="mb-0 mt-3.5 text-[13px] text-admin-muted">{t("admin.overview.lakesNote")}</p>
        </Panel>
        <Panel title={t("admin.nav.sources")} actions={<Button variant="link" to="/admin/sources">{t("admin.overview.seeAll")}</Button>}>
          <ul className="m-0 list-none p-0">
            {data.jobs.items.slice(0, JOBS_SHOWN).map((j) => (
              <li key={j.name} className="flex items-center justify-between gap-4 border-t border-admin-line-soft py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                <span className="min-w-0"><span className="font-medium">{t(`admin.sources.job.${j.name}.name`)}</span><br />
                  <span className="text-[13px] text-admin-muted">{j.finished_at ? t("admin.overview.lastRun", { time: f.dateTime(j.finished_at) }) : t("admin.sources.status.never")}</span></span>
                <StatusPill kind={JOB_KIND[j.status]}>{t(`admin.sources.status.${j.status}`)}</StatusPill>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={t("admin.overview.postsTitle")}>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {POSTS.map(([key, cls]) => (
              <li key={key} className="grid grid-cols-[90px_1fr_44px] items-center gap-3">
                <span>{t(`admin.common.status.${key}`)}</span>
                <span aria-hidden="true"><span className={`block h-4 rounded-r ${cls}`} style={{ width: data.posts[key] ? `max(2px, ${(data.posts[key] / mostPosts) * 100}%)` : 0 }} /></span>
                <span className="text-right font-semibold tabular-nums">{f.number(data.posts[key])}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={t("admin.overview.usersTitle")}>
          <dl className="m-0 grid grid-cols-3 gap-4">
            {["week", "month", "year"].map((k) => (
              <div key={k} className="flex flex-col-reverse"><dt className="text-[13px] text-admin-muted">{t(`admin.overview.${k}`)}</dt><dd className="m-0 text-2xl font-bold tabular-nums">{f.number(data.new_users[k])}</dd></div>
            ))}
          </dl>
        </Panel>
      </div>
    </Page>
  );
}
