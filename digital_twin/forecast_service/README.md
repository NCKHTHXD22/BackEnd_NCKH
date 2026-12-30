# Dự báo ngập 12 giờ trên máy chủ

Người xem bấm mở kịch bản dự báo thì web gọi `POST /api/flood-forecast`. Backend chạy ảnh Docker `flood-forecast` với số đo hồ và
dự báo LSTM mới nhất, rồi lưu kết quả vào MongoDB (`floodforecastruns`, `floodforecastfiles`). Mã bản là giờ Việt Nam lúc bấm, ví dụ
`20261230T16`: ai mở trong khoảng 16:00–16:59 đều dùng bản đó, từ 17:00 thì tính lại. Giữ 6 bản gần nhất.

Đổi mã hoặc dữ liệu cố định thì dựng lại ảnh:

    PYTHONUTF8=1 digital_twin/.venv/Scripts/python digital_twin/scripts/28_forecast_static.py
    docker build -t flood-forecast -f digital_twin/forecast_service/Dockerfile digital_twin

Bốn tệp `data/work/` trong Dockerfile không nằm trong git, phải chép từ máy có đủ dữ liệu.
