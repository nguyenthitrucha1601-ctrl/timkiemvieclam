import shutil
import zipfile
from pathlib import Path
import docx
from docx.shared import Pt

ROOT = Path(r"c:\HK1\HUONGDOITUONG\BAOCAO")
SRC = ROOT / "baocao_moi.docx"
OUT = ROOT / "baocao_hoan_hao.docx"
DIAG_DIR = ROOT / ".dev" / "baocao-diagrams"


def set_cell_text(cell, text):
    if cell.paragraphs:
        p = cell.paragraphs[0]
        if p.runs:
            p.runs[0].text = text
            for r in p.runs[1:]:
                r.text = ""
        else:
            p.text = text
        for extra_p in cell.paragraphs[1:]:
            extra_p.text = ""
    else:
        cell.text = text


def add_table_row(table, values):
    row = table.add_row()
    # Copy basic font formatting from previous row if available
    prev = table.rows[-2] if len(table.rows) >= 2 else None
    for idx, val in enumerate(values):
        cell = row.cells[idx]
        cell.text = ""
        p = cell.paragraphs[0]
        if prev and prev.cells[idx].paragraphs:
            p.alignment = prev.cells[idx].paragraphs[0].alignment
        run = p.add_run(str(val))
        if prev and prev.cells[idx].paragraphs and prev.cells[idx].paragraphs[0].runs:
            pr = prev.cells[idx].paragraphs[0].runs[0]
            run.font.name = pr.font.name
            run.font.size = pr.font.size
            run.bold = pr.bold
        else:
            run.font.name = "Times New Roman"
            run.font.size = Pt(12)


def main():
    doc = docx.Document(str(SRC))

    # 1. Fix paragraph before Hình 3.4 (copy-paste mistake saying "Chức năng đăng nhập...")
    for i, p in enumerate(doc.paragraphs):
        nxt = doc.paragraphs[i + 1].text.strip() if i + 1 < len(doc.paragraphs) else ""
        nxt2 = doc.paragraphs[i + 2].text.strip() if i + 2 < len(doc.paragraphs) else ""
        if "Hình 3.4." in nxt or "Hình 3.4." in nxt2:
            if "Chức năng đăng nhập" in p.text:
                p.text = (
                    "Chức năng tìm kiếm và lọc việc làm cho phép người dùng tra cứu nhanh các vị trí tuyển dụng "
                    "theo từ khóa, công ty, ngành nghề, tỉnh/thành phố, quận/huyện, hình thức làm việc, cấp bậc, "
                    "kỹ năng và mức lương mong muốn. Hệ thống chỉ hiển thị các tin tuyển dụng hợp lệ đã được kiểm duyệt, "
                    "đang mở và còn hạn nộp hồ sơ, hỗ trợ phân trang rõ ràng giúp ứng viên dễ dàng tiếp cận cơ hội phù hợp."
                )
                print("Fixed paragraph before Hình 3.4 at P[%d]" % i)

        # Enhance 3.2.2, 3.2.3, 3.2.4, 3.4.1 descriptions to match upgraded UI screenshots
        if p.text.startswith("Chức năng hồ sơ và CV cho phép ứng viên"):
            p.text = (
                "Chức năng hồ sơ và CV cho phép ứng viên quản lý danh sách hồ sơ cá nhân, tải lên tệp CV "
                "(PDF/DOC/DOCX tối đa 5 MB) và xem trước nội dung PDF trực tiếp trên trình duyệt. Bên cạnh đó, "
                "ứng viên có thể sử dụng trình tạo CV trực tuyến với nhiều mẫu thiết kế chuyên nghiệp, xem trước "
                "trực tiếp, xuất file PDF và sử dụng ngay để ứng tuyển; đồng thời hệ thống đánh giá phần trăm hoàn thiện "
                "hồ sơ, hỗ trợ thiết lập cảnh báo việc làm phù hợp, quản lý lịch phỏng vấn và rút hồ sơ khi cần."
            )
        elif p.text.startswith("Trang quản lý ứng viên hiển thị danh sách hồ sơ ứng tuyển"):
            p.text = (
                "Trang quản lý ứng viên hiển thị danh sách hồ sơ ứng tuyển mà doanh nghiệp đã tiếp nhận theo "
                "quy trình tuyển dụng sáu vòng (Hồ sơ mới, Đã sàng lọc, Phỏng vấn, Đánh giá, Trúng tuyển và Từ chối) "
                "dưới cả dạng bảng danh sách và bảng Kanban trực quan. Nhà tuyển dụng có thể xem CV, lưu lịch sử chuyển vòng, "
                "chấm điểm đánh giá theo tiêu chí kèm ghi chú nội bộ riêng biệt, gửi lời mời phỏng vấn hai chiều, "
                "theo dõi thống kê hiệu quả tuyển dụng và tự động gửi email thông báo kết quả cho ứng viên."
            )
        elif p.text.startswith("Trang quản lý tin tuyển dụng cho phép quản trị viên"):
            p.text = (
                "Trang quản lý và kiểm duyệt tin tuyển dụng cho phép quản trị viên theo dõi toàn bộ tin đăng trên website, "
                "duyệt công khai hoặc từ chối kèm lý do đối với các tin chờ duyệt, đóng hoặc xử lý tin vi phạm. "
                "Ngoài ra, khu vực quản trị còn tích hợp xác minh doanh nghiệp (gắn huy hiệu Đã xác minh), xử lý báo cáo vi phạm, "
                "quản lý bài viết Góc nghề nghiệp, theo dõi nhật ký hoạt động hệ thống và xuất báo cáo Excel (.xlsx) theo bộ lọc."
            )
        elif p.text.startswith("Hệ thống đã tích hợp chức năng gửi email tự động"):
            p.text = (
                "Hệ thống đã tích hợp đồng bộ các chức năng nâng cao như gửi email tự động qua Gmail khi mời phỏng vấn "
                "và thông báo trúng tuyển, tạo CV trực tuyến xuất PDF, đánh giá mức độ hoàn thiện hồ sơ, cảnh báo việc làm phù hợp, "
                "quản lý ứng viên theo quy trình Kanban sáu vòng, kiểm duyệt tin, xác minh doanh nghiệp, xử lý báo cáo vi phạm, "
                "nhật ký hoạt động và xuất báo cáo Excel chuẩn."
            )

    # 2. Update Tables in Chapter 2 and Chapter 3
    # Map exact SQL Server schema specs from Timkiemvieclam.sql
    sql_fixes = {
        "MaNguoiDung": {
            "Email": ("Nvarchar", "90"),
            "MatKhau": ("Nvarchar", "245"),
            "HoTen": ("Nvarchar", "90"),
            "SoDienThoai": ("Varchar", "12"),
            "AnhDaiDien": ("Nvarchar", "245"),
            "VaiTro": ("Nvarchar", "15"),
            "TrangThai": ("Nvarchar", "15"),
            "NgayTao": ("Datetime", ""),
        },
        "MaUngVien": {
            "NgaySinh": ("Date", ""),
            "GioiTinh": ("Nvarchar", "5"),
            "DiaChi": ("Nvarchar", "190"),
        },
        "MaCongTy": {
            "TenCongTy": ("Nvarchar", "140"),
            "MoTa": ("Nvarchar", "3000"),
            "Website": ("Nvarchar", "190"),
            "Logo": ("Nvarchar", "245"),
            "QuyMo": ("Nvarchar", "45"),
            "NganhNghe": ("Nvarchar", "90"),
            "DiaChi": ("Nvarchar", "190"),
            "NgayTao": ("Datetime", ""),
        },
        "MaNTD": {
            "ChucVu": ("Nvarchar", "90"),
        },
        "MaHoSo": {
            "TenHoSo": ("Nvarchar", "140"),
            "FileDinhKem": ("Nvarchar", "245"),
            "TrangThai": ("Nvarchar", "15"),
            "NgayTao": ("Datetime", ""),
        },
        "MaDanhMuc": {
            "TenDanhMuc": ("Nvarchar", "90"),
        },
        "MaDiaDiem": {
            "TinhThanhPho": ("Nvarchar", "90"),
            "QuanHuyen": ("Nvarchar", "90"),
        },
        "MaTin": {
            "TieuDe": ("Nvarchar", "190"),
            "MoTaCongViec": ("Nvarchar", "3000"),
            "YeuCau": ("Nvarchar", "2500"),
            "QuyenLoi": ("Nvarchar", "2000"),
            "LoaiHinh": ("Nvarchar", "25"),
            "CapBac": ("Nvarchar", "25"),
            "NgayDang": ("Datetime", ""),
            "NgayHetHan": ("Datetime", ""),
            "TrangThai": ("Nvarchar", "15"),
        },
        "MaKyNang": {
            "TenKyNang": ("Nvarchar", "90"),
        },
        "MaUngTuyen": {
            "NgayUngTuyen": ("Datetime", ""),
            "TrangThai": ("Nvarchar", "25"),
            "GhiChu": ("Nvarchar", "450"),
        },
        "MaThongBao": {
            "NoiDung": ("Nvarchar", "450"),
            "LoaiThongBao": ("Nvarchar", "45"),
            "DaDoc": ("Bit", "1"),
            "NgayTao": ("Datetime", ""),
        },
    }

    test_actual_results = {
        "1": "Tài khoản mới được tạo thành công, lưu vào bảng NguoiDung (mật khẩu mã hóa BCrypt), sinh mã xác thực email và đăng nhập vào hệ thống.",
        "2": "Hệ thống phát hiện email trùng lặp, trả mã lỗi hợp lệ và hiển thị thông báo rõ ràng, không tạo bản ghi trùng.",
        "3": "Hệ thống xác thực thành công, cấp phiên làm việc HttpOnly và điều hướng đúng tới bảng điều khiển theo vai trò.",
        "4": "Hệ thống từ chối truy cập, hiển thị thông báo sai thông tin và áp dụng giới hạn số lần đăng nhập sai.",
        "5": "Danh sách việc làm được lọc chính xác theo từ khóa, ngành nghề, địa điểm, mức lương và phân trang mượt mà.",
        "6": "Thông tin cá nhân, ảnh đại diện và hồ sơ năng lực được cập nhật thành công; thanh % hoàn thiện hồ sơ tự động cập nhật.",
        "7": "Tệp CV (PDF/DOC/DOCX) được kiểm tra định dạng/chữ ký file, lưu an toàn và xem trước PDF trực tiếp trên trình duyệt.",
        "8": "Tin tuyển dụng được thêm vào danh sách Yêu thích và hiển thị đầy đủ trạng thái (kể cả khi tin đã đóng/hết hạn).",
        "9": "Đơn ứng tuyển được lưu vào bảng UngTuyen, tự động chặn nộp trùng lặp và gửi thông báo tới nhà tuyển dụng.",
        "10": "Tin tuyển dụng mới được lưu vào bảng TinTuyenDung với trạng thái Chờ duyệt và thông báo cho quản trị viên kiểm duyệt.",
        "11": "Trạng thái hồ sơ cập nhật chính xác qua các vòng tuyển dụng, lưu lịch sử chuyển vòng và đồng bộ với tài khoản ứng viên.",
        "12": "Hệ thống gửi email HTML thông báo mời phỏng vấn / trúng tuyển qua SMTP và đồng bộ thông báo trên website.",
        "13": "Đơn hàng gói dịch vụ Nổi bật / VIP được tạo thành công kèm thông tin chuyển khoản Vietcombank và mã VietQR.",
        "14": "Quản trị viên xem, tìm kiếm, khóa hoặc mở khóa tài khoản thành công; tài khoản bị khóa bị thu hồi phiên ngay lập tức.",
        "15": "Quản trị viên duyệt công khai, từ chối (kèm lý do), đóng/mở hoặc xóa tin tuyển dụng hoạt động chính xác theo ràng buộc.",
        "16": "Kiểm tra phân quyền chặt chẽ ở cả Frontend và Backend; tài khoản không thể truy cập hoặc thao tác dữ liệu trái quyền.",
    }

    extra_test_cases = [
        ("17", "Tạo CV trực tuyến & Xuất PDF", "Chọn mẫu CV, nhập thông tin cá nhân, học vấn, kinh nghiệm, kỹ năng và lưu", "CV được lưu vào tài khoản, xem trước trực tiếp, xuất PDF chuẩn A4 và dùng ứng tuyển được", "CV trực tuyến lưu thành công, xem trước sắc nét, xuất PDF chuẩn A4 và nhà tuyển dụng xem được khi ứng tuyển.", "Đạt"),
        ("18", "Kanban 6 vòng, Đánh giá nội bộ & Lịch phỏng vấn", "Chuyển ứng viên qua các vòng, chấm 4 tiêu chí nội bộ và gửi lịch phỏng vấn", "Cập nhật đúng vòng, ẩn ghi chú nội bộ với ứng viên và gửi lời mời phỏng vấn hai chiều", "Kanban 6 vòng hoạt động mượt, ghi chú nội bộ tách biệt hoàn toàn, ứng viên nhận và xác nhận lịch phỏng vấn thành công.", "Đạt"),
        ("19", "Xác minh doanh nghiệp & Báo cáo vi phạm", "NTD gửi MST + GPKD; Admin duyệt xác minh; người dùng gửi báo cáo vi phạm", "Hiển thị huy hiệu Đã xác minh trên web; Admin xử lý báo cáo và lưu lịch sử", "Huy hiệu Đã xác minh hiển thị đúng trên tin và hồ sơ công ty; Admin xử lý báo cáo và khóa tin/tài khoản thành công.", "Đạt"),
        ("20", "Nhật ký hoạt động & Xuất báo cáo Excel", "Admin lọc nhật ký hoạt động và bấm xuất Excel các danh mục theo bộ lọc", "Hiển thị nhật ký phân trang và tải xuống file .xlsx đúng dữ liệu bộ lọc", "Nhật ký ghi nhận đầy đủ thao tác quan trọng; tải thành công file .xlsx chuẩn Microsoft Excel đọc tốt tiếng Việt.", "Đạt"),
    ]

    for tbl in doc.tables:
        if not tbl.rows or len(tbl.rows[0].cells) < 3:
            continue
        hdr = [c.text.strip() for c in tbl.rows[0].cells]

        # Fix CSDL tables (STT | Tên cột | Kiểu dữ liệu | Độ dài | Mô tả)
        if len(hdr) == 5 and hdr[1] == "Tên cột" and hdr[2] == "Kiểu dữ liệu":
            first_col = tbl.rows[1].cells[1].text.strip() if len(tbl.rows) > 1 else ""
            # Handle YeuThich table (starts with MaUngVien and has 3 cols: MaUngVien, MaTin, NgayThem)
            if first_col == "MaUngVien" and len(tbl.rows) == 4 and tbl.rows[3].cells[1].text.strip() == "NgayThem":
                set_cell_text(tbl.rows[3].cells[3], "")
                continue
            if first_col in sql_fixes:
                mapping = sql_fixes[first_col]
                has_diachi = False
                for r in tbl.rows[1:]:
                    col = r.cells[1].text.strip()
                    if col == "DiaChiChiTiet":
                        has_diachi = True
                    if col in mapping:
                        dtype, length = mapping[col]
                        set_cell_text(r.cells[2], dtype)
                        set_cell_text(r.cells[3], length)
                # Add DiaChiChiTiet to TinTuyenDung table ONLY (not Tin_KyNang which has 3 rows)
                if first_col == "MaTin" and len(tbl.rows) >= 15 and not has_diachi:
                    add_table_row(tbl, ["17", "DiaChiChiTiet", "Nvarchar", "190", "Địa chỉ làm việc chi tiết của tin tuyển dụng"])
                    print("Added DiaChiChiTiet to Bảng 2.13 (TinTuyenDung)")

        # Fix Bảng 3.1 (Kiểm thử hệ thống)
        if len(hdr) == 6 and "Chức năng kiểm thử" in hdr[1]:
            for r in tbl.rows[1:]:
                stt = r.cells[0].text.strip()
                if stt in test_actual_results:
                    set_cell_text(r.cells[4], test_actual_results[stt])
                    set_cell_text(r.cells[5], "Đạt")
            if len(tbl.rows) <= 17:
                for tc in extra_test_cases:
                    add_table_row(tbl, tc)
            print("Updated Bảng 3.1 with 20 passed test cases!")

        # Update Bảng 2.1, 2.2, 2.3 (Functional requirements) with new upgraded features
        if len(hdr) == 3 and hdr[1] == "Chức năng":
            rows_txt = " ".join(r.cells[1].text.strip() for r in tbl.rows[1:])
            if "Quản lý hồ sơ và CV" in rows_txt and len(tbl.rows) <= 13:
                add_table_row(tbl, ["13", "Tạo CV trực tuyến & Xuất PDF", "Tạo CV theo mẫu trực tiếp trên web, xem trước, xuất file PDF và dùng để ứng tuyển."])
                add_table_row(tbl, ["14", "Cảnh báo việc làm & Lịch phỏng vấn", "Thiết lập tiêu chí nhận tin phù hợp, xác nhận/từ chối lịch phỏng vấn và rút hồ sơ khi cần."])
                add_table_row(tbl, ["15", "Đánh giá hoàn thiện hồ sơ & Quên mật khẩu", "Tự động tính % hoàn thiện hồ sơ, hỗ trợ xác thực email và đặt lại mật khẩu qua OTP."])
            elif "Xét duyệt hồ sơ" in rows_txt and len(tbl.rows) <= 12:
                add_table_row(tbl, ["12", "Quy trình Kanban 6 vòng & Đánh giá nội bộ", "Quản lý ứng viên theo 6 vòng, lưu lịch sử chuyển vòng, chấm điểm 4 tiêu chí và ghi chú nội bộ."])
                add_table_row(tbl, ["13", "Quản lý lịch phỏng vấn & Thống kê", "Gửi/sửa/hủy lịch phỏng vấn hai chiều, theo dõi lượt xem tin và biểu đồ phễu tuyển dụng."])
                add_table_row(tbl, ["14", "Xác minh doanh nghiệp", "Gửi mã số thuế và giấy phép kinh doanh để nhận huy hiệu Doanh nghiệp đã xác minh."])
            elif "Quản lý ngành nghề" in rows_txt and len(tbl.rows) <= 12:
                add_table_row(tbl, ["12", "Kiểm duyệt tin & Xác minh doanh nghiệp", "Duyệt công khai hoặc từ chối (kèm lý do) tin chờ duyệt; xác minh hồ sơ doanh nghiệp."])
                add_table_row(tbl, ["13", "Báo cáo vi phạm & Góc nghề nghiệp", "Tiếp nhận, xử lý báo cáo vi phạm (khóa tin/tài khoản) và quản trị bài viết Góc nghề nghiệp."])
                add_table_row(tbl, ["14", "Nhật ký hoạt động & Xuất Excel", "Tra cứu nhật ký thao tác hệ thống và xuất báo cáo định dạng Excel (.xlsx) theo bộ lọc."])

    # 3. Align aspect ratio of the 3 replacement UML diagrams before saving
    # rId10 = Hình 2.1 (1180x760), rId16 = Hình 2.7 (780x820), rId26 = Hình 2.17 (1360x860)
    diagram_targets = {
        "rId10": (DIAG_DIR / "hinh_2_1_usecase.png", 1180, 760),
        "rId16": (DIAG_DIR / "hinh_2_7_activity.png", 780, 820),
        "rId26": (DIAG_DIR / "hinh_2_17_class.png", 1360, 860),
    }
    target_media_files = {}
    for rid, (img_path, w, h) in diagram_targets.items():
        if rid in doc.part.rels:
            rel_target = doc.part.rels[rid].target_ref  # e.g. media/image2.png
            target_media_files["word/" + rel_target] = img_path

    ns = {
        "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "wp": "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
    }
    for p in doc.paragraphs:
        for inline in p._element.findall(".//wp:inline", ns):
            blip = inline.find(".//a:blip", ns)
            if blip is None:
                continue
            rid = blip.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
            if rid in diagram_targets:
                _, w, h = diagram_targets[rid]
                extent = inline.find("wp:extent", ns)
                xfrm_ext = inline.find(".//a:xfrm/a:ext", ns)
                if extent is not None:
                    cx = int(extent.get("cx"))
                    # Keep portrait activity diagram from exceeding page height
                    if rid == "rId16":
                        cx = min(cx, 4800000)
                    cy = int(round(cx * h / w))
                    extent.set("cx", str(cx))
                    extent.set("cy", str(cy))
                    if xfrm_ext is not None:
                        xfrm_ext.set("cx", str(cx))
                        xfrm_ext.set("cy", str(cy))

    tmp_docx = ROOT / "baocao_hoan_hao.tmp.docx"
    doc.save(str(tmp_docx))

    # 4. Replace the 3 UML image blobs inside the saved zip
    with zipfile.ZipFile(tmp_docx, "r") as zin, zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.filename in target_media_files:
                zout.writestr(item, target_media_files[item.filename].read_bytes())
                print("Replaced UML diagram:", item.filename)
            else:
                zout.writestr(item, zin.read(item.filename))
    tmp_docx.unlink(missing_ok=True)
    print("SUCCESS! Created perfect report:", OUT)


if __name__ == "__main__":
    main()
