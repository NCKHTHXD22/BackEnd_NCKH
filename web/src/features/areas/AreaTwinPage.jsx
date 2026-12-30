import DigitalTwinPage from '../digitalTwin/DigitalTwinPage';
import AreaTwin from './map3d/AreaTwin';
import useArea from './useArea';

/** Trang /ban-do-so theo khu vực đang chọn. Mỗi khu vực có cảnh 3D riêng, đổi khu vực thì hủy cảnh cũ để không giữ hai bộ nhớ đồ họa. */
export default function AreaTwinPage() {
  const area = useArea();
  return area.status === 'live' ? <DigitalTwinPage key={area.id} /> : <AreaTwin key={area.id} area={area} />;
}
