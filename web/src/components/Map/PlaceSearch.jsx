import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaSearch, FaTimes } from 'react-icons/fa';
import { loadAreaPlaces } from '../../features/areas/places';
import { findPlaces, loadPlaces } from './placeIndex';

/** Ô tìm hồ chứa, trạm mưa, trạm mực nước, xã/phường của khu vực đang xem. Gõ không dấu cũng tìm được. */
export default function PlaceSearch({ onPick, area }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [places, setPlaces] = useState(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef(null);
  const id = useId();
  const found = useMemo(() => (places ? findPlaces(places, text) : []), [places, text]);

  useEffect(() => {
    const away = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);

  const prepare = () => {
    setOpen(true);
    if (!places) (area?.dataUrl ? loadAreaPlaces(area) : loadPlaces()).then(p => { setPlaces(p); setFailed(false); }).catch(() => setFailed(true));
  };
  const choose = p => { setText(p.name); setOpen(false); onPick(p); };
  const onKeyDown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt(i => Math.min(i + 1, found.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && open && found[at]) { e.preventDefault(); choose(found[at]); }
    else if (e.key === 'Escape') setOpen(false);
  };
  const list = open && text.trim().length > 0;

  return (
    <div ref={box} className="relative w-full">
      <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-500" />
      <input type="text" role="combobox" aria-expanded={list} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={list && found[at] ? `${id}-${at}` : undefined} aria-label={t('map2d.search.label')} placeholder={t(area?.dataUrl ? 'areas.search' : 'map2d.search.placeholder')}
        value={text} onFocus={prepare} onKeyDown={onKeyDown} onChange={e => { setText(e.target.value); setAt(0); setOpen(true); }}
        className="h-9 w-full rounded-full border border-white/60 bg-white px-10 text-sm text-slate-800 shadow-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-white/70" />
      {text && (
        <button type="button" aria-label={t('map2d.search.clear')} onClick={() => { setText(''); setAt(0); }} className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 hover:text-slate-800"><FaTimes size={12} /></button>
      )}
      {list && (
        <ul id={`${id}-list`} role="listbox" className="mt-2 max-h-[50vh] md:absolute md:inset-x-0 md:top-full md:z-[1700] overflow-y-auto rounded-xl bg-white py-1 text-sm text-slate-800 shadow-2xl">
          {found.map((p, i) => (
            <li key={`${p.kind}:${p.id}`} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onClick={() => choose(p)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 ${i === at ? 'bg-blue-50' : ''}`}>
              <span className="truncate font-medium">{p.name}</span><span className="shrink-0 text-xs text-slate-500">{t(`map2d.search.${p.kind}`)}</span>
            </li>
          ))}
          {!found.length && <li className="px-4 py-2.5 text-slate-600">{t(failed ? 'map2d.loadError' : places ? 'map2d.search.none' : 'map2d.loading')}</li>}
        </ul>
      )}
    </div>
  );
}
