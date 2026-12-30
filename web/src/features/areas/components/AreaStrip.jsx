import { useTranslation } from 'react-i18next';
import { FaFlask, FaTint } from 'react-icons/fa';
import { useMapFormat } from '../../map2d/format';
import { DRY } from '../flood';

const CHIP = 'flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px]';

/** Thay cho thanh tình hình ở khu vực chưa có số liệu đo: nói rõ đây là mô phỏng và đang ở mực nước nào. */
export default function AreaStrip({ level, onStatus }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  return (
    <div className="pointer-events-none absolute inset-x-2 top-2 z-[1000] flex justify-center sm:left-[var(--rail,4rem)] sm:right-16 sm:top-3">
      <div className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-xl bg-white/95 p-1 shadow-lg shadow-slate-900/10" role="group" aria-label={t('areas.readiness.title')}>
        <button type="button" onClick={onStatus} className={`${CHIP} bg-amber-100 font-medium text-amber-950 transition-colors hover:bg-amber-200`}><FaFlask className="text-amber-700" /> {t('areas.simNotice')}</button>
        <span className={`${CHIP} text-slate-700 max-sm:hidden`}><FaTint className="text-blue-600" /><span>{t('areas.level.short')} <b className="tabular-nums text-slate-900">{level > DRY ? `+${f.number(level)} m` : t('areas.level.normal')}</b></span></span>
      </div>
    </div>
  );
}
