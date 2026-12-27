// Mô hình dự báo lưu lượng đến. id: khóa dùng trong useOperation; key: khóa trong /admin/inflow-compare.
export const MODELS = [
  { id: "lstm", key: "lstm", label: "LSTM", stroke: "stroke-admin-lstm" },
  { id: "xgboost", key: "xgb", label: "XGBoost", stroke: "stroke-admin-xgb" },
  { id: "rf", key: "rf", label: "Random Forest", stroke: "stroke-admin-rf" },
  { id: "arimax", key: "arimax", label: "ARIMAX", stroke: "stroke-admin-ink", dash: "2 4" },
];
export const HEC = { key: "hec", label: "HEC-HMS", stroke: "stroke-admin-primary" };
export const modelOf = (key) => (key === "hec" ? HEC : MODELS.find((m) => m.key === key));
