import { useState } from 'react';
import NavbarPublic from '../../components/NavbarPublic';
import DigitalTwinMap from './DigitalTwinMap.jsx';

/** Trang /ban-do-so: bản đồ số 3D lưu vực Vu Gia – Thu Bồn, cùng khung với trang bản đồ 2D. */
export default function DigitalTwinPage() {
  const [place, setPlace] = useState(null);   // nơi vừa chọn trong ô tìm kiếm
  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-hidden bg-slate-900 font-map">
      <NavbarPublic onPlace={p => setPlace({ ...p })} />
      <div className="absolute inset-x-0 bottom-0 top-16 z-0">
        <DigitalTwinMap place={place} />
      </div>
    </div>
  );
}
