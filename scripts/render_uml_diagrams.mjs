import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(__dirname, "../frontend/node_modules/playwright-core"));

const CHROME_PATH =
  process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const OUT_DIR = path.resolve(__dirname, "../.dev/baocao-diagrams");
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE_STYLE = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 20px; background: #ffffff; font-family: "Times New Roman", Georgia, serif; color: #000000; display: inline-block; }
  svg { display: block; background: #ffffff; }
  text { font-family: "Times New Roman", Georgia, serif; fill: #000000; }
`;

// 1. Hình 2.1: Sơ đồ Use Case tổng thể chuẩn UML
const USECASE_SVG = `
<svg width="1180" height="760" viewBox="0 0 1180 760" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#000"/>
    </marker>
  </defs>
  <rect x="145" y="16" width="890" height="728" fill="#fff" stroke="#000" stroke-width="2.2"/>
  <text x="590" y="54" text-anchor="middle" font-size="25" font-weight="bold">XÂY DỰNG WEBSITE TÌM KIẾM VIỆC LÀM</text>

  <!-- Actor: Ứng viên -->
  <g transform="translate(72, 340)">
    <circle cx="0" cy="-42" r="15" fill="none" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="-27" x2="0" y2="24" stroke="#000" stroke-width="2.2"/>
    <line x1="-24" y1="-10" x2="24" y2="-10" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="24" x2="-20" y2="62" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="24" x2="20" y2="62" stroke="#000" stroke-width="2.2"/>
    <text x="0" y="88" text-anchor="middle" font-size="19" font-weight="bold">Ứng viên</text>
  </g>

  <!-- Actor: Nhà tuyển dụng -->
  <g transform="translate(1108, 200)">
    <circle cx="0" cy="-42" r="15" fill="none" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="-27" x2="0" y2="24" stroke="#000" stroke-width="2.2"/>
    <line x1="-24" y1="-10" x2="24" y2="-10" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="24" x2="-20" y2="62" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="24" x2="20" y2="62" stroke="#000" stroke-width="2.2"/>
    <text x="0" y="88" text-anchor="middle" font-size="18" font-weight="bold">Nhà tuyển dụng</text>
  </g>

  <!-- Actor: Quản trị viên -->
  <g transform="translate(1108, 555)">
    <circle cx="0" cy="-42" r="15" fill="none" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="-27" x2="0" y2="24" stroke="#000" stroke-width="2.2"/>
    <line x1="-24" y1="-10" x2="24" y2="-10" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="24" x2="-20" y2="62" stroke="#000" stroke-width="2.2"/>
    <line x1="0" y1="24" x2="20" y2="62" stroke="#000" stroke-width="2.2"/>
    <text x="0" y="88" text-anchor="middle" font-size="18" font-weight="bold">Quản trị viên</text>
  </g>

  <!-- Center Use Case: Đăng nhập -->
  <ellipse cx="585" cy="390" rx="84" ry="42" fill="#fff" stroke="#000" stroke-width="2.2"/>
  <text x="585" y="397" text-anchor="middle" font-size="22" font-weight="bold">Đăng nhập</text>

  <!-- Extend: Lọc theo tiêu chí -->
  <ellipse cx="470" cy="145" rx="88" ry="34" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="470" y="141" text-anchor="middle" font-size="17" font-weight="bold">Lọc theo ngành,</text>
  <text x="470" y="161" text-anchor="middle" font-size="17" font-weight="bold">địa điểm, lương</text>

  <!-- Left Use Cases (Ứng viên) -->
  ${[
    [115, "Đăng ký", "", false],
    [205, "Tìm kiếm", "việc làm", false],
    [295, "Xem chi tiết", "việc làm", false],
    [385, "Ứng tuyển", "việc làm", true],
    [475, "Quản lý hồ sơ", "& CV trực tuyến", true],
    [565, "Lưu việc &", "Cảnh báo việc", true],
    [655, "Theo dõi đơn &", "Lịch phỏng vấn", true],
  ]
    .map(
      ([cy, l1, l2, inc]) => `
    <line x1="96" y1="340" x2="205" y2="${cy}" stroke="#000" stroke-width="1.6"/>
    <ellipse cx="288" cy="${cy}" rx="86" ry="34" fill="#fff" stroke="#000" stroke-width="2"/>
    ${
      l2
        ? `<text x="288" y="${cy - 4}" text-anchor="middle" font-size="17" font-weight="bold">${l1}</text>
           <text x="288" y="${cy + 16}" text-anchor="middle" font-size="17" font-weight="bold">${l2}</text>`
        : `<text x="288" y="${cy + 6}" text-anchor="middle" font-size="18" font-weight="bold">${l1}</text>`
    }
    ${
      inc
        ? `<line x1="374" y1="${cy}" x2="505" y2="${390 + (cy - 390) * 0.14}" stroke="#000" stroke-width="1.5" stroke-dasharray="6,5" marker-end="url(#arrow)"/>
           <text x="${435}" y="${(cy + 390) / 2 - 4}" text-anchor="middle" font-size="14">«include»</text>`
        : ""
    }
  `,
    )
    .join("")}

  <!-- Extend arrow from Lọc -> Tìm kiếm việc làm -->
  <line x1="400" y1="168" x2="365" y2="188" stroke="#000" stroke-width="1.5" stroke-dasharray="6,5" marker-end="url(#arrow)"/>
  <text x="415" y="198" text-anchor="middle" font-size="14">«extend»</text>

  <!-- Right Top Use Cases (Nhà tuyển dụng) -->
  ${[
    [115, "Quản lý thông tin", "& Xác minh DN"],
    [195, "Đăng & quản lý", "tin tuyển dụng"],
    [275, "Quản lý ứng viên", "(Kanban 6 vòng)"],
    [355, "Đánh giá & mời", "phỏng vấn"],
    [435, "Đăng ký gói dịch vụ", "& Thống kê"],
  ]
    .map(
      ([cy, l1, l2]) => `
    <line x1="1084" y1="200" x2="972" y2="${cy}" stroke="#000" stroke-width="1.6"/>
    <ellipse cx="878" cy="${cy}" rx="96" ry="32" fill="#fff" stroke="#000" stroke-width="2"/>
    <text x="878" y="${cy - 4}" text-anchor="middle" font-size="16.5" font-weight="bold">${l1}</text>
    <text x="878" y="${cy + 16}" text-anchor="middle" font-size="16.5" font-weight="bold">${l2}</text>
    <line x1="782" y1="${cy}" x2="666" y2="${372 + (cy - 275) * 0.14}" stroke="#000" stroke-width="1.5" stroke-dasharray="6,5" marker-end="url(#arrow)"/>
    <text x="728" y="${(cy + 375) / 2 - 5}" text-anchor="middle" font-size="14">«include»</text>
  `,
    )
    .join("")}

  <!-- Right Bottom Use Cases (Quản trị viên) -->
  ${[
    [515, "Quản lý người dùng", "& Phân quyền"],
    [580, "Kiểm duyệt tin &", "Xác minh DN"],
    [645, "Quản lý danh mục,", "bài viết & báo cáo"],
    [710, "Thanh toán, nhật ký", "& Xuất Excel"],
  ]
    .map(
      ([cy, l1, l2]) => `
    <line x1="1084" y1="555" x2="974" y2="${cy}" stroke="#000" stroke-width="1.6"/>
    <ellipse cx="878" cy="${cy}" rx="98" ry="28" fill="#fff" stroke="#000" stroke-width="2"/>
    <text x="878" y="${cy - 3}" text-anchor="middle" font-size="16" font-weight="bold">${l1}</text>
    <text x="878" y="${cy + 15}" text-anchor="middle" font-size="16" font-weight="bold">${l2}</text>
    <line x1="780" y1="${cy}" x2="646" y2="${418 + (cy - 515) * 0.08}" stroke="#000" stroke-width="1.5" stroke-dasharray="6,5" marker-end="url(#arrow)"/>
    <text x="716" y="${(cy + 425) / 2 + 12}" text-anchor="middle" font-size="14">«include»</text>
  `,
    )
    .join("")}
</svg>
`;

// 2. Hình 2.7: Sơ đồ hoạt động xét duyệt hồ sơ ứng tuyển (đủ Đã xem -> Phỏng vấn / Đánh giá -> Trúng tuyển / Từ chối -> Gửi thông báo & Email)
const ACTIVITY_2_7_SVG = `
<svg width="780" height="820" viewBox="0 0 780 820" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#000"/>
    </marker>
  </defs>
  <!-- Start -->
  <circle cx="290" cy="34" r="16" fill="#000"/>
  <line x1="290" y1="50" x2="290" y2="82" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>

  <!-- Step 1 -->
  <rect x="145" y="84" width="290" height="48" rx="14" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="290" y="114" text-anchor="middle" font-size="18">Truy cập quản lý ứng viên</text>
  <line x1="290" y1="132" x2="290" y2="164" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>

  <!-- Step 2 -->
  <rect x="130" y="166" width="320" height="52" rx="14" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="290" y="190" text-anchor="middle" font-size="17.5">Chọn hồ sơ ứng tuyển &amp; xem CV</text>
  <text x="290" y="210" text-anchor="middle" font-size="15.5">(Hệ thống chuyển trạng thái: Đã xem)</text>
  <line x1="290" y1="218" x2="290" y2="254" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>

  <!-- Decision 1: Đạt sàng lọc? -->
  <polygon points="290,256 410,304 290,352 170,304" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="290" y="300" text-anchor="middle" font-size="17">Hồ sơ đạt</text>
  <text x="290" y="320" text-anchor="middle" font-size="17">sàng lọc?</text>

  <!-- No branch -> Reject -->
  <line x1="410" y1="304" x2="545" y2="304" stroke="#000" stroke-width="2"/>
  <text x="472" y="294" text-anchor="middle" font-size="16" font-weight="bold">Không</text>
  <line x1="545" y1="304" x2="545" y2="560" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>

  <!-- Yes branch -> Interview & Evaluation -->
  <line x1="290" y1="352" x2="290" y2="390" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>
  <text x="315" y="376" font-size="16" font-weight="bold">Có</text>

  <rect x="115" y="392" width="350" height="56" rx="14" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="290" y="416" text-anchor="middle" font-size="17.5">Chuyển vòng Phỏng vấn &amp; Đánh giá</text>
  <text x="290" y="438" text-anchor="middle" font-size="15.5">(Gửi lịch phỏng vấn + Email mời phỏng vấn)</text>
  <line x1="290" y1="448" x2="290" y2="482" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>

  <!-- Decision 2: Đạt phỏng vấn? -->
  <polygon points="290,484 410,532 290,580 170,532" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="290" y="528" text-anchor="middle" font-size="17">Đạt yêu cầu</text>
  <text x="290" y="548" text-anchor="middle" font-size="17">tuyển dụng?</text>

  <!-- No branch 2 -> Reject box -->
  <line x1="410" y1="532" x2="500" y2="532" stroke="#000" stroke-width="2"/>
  <text x="454" y="522" text-anchor="middle" font-size="16" font-weight="bold">Không</text>
  <line x1="500" y1="532" x2="500" y2="560" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>

  <!-- Reject box -->
  <rect x="435" y="562" width="240" height="54" rx="14" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="555" y="586" text-anchor="middle" font-size="17">Cập nhật trạng thái</text>
  <text x="555" y="606" text-anchor="middle" font-size="17" font-weight="bold">Từ chối</text>

  <!-- Yes branch 2 -> Hired box -->
  <line x1="290" y1="580" x2="290" y2="616" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>
  <text x="315" y="604" font-size="16" font-weight="bold">Có</text>

  <rect x="145" y="618" width="290" height="52" rx="14" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="290" y="641" text-anchor="middle" font-size="17">Cập nhật trạng thái</text>
  <text x="290" y="661" text-anchor="middle" font-size="17" font-weight="bold">Trúng tuyển</text>

  <!-- Merge to Notify + Email -->
  <line x1="290" y1="670" x2="290" y2="700" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>
  <line x1="555" y1="616" x2="555" y2="726" stroke="#000" stroke-width="2"/>
  <line x1="555" y1="726" x2="458" y2="726" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>

  <rect x="125" y="702" width="330" height="50" rx="14" fill="#fff" stroke="#000" stroke-width="2"/>
  <text x="290" y="724" text-anchor="middle" font-size="16.5">Lưu CSDL, gửi thông báo hệ thống</text>
  <text x="290" y="743" text-anchor="middle" font-size="16.5">&amp; gửi email kết quả cho ứng viên</text>

  <!-- End -->
  <line x1="290" y1="752" x2="290" y2="778" stroke="#000" stroke-width="2" marker-end="url(#arr)"/>
  <circle cx="290" cy="796" r="15" fill="#fff" stroke="#000" stroke-width="2.2"/>
  <circle cx="290" cy="796" r="9" fill="#000"/>
</svg>
`;

// 3. Hình 2.17: Sơ đồ Class đầy đủ 15 lớp + mũi tên kế thừa chuẩn UML + bội số quan hệ
function classBox(x, y, w, name, attrs, methods) {
  const lh = 16;
  const hTitle = 28;
  const hAttr = Math.max(26, attrs.length * lh + 10);
  const hMeth = Math.max(24, methods.length * lh + 10);
  const totalH = hTitle + hAttr + hMeth;
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${totalH}" fill="#fff" stroke="#000" stroke-width="1.6"/>
      <line x1="${x}" y1="${y + hTitle}" x2="${x + w}" y2="${y + hTitle}" stroke="#000" stroke-width="1.3"/>
      <line x1="${x}" y1="${y + hTitle + hAttr}" x2="${x + w}" y2="${y + hTitle + hAttr}" stroke="#000" stroke-width="1.3"/>
      <text x="${x + w / 2}" y="${y + 19}" text-anchor="middle" font-size="15.5" font-weight="bold">${name}</text>
      ${attrs.map((a, i) => `<text x="${x + 8}" y="${y + hTitle + 15 + i * lh}" font-size="13">- ${a}</text>`).join("")}
      ${methods.map((m, i) => `<text x="${x + 8}" y="${y + hTitle + hAttr + 15 + i * lh}" font-size="13">+ ${m}</text>`).join("")}
    </g>
  `;
}

const CLASS_2_17_SVG = `
<svg width="1360" height="860" viewBox="0 0 1360 860" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="inherit" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="12" markerHeight="12" orient="auto">
      <path d="M 1 1 L 13 7 L 1 13 Z" fill="#ffffff" stroke="#000000" stroke-width="1.5"/>
    </marker>
  </defs>

  <!-- Inheritance arrows: UngVien -> NguoiDung, NhaTuyenDung -> NguoiDung -->
  <line x1="130" y1="395" x2="130" y2="442" stroke="#000" stroke-width="1.6" marker-end="url(#inherit)"/>
  <polyline points="370,485 245,485" fill="none" stroke="#000" stroke-width="1.6" marker-end="url(#inherit)"/>

  <!-- Associations with multiplicities -->
  <!-- HoSo - UngVien -->
  <line x1="130" y1="215" x2="130" y2="250" stroke="#000" stroke-width="1.5"/>
  <text x="137" y="230" font-size="12.5">0..*</text><text x="137" y="246" font-size="12.5">1</text>

  <!-- HoSo - UngTuyen -->
  <line x1="245" y1="105" x2="365" y2="105" stroke="#000" stroke-width="1.5"/>
  <text x="252" y="99" font-size="12.5">1</text><text x="336" y="99" font-size="12.5">0..*</text>

  <!-- UngTuyen - TinTuyenDung -->
  <polyline points="595,105 710,105 710,235" fill="none" stroke="#000" stroke-width="1.5"/>
  <text x="602" y="99" font-size="12.5">0..*</text><text x="717" y="227" font-size="12.5">1</text>

  <!-- UngVien - YeuThich - TinTuyenDung -->
  <line x1="245" y1="322" x2="365" y2="322" stroke="#000" stroke-width="1.5"/>
  <text x="252" y="316" font-size="12.5">1</text><text x="336" y="316" font-size="12.5">0..*</text>
  <line x1="595" y1="322" x2="670" y2="322" stroke="#000" stroke-width="1.5"/>
  <text x="602" y="316" font-size="12.5">0..*</text><text x="655" y="316" font-size="12.5">1</text>

  <!-- NhaTuyenDung - TinTuyenDung -->
  <line x1="600" y1="470" x2="670" y2="470" stroke="#000" stroke-width="1.5"/>
  <text x="606" y="464" font-size="12.5">1</text><text x="642" y="464" font-size="12.5">0..*</text>

  <!-- NhaTuyenDung - CongTy -->
  <line x1="485" y1="546" x2="485" y2="590" stroke="#000" stroke-width="1.5"/>
  <text x="492" y="563" font-size="12.5">0..*</text><text x="492" y="584" font-size="12.5">1</text>

  <!-- NguoiDung - ThongBao -->
  <line x1="130" y1="666" x2="130" y2="700" stroke="#000" stroke-width="1.5"/>
  <text x="137" y="681" font-size="12.5">1</text><text x="137" y="695" font-size="12.5">0..*</text>

  <!-- TinTuyenDung - Tin_KyNang - KyNang -->
  <line x1="820" y1="235" x2="820" y2="155" stroke="#000" stroke-width="1.5"/>
  <text x="827" y="227" font-size="12.5">1</text><text x="827" y="170" font-size="12.5">0..*</text>
  <line x1="940" y1="88" x2="1040" y2="88" stroke="#000" stroke-width="1.5"/>
  <text x="948" y="82" font-size="12.5">0..*</text><text x="1024" y="82" font-size="12.5">1</text>

  <!-- TinTuyenDung - DanhMucNghe & DiaDiem -->
  <line x1="940" y1="310" x2="1040" y2="310" stroke="#000" stroke-width="1.5"/>
  <text x="948" y="304" font-size="12.5">0..*</text><text x="1024" y="304" font-size="12.5">1</text>
  <line x1="940" y1="450" x2="1040" y2="450" stroke="#000" stroke-width="1.5"/>
  <text x="948" y="444" font-size="12.5">0..*</text><text x="1024" y="444" font-size="12.5">1</text>

  <!-- CongTy - GoiDichVuDangKy - GoiDichVuDonHang -->
  <line x1="600" y1="715" x2="670" y2="715" stroke="#000" stroke-width="1.5"/>
  <text x="606" y="709" font-size="12.5">1</text><text x="642" y="709" font-size="12.5">0..*</text>
  <line x1="940" y1="715" x2="1040" y2="715" stroke="#000" stroke-width="1.5"/>
  <text x="948" y="709" font-size="12.5">1</text><text x="1024" y="709" font-size="12.5">1</text>

  <!-- 15 Classes -->
  ${classBox(15, 20, 230, "HoSo", ["MaHoSo: int", "MaUngVien: int", "TenHoSo: String", "FileDinhKem: String", "TrangThai: String", "NgayTao: Date"], ["taoHoSo(): void", "capNhatHoSo(): void", "xoaHoSo(): void"])}
  ${classBox(15, 250, 230, "UngVien", ["MaUngVien: int", "NgaySinh: Date", "GioiTinh: String", "DiaChi: String"], ["capNhatThongTin(): void", "quanLyHoSo(): void", "ungTuyen(): void"])}
  ${classBox(15, 442, 230, "NguoiDung", ["MaNguoiDung: int", "Email: String", "MatKhau: String", "HoTen: String", "SoDienThoai: String", "VaiTro: String", "TrangThai: String"], ["dangNhap(): boolean", "doiMatKhau(): void", "capNhatThongTin(): void"])}
  ${classBox(15, 700, 230, "ThongBao", ["MaThongBao: int", "MaNguoiDung: int", "NoiDung: String", "LoaiThongBao: String", "DaDoc: boolean"], ["taoThongBao(): void", "danhDauDaDoc(): void"])}

  ${classBox(365, 20, 230, "UngTuyen", ["MaUngTuyen: int", "MaHoSo: int", "MaTin: int", "NgayUngTuyen: Date", "TrangThai: String", "GhiChu: String"], ["taoDonUngTuyen(): void", "capNhatTrangThai(): void", "rutHoSo(): void"])}
  ${classBox(365, 260, 230, "YeuThich", ["MaUngVien: int", "MaTin: int", "NgayThem: Date"], ["themYeuThich(): void", "xoaYeuThich(): void"])}
  ${classBox(370, 412, 230, "NhaTuyenDung", ["MaNTD: int", "MaCongTy: int", "ChucVu: String"], ["quanLyTinTuyenDung(): void", "xemHoSoUngVien(): void"])}
  ${classBox(370, 590, 230, "CongTy", ["MaCongTy: int", "TenCongTy: String", "MoTa: String", "Website: String", "Logo: String", "QuyMo: String", "NganhNghe: String", "DiaChi: String"], ["taoCongTy(): void", "capNhatCongTy(): void"])}

  ${classBox(710, 20, 230, "Tin_KyNang", ["MaTin: int", "MaKyNang: int"], ["themKyNang(): void", "xoaKyNang(): void"])}
  ${classBox(670, 235, 270, "TinTuyenDung", ["MaTin: int", "MaNTD: int", "MaDanhMuc: int", "MaDiaDiem: int", "DiaChiChiTiet: String", "TieuDe: String", "MoTaCongViec: String", "YeuCau: String", "QuyenLoi: String", "MucLuongMin/Max: Decimal", "SoLuongTuyen: int", "LoaiHinh / CapBac: String", "NgayDang / HetHan: Date", "TrangThai: String"], ["taoTin(): void", "capNhatTin(): void", "thayDoiTrangThai(): void"])}
  ${classBox(670, 622, 270, "GoiDichVuDangKy", ["MaDangKy: long", "MaCongTy: int", "MaDon: long", "TenGoi: String", "NoiBat: boolean", "BatDau / KetThuc: Date"], ["kichHoatGoi(): void", "kiemTraHieuLuc(): boolean"])}

  ${classBox(1040, 20, 290, "KyNang", ["MaKyNang: int", "TenKyNang: String"], ["themKyNang(): void", "capNhatKyNang(): void", "xoaKyNang(): void"])}
  ${classBox(1040, 240, 290, "DanhMucNghe", ["MaDanhMuc: int", "TenDanhMuc: String"], ["themDanhMuc(): void", "capNhatDanhMuc(): void", "xoaDanhMuc(): void"])}
  ${classBox(1040, 395, 290, "DiaDiem", ["MaDiaDiem: int", "TinhThanhPho: String", "QuanHuyen: String"], ["themDiaDiem(): void", "capNhatDiaDiem(): void", "xoaDiaDiem(): void"])}
  ${classBox(1040, 560, 290, "GoiDichVuDonHang", ["MaDon: long", "MaNTD: int", "MaGoi: int", "TenGoi: String", "SoTien: Decimal", "SoNgay: int", "MaThamChieu: String", "PhuongThuc: String", "TrangThai: String", "NguoiXacNhan: int"], ["taoDonHang(): void", "xacNhanThanhToan(): void", "huyDonHang(): void"])}
</svg>
`;

async function renderSvg(browser, svg, outName) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"/><style>${BASE_STYLE}</style></head><body>${svg}</body></html>`);
  const el = page.locator("svg").first();
  await el.screenshot({ path: path.join(OUT_DIR, outName) });
  await page.close();
  console.log("Rendered diagram:", outName);
}

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  await renderSvg(browser, USECASE_SVG, "hinh_2_1_usecase.png");
  await renderSvg(browser, ACTIVITY_2_7_SVG, "hinh_2_7_activity.png");
  await renderSvg(browser, CLASS_2_17_SVG, "hinh_2_17_class.png");
  await browser.close();
}

main().catch((err) => { console.error(err); process.exit(1); });
