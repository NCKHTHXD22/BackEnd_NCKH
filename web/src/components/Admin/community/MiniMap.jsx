import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";
import { useTranslation } from "react-i18next";
import { useFormat } from "../ui";

const PIN = { color: "#FFFFFF", weight: 3, fillColor: "#9B1C12", fillOpacity: 1 };

/** Bản đồ nhỏ chỉ để xem vị trí; cuộn trang không bị bản đồ giữ lại. */
export default function MiniMap({ lat, lng }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return <div className="flex h-[200px] items-center justify-center rounded-lg bg-admin-bg px-4 text-center text-admin-muted">{t("admin.community.noLocation")}</div>;
  }
  const at = `${f.number(lat, 4)}; ${f.number(lng, 4)}`;
  return (
    <figure className="m-0">
      <div role="group" aria-label={t("admin.community.mapAlt", { at })} className="relative isolate h-[200px] overflow-hidden rounded-lg">
        <MapContainer center={[lat, lng]} zoom={14} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <CircleMarker center={[lat, lng]} radius={9} pathOptions={PIN} />
        </MapContainer>
      </div>
      <figcaption className="mt-1 text-[13px] text-admin-muted">{at}</figcaption>
    </figure>
  );
}
