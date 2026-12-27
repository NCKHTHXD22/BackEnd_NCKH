import { useEffect, useState } from "react";
import adminApi from "../../../api/adminApi";
import { ADMIN_CHANGED } from "../../../services/auth";

/** Số việc chờ hiện trên thanh bên, đọc lại khi đổi tab và sau mỗi thao tác thay đổi. Lỗi thì giữ số cũ. */
export default function useWaitingCounts(pathname) {
  const [counts, setCounts] = useState({});

  useEffect(() => {
    let alive = true;
    const load = () => adminApi.waiting().then((next) => { if (alive) setCounts(next); }).catch(() => {});
    load();
    window.addEventListener(ADMIN_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(ADMIN_CHANGED, load);
    };
  }, [pathname]);

  return counts;
}
