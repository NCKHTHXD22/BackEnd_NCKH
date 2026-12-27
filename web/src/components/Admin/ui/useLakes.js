import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import mapApi from "../../../api/mapApi";
import { formatLakeName } from "../../../utils/lakeName";

let request; // danh sách hồ gần như không đổi: đọc một lần cho cả phiên

/** 16 hồ: { lakes: [{ id, name }], lakeName(id) } theo ngôn ngữ đang chọn. */
export default function useLakes() {
  const { i18n } = useTranslation();
  const [specs, setSpecs] = useState([]);
  useEffect(() => {
    let alive = true;
    request ??= mapApi.getLakeSpecs().catch((e) => { request = undefined; throw e; });
    request.then((rows) => { if (alive) setSpecs(rows); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const lakes = specs.map((s) => ({ id: s.lake_id, name: formatLakeName(s.name, i18n.language) }));
  const lakeName = useCallback(
    (id) => formatLakeName(specs.find((s) => s.lake_id === Number(id))?.name, i18n.language) ?? `#${id}`,
    [specs, i18n.language],
  );
  return { lakes, lakeName };
}
