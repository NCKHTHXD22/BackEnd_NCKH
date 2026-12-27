import { useCallback, useEffect, useState } from "react";

/**
 * Tải dữ liệu và giữ trạng thái. load phải được bọc useCallback; load đổi thì tải lại, trong lúc đó vẫn giữ số cũ.
 * Trả { data, error, loading, reload, setData }.
 */
export default function useLoad(load) {
  const [state, setState] = useState({ data: null, error: null, load: null, turn: 0 });
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let alive = true;
    load().then(
      (data) => { if (alive) setState({ data, error: null, load, turn }); },
      (error) => { if (alive) setState((s) => ({ ...s, error, load, turn })); },
    );
    return () => { alive = false; };
  }, [load, turn]);

  const reload = useCallback(() => setTurn((n) => n + 1), []);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { data: state.data, error: state.error, loading: state.load !== load || state.turn !== turn, reload, setData };
}
