// Dự báo ngập 12 giờ tới: người xem bấm thì máy chủ mới tính, kết quả lưu lại và dùng chung cho cả giờ đó.
const URL_ROOT = `${import.meta.env.VITE_API_URL || 'http://localhost:5001/api'}/flood-forecast`;
const POLL_MS = 2000, MAX_MISSED = 5;

/** Giờ Việt Nam không kèm múi giờ (theo gói dự báo) → Date. */
export const issuedAt = s => new Date(`${s.slice(0, 19)}+07:00`);
export const isExpired = (s, hours) => Date.now() - issuedAt(s).getTime() > hours * 3600e3;

async function ask(path = '', options) {
  const r = await fetch(`${URL_ROOT}${path}`, options);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** Bản của giờ hiện tại: { status: 'ready' | 'running' | 'error' | 'none', generated_at, typical_s }. */
export const forecastState = signal => ask('', { signal });

/**
 * Lấy bản dự báo của giờ hiện tại, chưa có thì nhờ máy chủ tính và chờ. Xong thì trỏ các mục dự báo trong danh mục sang bản đó.
 * onProgress nhận { elapsed_s, typical_s } trong lúc chờ.
 */
export async function getForecast(events, { signal, onProgress }) {
  let run = await ask('', { method: 'POST', signal });
  for (let missed = 0; run.status === 'running';) {
    onProgress(run);
    await new Promise(done => setTimeout(done, POLL_MS));
    signal.throwIfAborted();
    try {
      run = await ask(`/${run.id}`, { signal });
      missed = 0;
    } catch (err) {
      if (signal.aborted || ++missed >= MAX_MISSED) throw err;            // mạng chập chờn: hỏi lại vài lần
    }
  }
  if (run.status !== 'ready') throw new Error(run.message ?? run.status);
  const base = `${URL_ROOT}/${run.id}`;
  for (const e of events) if (e.group === 'forecast') Object.assign(e, { url: `${base}/flood_forecast/`, simBase: `${base}/sim/` });
  return run;
}
