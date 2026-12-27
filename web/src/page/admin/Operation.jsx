import { useCallback, useEffect, useRef } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import mapApi from "../../api/mapApi";
import useOperation from "../../features/operation/useOperation";
import ComparePanel from "../../components/Admin/operation/ComparePanel";
import ForecastCard from "../../components/Admin/operation/ForecastCard";
import LevelCard from "../../components/Admin/operation/LevelCard";
import LogCard from "../../components/Admin/operation/LogCard";
import RegulationCard from "../../components/Admin/operation/RegulationCard";
import { MODELS } from "../../components/Admin/operation/models";
import { Field, Loading, Page, useFormat, useLakes, useLoad } from "../../components/Admin/ui";

const DEFAULT_LAKE = 1;

/** Cảnh báo của lần kiểm tra gần nhất, chỉ khi khác mức bình thường. */
function AlertNote({ alert }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!alert || ["normal", "low"].includes(alert.alert_level)) return null;
  const cls = alert.alert_level === "danger" ? "bg-admin-bad-bg text-admin-bad" : "bg-admin-wait-bg text-admin-wait";
  return (
    <div role="alert" className={`rounded-[10px] px-5 py-3.5 ${cls}`}>
      <div className="font-bold">{t(`admin.operation.state.${alert.alert_level}`)}: {alert.reason}</div>
      <div className="text-[13px]">
        {t("admin.operation.alertLine", {
          time: f.dateTime(alert.checked_at), max: f.number(alert.htl_forecast_max, 2), hours: f.number(alert.hour_to_max), release: f.number(alert.q_recommended),
        })}
      </div>
    </div>
  );
}

/** Gắn key={lakeId}: đổi hồ thì bắt đầu lại, không để số của hồ trước hiện dưới tên hồ mới. */
function LakeOperation({ lakeId, lakeName, model, hec, hecReady }) {
  const op = useOperation(lakeId, { futureOnly: true });
  const { setSelectedModel } = op;
  const { hash } = useLocation();
  const compareRef = useRef(null);
  useEffect(() => { setSelectedModel(model); }, [model, setSelectedModel]);

  const loaded = op.unifiedData.length > 0 || op.latestHydro.htl > 0;
  useEffect(() => { if (hash === "#compare" && loaded) compareRef.current?.scrollIntoView({ block: "start" }); }, [hash, loaded]);

  const last = op.unifiedData.findLast((d) => !d.isForecast);
  return (
    <>
      <AlertNote alert={op.reservoirAlerts.find((a) => String(a.lake_id) === String(lakeId))} />
      {!loaded ? <Loading /> : (
        <div className="flex flex-col gap-5 min-[1100px]:flex-row min-[1100px]:items-start">
          <LevelCard hydro={op.latestHydro} time={last?._ts} spec={op.c} level={op.rec.level} narrative={op.statusNarrative} />
          <ForecastCard op={op} lakeId={lakeId} model={model} hec={hec} />
        </div>
      )}
      <div id="compare" ref={compareRef} className="scroll-mt-4">{hecReady && <ComparePanel lakeId={lakeId} hec={hec} />}</div>
      <RegulationCard reg={op.recFromDB?.regulation} />
      <LogCard op={op} lakeId={lakeId} lakeName={lakeName} />
    </>
  );
}

export default function Operation() {
  const { t } = useTranslation();
  const { lakes, lakeName } = useLakes();
  const [params, setParams] = useSearchParams();
  const wanted = Number(params.get("lake"));
  const lakeId = lakes.some((l) => l.id === wanted) || (wanted && !lakes.length) ? wanted : DEFAULT_LAKE;
  const model = MODELS.some((m) => m.id === params.get("model")) ? params.get("model") : MODELS[0].id;
  const change = (key) => (e) => setParams((p) => { const next = new URLSearchParams(p); next.set(key, e.target.value); return next; }, { replace: true });

  const { data: active, error } = useLoad(useCallback(() => mapApi.getHecActive(), []));
  const hec = active?.items.find((r) => r.lake_id === lakeId);

  return (
    <Page title={t("admin.nav.operation")} description={t("admin.pages.operation")}>
      <div className="flex flex-wrap gap-4">
        <Field as="select" label={t("admin.common.lake")} className="w-full min-[600px]:w-[240px]" value={lakeId} onChange={change("lake")}>
          {lakes.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </Field>
        <Field as="select" label={t("admin.operation.model")} className="w-full min-[600px]:w-[240px]" value={model} onChange={change("model")}>
          {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </Field>
      </div>
      <LakeOperation key={lakeId} lakeId={lakeId} lakeName={lakeName(lakeId)} model={model} hec={hec} hecReady={Boolean(active || error)} />
    </Page>
  );
}
