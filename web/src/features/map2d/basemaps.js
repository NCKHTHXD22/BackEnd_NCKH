export const BASEMAPS = {
  admin: {
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps', labelKey: 'mapPanel.tileAdmin',
  },
  google: {
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps', labelKey: 'mapPanel.tileGoogle',
  },
  vietnam: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', labelKey: 'mapPanel.tileVietnam',
  },
  sea: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri Ocean', labelKey: 'mapPanel.tileSea', maxNativeZoom: 13,
  },
};

// Bóng địa hình, phủ lên bản đồ nền
export const RELIEF = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
  attribution: '&copy; Esri', maxNativeZoom: 15,
};

// Khung nhìn mặc định: trọn lưu vực Vu Gia – Thu Bồn và dải ven biển Đà Nẵng, Hội An
export const BASIN_BOUNDS = [[14.93, 107.2], [16.2, 108.5]];
/** Chừa chỗ cho thanh tình hình phía trên và hai cột nút hai bên. */
export const basinPadding = () => (window.innerWidth < 640
  ? { paddingTopLeft: [10, 64], paddingBottomRight: [10, 60] }
  : { paddingTopLeft: [64, 64], paddingBottomRight: [64, 24] });
