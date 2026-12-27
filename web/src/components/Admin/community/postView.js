import { AREA_TYPES, FLOOD_LEVEL_TYPES, LANDSLIDE_STATUS, RANGE_TYPES, getReportTypeLabel } from "../../../utils/reportTypes";

// CSDL lưu nhãn tiếng Việt; trang quản trị hiện theo ngôn ngữ đang chọn
export const areaKey = (value) => `admin.posts.areaType.${AREA_TYPES.indexOf(value)}`;
export const landslideKey = (value) => `admin.posts.landslideType.${LANDSLIDE_STATUS.indexOf(value)}`;

/** Báo cáo ngập → nội dung hiển thị ở khung duyệt. */
export const postView = (post, t, f) => {
  const { location = {}, reportType } = post;
  const flooded = FLOOD_LEVEL_TYPES.includes(reportType);
  const cm = (v) => `${f.number(v)} cm`;
  const type = getReportTypeLabel(reportType, t);
  const area = [location.district, location.province].filter(Boolean).join(", ");
  const facts = [];
  const add = (key, value) => facts.push({ label: t(`admin.posts.${key}`), value: value || "–" });

  if (flooded) {
    add("level", cm(post.floodLevel));
    add("ai", !post.aiProcessed ? t("admin.posts.aiNone")
      : post.aiFloodLevel == null ? t("admin.posts.aiUnclear")
      : t("admin.posts.aiValue", { level: cm(post.aiFloodLevel), score: f.number((post.aiScore ?? 0) * 100) }));
    if (AREA_TYPES.includes(post.areaType)) add("area", t(areaKey(post.areaType)));
  }
  if (RANGE_TYPES.includes(reportType)) { add("from", post.fromAddress); add("to", post.toAddress); }
  if (reportType === "landslide") { add("landslide", LANDSLIDE_STATUS.includes(post.landslideStatus) && t(landslideKey(post.landslideStatus))); add("endTime", f.dateTime(post.eventEndTime)); }
  add("startTime", f.dateTime(post.floodTime));
  add("sentAt", f.dateTime(post.createdAt));
  add("sender", post.user ? [post.user.name, post.user.phone || post.user.email].filter(Boolean).join(", ") : t("admin.posts.anonymous"));
  add("description", post.description || t("admin.posts.noDescription"));

  return {
    place: location.address || post.fromAddress || area || "–",
    line: flooded ? `${type}, ${cm(post.floodLevel)}` : type,
    time: post.createdAt, photos: post.imageUrls, lat: location.latitude, lng: location.longitude, facts,
  };
};
