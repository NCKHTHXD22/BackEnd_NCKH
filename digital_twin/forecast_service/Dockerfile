# Dự báo ngập 12 giờ tới, backend chạy khi người xem bấm (src/services/floodForecast.service.js). Dựng từ thư mục digital_twin/.
FROM python:3.11-slim
RUN pip install --no-cache-dir numpy==2.4.6 pandas==3.1.1 scipy==1.17.1 pillow==13.0.0 rasterio==1.4.4 shapely==2.2.0 utide==0.4.0 requests==2.34.2 affine==3.0.1
# rasterio cần libexpat, bản slim không có sẵn
RUN apt-get update && apt-get install -y --no-install-recommends libexpat1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY scripts/config.py scripts/forecast_core.py scripts/network_flows.py scripts/sim_common.py scripts/stage_grid.py scripts/13_routing.py scripts/26_forecast_package.py scripts/
COPY data/compute/network.json data/compute/network.geojson data/compute/station_levels_summary.json data/compute/events.json data/compute/routing_check.json data/compute/hand_stage_calibration.json data/compute/
COPY data/compute/events/calibration_20251029.json data/compute/events/
COPY data/work/hand_grid.npz data/work/tide_sontra_coef.pkl data/work/forecast_static.npz data/work/lake_specs.json data/work/
ENV PYTHONUTF8=1 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 DT_OUT=/tmp/dt DT_FORECAST_OUT=/out
CMD ["python", "scripts/26_forecast_package.py"]
