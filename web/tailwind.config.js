/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,jsx,ts,tsx}", // nếu bạn dùng React
    "./index.html"
  ],
  theme: {
    extend: {
      // Khu quản trị (/admin): token theo docs/thiet-ke-quan-tri/QuyCach. Trang công khai không dùng.
      colors: {
        admin: {
          ink: '#14233A',            // chữ chính, nền thông báo
          muted: '#51627A',          // chữ phụ
          line: '#DCE3EC',           // đường kẻ, viền khối
          'line-soft': '#E9EEF4',    // kẻ giữa các dòng bảng
          control: '#C6D0DD',        // viền nút phụ
          field: '#AEBBCB',          // viền ô nhập
          bg: '#F2F5F9',             // nền trang
          selected: '#EDF3FD',       // dòng đang chọn trong danh sách
          focus: '#6FA3F2',
          side: '#0C2340',           // thanh bên
          'side-line': '#2A4468',
          'side-text': '#D5DFEC',
          'side-muted': '#A9BAD0',
          badge: '#FFCF66',          // số việc chờ trên thanh bên
          'badge-text': '#3D2700',
          primary: '#1459C7',        // nút chính, đường mô hình
          'primary-dark': '#0F479F',
          observed: '#C2570C',       // đường thực đo
          // Đường của từng mô hình học máy trên biểu đồ (đã kiểm tra phân biệt được với người mù màu)
          lstm: '#17A37A', xgb: '#A8327F', rf: '#9A7BFF',
          band: '#C9DBF6',           // vùng P10–P90, khoảng giữa các mô hình
          'bar-wait': '#E0A11B', 'bar-ok': '#1F8A5B', 'bar-bad': '#B53A2E',
          danger: '#9B1C12',         // xóa, từ chối
          'danger-line': '#E3B4AE',
          // Nhãn trạng thái: chữ và nền
          wait: '#6E4400', 'wait-bg': '#FFF0CC',
          ok: '#0B5F3C', 'ok-bg': '#DDF3E7',
          using: '#0F479F', 'using-bg': '#E3EDFC',
          bad: '#9B1C12', 'bad-bg': '#FCE4E1',
          off: '#42526A', 'off-bg': '#E6ECF3',
        },
      },
      fontFamily: {
        admin: ['"Be Vietnam Pro"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        map: ['Inter', '"Segoe UI"', 'system-ui', 'sans-serif'],   // hai trang bản đồ (thiet-ke-quan-tri/QuyCachBanDo)
      },
      backgroundImage: {
        'sidebar':     'linear-gradient(180deg, #0c1a42 0%, #16348a 35%, #1d4ed8 70%, #0c1a42 100%)',
        'header':      'linear-gradient(135deg, #1d4ed8 0%, #2563eb 40%, #0ea5e9 100%)',
        'hero-card':   'linear-gradient(135deg, #1d4ed8 0%, #2563eb 50%, #0ea5e9 100%)',
        'login-panel': 'linear-gradient(160deg, #0c1a42 0%, #16348a 30%, #1d4ed8 55%, #0c1a42 100%)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: 0, transform: 'translateY(8px)' },
          to:   { opacity: 1, transform: 'translateY(0)' },
        },
        'slide-in-left': {
          from: { opacity: 0, transform: 'translateX(-12px)' },
          to:   { opacity: 1, transform: 'translateX(0)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: 1 },
          '50%':      { opacity: 0.6 },
        },
      },
      animation: {
        'fade-in':       'fade-in 0.35s ease both',
        'slide-in-left': 'slide-in-left 0.3s ease both',
        'pulse-soft':    'pulse-soft 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
