import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AREA_TYPES, FLOOD_LEVEL_TYPES, LANDSLIDE_STATUS, POINT_TYPES, RANGE_TYPES } from "../../../utils/reportTypes";
import { Button, Field, Panel, parseDecimal, toDecimalText } from "../ui";
import { areaKey, landslideKey } from "./postView";

const VN = 7 * 3600e3;
// Ô datetime-local không có múi giờ: luôn hiện và đọc theo giờ Việt Nam, dù máy đặt múi giờ khác
const toInput = (value) => (value ? new Date(new Date(value).getTime() + VN).toISOString().slice(0, 16) : "");
const fromInput = (text) => new Date(`${text}:00+07:00`).toISOString();

/** Giá trị hiện có của những trường được sửa; cũng dùng để hoàn tác. */
const editable = (post) => {
  const keys = ["description", "floodTime", "location"];
  if (FLOOD_LEVEL_TYPES.includes(post.reportType)) keys.push("floodLevel", "areaType");
  if (RANGE_TYPES.includes(post.reportType)) keys.push("fromAddress", "toAddress");
  if (post.reportType === "landslide") keys.push("landslideStatus", "eventEndTime");
  return Object.fromEntries(keys.map((k) => [k, post[k] ?? ""]));
};

export default function PostEditor({ post, busy, onSave, onCancel }) {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState(() => ({
    ...editable(post), floodTime: toInput(post.floodTime), eventEndTime: toInput(post.eventEndTime), floodLevel: toDecimalText(post.floodLevel, i18n.language),
    location: { ...post.location, latitude: toDecimalText(post.location?.latitude, i18n.language), longitude: toDecimalText(post.location?.longitude, i18n.language) },
  }));
  const [bad, setBad] = useState(false);
  const has = (key) => key in editable(post);
  const set = (key) => (e) => { setForm((s) => ({ ...s, [key]: e.target.value })); setBad(false); };
  const setPlace = (key) => (e) => { setForm((s) => ({ ...s, location: { ...s.location, [key]: e.target.value } })); setBad(false); };

  const save = (e) => {
    e.preventDefault();
    const point = POINT_TYPES.includes(post.reportType);
    const lat = parseDecimal(form.location.latitude), lng = parseDecimal(form.location.longitude);
    if (point && !(lat >= 8 && lat <= 24 && lng >= 102 && lng <= 118)) return setBad(true);
    const body = { ...editable(post), description: form.description.trim(), floodTime: fromInput(form.floodTime), location: { ...form.location, latitude: point ? lat : post.location?.latitude, longitude: point ? lng : post.location?.longitude } };
    if (has("floodLevel")) Object.assign(body, { floodLevel: parseDecimal(form.floodLevel), areaType: form.areaType });
    if (has("fromAddress")) Object.assign(body, { fromAddress: form.fromAddress.trim(), toAddress: form.toAddress.trim() });
    if (has("landslideStatus")) Object.assign(body, { landslideStatus: form.landslideStatus, eventEndTime: fromInput(form.eventEndTime) });
    return onSave(body, editable(post));
  };

  return (
    <Panel title={t("admin.posts.editTitle")}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="grid gap-4 min-[600px]:grid-cols-2">
          <Field label={t("admin.posts.province")} required value={form.location.province ?? ""} onChange={setPlace("province")} />
          <Field label={t("admin.posts.district")} value={form.location.district ?? ""} onChange={setPlace("district")} />
          <Field label={t("admin.posts.address")} className="min-[600px]:col-span-2" value={form.location.address ?? ""} onChange={setPlace("address")} />
          {POINT_TYPES.includes(post.reportType) && (
            <>
              <Field label={t("admin.posts.latitude")} type="decimal" required value={form.location.latitude} error={bad ? t("admin.posts.badPoint") : undefined} onChange={setPlace("latitude")} />
              <Field label={t("admin.posts.longitude")} type="decimal" required value={form.location.longitude} onChange={setPlace("longitude")} />
            </>
          )}
          {has("fromAddress") && (
            <>
              <Field label={t("admin.posts.from")} required value={form.fromAddress} onChange={set("fromAddress")} />
              <Field label={t("admin.posts.to")} required value={form.toAddress} onChange={set("toAddress")} />
            </>
          )}
          {has("floodLevel") && (
            <>
              <Field label={t("admin.posts.levelCm")} type="decimal" required value={form.floodLevel} onChange={set("floodLevel")} />
              <Field as="select" label={t("admin.posts.area")} value={form.areaType} onChange={set("areaType")}>
                {AREA_TYPES.map((a) => <option key={a} value={a}>{t(areaKey(a))}</option>)}
              </Field>
            </>
          )}
          <Field label={t("admin.posts.startTime")} type="datetime-local" required value={form.floodTime} onChange={set("floodTime")} />
          {has("landslideStatus") && (
            <>
              <Field label={t("admin.posts.endTime")} type="datetime-local" required min={form.floodTime} value={form.eventEndTime} onChange={set("eventEndTime")} />
              <Field as="select" label={t("admin.posts.landslide")} value={form.landslideStatus} onChange={set("landslideStatus")}>
                {LANDSLIDE_STATUS.map((s) => <option key={s} value={s}>{t(landslideKey(s))}</option>)}
              </Field>
            </>
          )}
        </div>
        <Field as="textarea" rows={3} maxLength={500} label={t("admin.posts.description")} value={form.description} onChange={set("description")} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="primary" busy={busy}>{t("admin.common.save")}</Button>
          <Button onClick={onCancel}>{t("admin.common.cancel")}</Button>
        </div>
      </form>
    </Panel>
  );
}
