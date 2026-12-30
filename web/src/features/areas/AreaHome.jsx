import HomePage from '../../page/Home/HomePage';
import AreaMap2D from './map2d/AreaMap2D';
import useArea from './useArea';

/** Trang chủ theo khu vực đang chọn. */
export default function AreaHome() {
  const area = useArea();
  return area.status === 'live' ? <HomePage key={area.id} /> : <AreaMap2D key={area.id} area={area} />;
}
