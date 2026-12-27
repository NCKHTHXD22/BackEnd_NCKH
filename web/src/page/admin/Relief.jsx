import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import Moderation from "../../components/Admin/community/Moderation";
import { Page, useFormat } from "../../components/Admin/ui";

const API = { approve: adminApi.approveHelp, reject: adminApi.rejectHelp, restore: adminApi.restoreHelp };

export default function Relief() {
  const { t } = useTranslation();
  const f = useFormat();
  const toView = (help) => {
    const { address = {}, location = {}, user } = help;
    return {
      place: [address.street, address.ward, address.province].filter(Boolean).join(", ") || "–",
      line: help.description, time: help.createdAt, photos: help.imageUrls, lat: location?.latitude, lng: location?.longitude,
      facts: [
        { label: t("admin.relief.content"), value: help.description || "–" },
        { label: t("admin.relief.sender"), value: user?.name || user?.email || "–" },
        { label: t("admin.relief.phone"), value: user?.phone ? <a href={`tel:${user.phone}`} className="text-admin-primary underline admin-focus">{user.phone}</a> : t("admin.relief.noPhone") },
        { label: "what3words", value: help.what3words || t("admin.relief.noW3w") },
        { label: t("admin.relief.sentAt"), value: f.dateTime(help.createdAt) },
      ],
    };
  };
  return (
    <Page title={t("admin.nav.relief")} description={t("admin.pages.relief")}>
      <Moderation label={t("admin.relief.list")} load={adminApi.helps} toView={toView} api={API} texts="admin.relief.state" />
    </Page>
  );
}
