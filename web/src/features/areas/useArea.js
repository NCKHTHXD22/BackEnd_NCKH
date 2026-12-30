import { useSearchParams } from 'react-router-dom';
import useGeoJson from '../map2d/useGeoJson';
import { areaOf } from './registry';

export default function useArea() {
  const [params] = useSearchParams();
  return areaOf(params);
}

/** Tệp mô tả (area.json) của khu vực mô phỏng: khung bản đồ, góc nhìn, địa danh, trạm, tình trạng dữ liệu. */
export const useAreaInfo = area => useGeoJson(area.dataUrl && `${area.dataUrl}/area.json`, Boolean(area.dataUrl));
