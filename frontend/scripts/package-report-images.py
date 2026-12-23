import html
import json
from pathlib import Path
import struct

root = Path(__file__).resolve().parents[2] / "bao-cao" / "anh-giao-dien-2026-11-30"
data = json.loads((root / "danh-sach-anh.json").read_text(encoding="utf-8"))
groups = [
    ("01_cong_khai", "Trang công khai và tài khoản"),
    ("02_ung_vien", "Khu vực ứng viên"),
    ("03_nha_tuyen_dung", "Khu vực nhà tuyển dụng"),
    ("04_quan_tri", "Khu vực quản trị viên"),
]
preferred = {"01", "02", "03", "05", "06", "12", "13", "14", "15", "16", "19", "20", "22", "23", "24", "25", "29", "30", "31"}
for item in data["images"]:
    target = root / item["file"]
    with target.open("rb") as file:
        header = file.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n", target
    item["width"], item["height"] = struct.unpack(">II", header[16:24])
    assert item["width"] >= 1440 and item["height"] >= 900, target
    item["recommended"] = item["number"] in preferred
data["imageCount"] = len(data["images"])
data["fullPageCount"] = len(list((root / "toan_trang").glob("*.png")))
(root / "danh-sach-anh.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

sections = []
for key, label in groups:
    cards = []
    for item in data["images"]:
        if not item["file"].startswith(key + "/"):
            continue
        filename = html.escape(item["file"])
        tag = '<span class="tag">Đề xuất đưa vào báo cáo</span>' if item["recommended"] else '<span class="tag secondary">Ảnh bổ sung</span>'
        extra = f'<p class="note">{html.escape(item["note"])}</p>' if item.get("note") else ""
        full_link = f'<a href="{html.escape(item["fullFile"])}">Ảnh dài toàn trang</a>' if item.get("fullFile") else ""
        cards.append(f'<article>{tag}<a href="{filename}" target="_blank"><img src="{filename}" alt="{html.escape(item["caption"])}"></a><h3>Hình {item["number"]}. {html.escape(item["caption"])}</h3><p>{filename} · {item["width"]} × {item["height"]}</p>{extra}{full_link}</article>')
    sections.append(f'<section id="{key}"><h2>{html.escape(label)} <small>({len(cards)} ảnh)</small></h2><div class="grid">' + "".join(cards) + '</div></section>')
style = '''*{box-sizing:border-box}body{margin:0;background:#fdfafb;color:#2b141e;font:15px/1.5 Arial,sans-serif}header{padding:28px 4%;background:#fff;border-bottom:1px solid #f0d8de}h1{color:#581c33;margin:0 0 8px}header p{font-size:15px}nav{display:flex;gap:20px;flex-wrap:wrap;margin-top:18px}main{padding:12px 4% 32px}section{padding-top:16px}h2{font-size:23px;color:#581c33}h2 small{font-weight:normal;font-size:15px}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}article{background:#fff;border:1px solid #f0d8de;border-radius:10px;padding:12px;min-width:0}img{width:100%;display:block;aspect-ratio:1.44;object-fit:contain;background:#fdfafb;border:1px solid #f5e8ed}h3{font-size:14px;line-height:1.5;margin:10px 0 6px}p{font-size:12px;color:#7d5a67;overflow-wrap:anywhere;margin:6px 0}a{color:#9d3450}.tag{display:inline-block;font-size:11px;background:#fbe7ed;color:#75263d;border-radius:5px;padding:3px 7px;margin-bottom:10px}.secondary{background:#f4f2f3;color:#6e6267}.note{padding-top:5px}@media(max-width:1000px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:650px){.grid{grid-template-columns:1fr}}'''
document = f'''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ảnh giao diện báo cáo TRUCHA</title><style>{style}</style><header><h1>Bộ ảnh giao diện TRUCHA</h1><p><b>{len(data['images'])} ảnh chính</b> và {data['fullPageCount']} ảnh dài toàn trang · PNG độ phân giải cao, chụp từ website ngày 30/11/2026.</p><p>Ảnh có nhãn “Đề xuất đưa vào báo cáo” là bộ {len(preferred)} ảnh cốt lõi. Các ảnh còn lại dùng khi cần trình bày chi tiết hoặc làm phụ lục.</p><p>Bấm ảnh để mở bản gốc. Trong Word: Insert → Pictures → This Device. Giữ tỷ lệ ảnh và đổi số hình theo chương báo cáo của bạn.</p><a href="CHU_THICH_ANH.txt">Mở danh sách chú thích ảnh</a><nav>{''.join(f'<a href="#{key}">{label}</a>' for key,label in groups)}</nav></header><main>{''.join(sections)}</main></html>'''
(root / "XEM_ANH.html").write_text(document, encoding="utf-8")
lines = ["BỘ ẢNH GIAO DIỆN WEBSITE TRUCHA", "", f"{len(data['images'])} ảnh PNG chính + {data['fullPageCount']} ảnh toàn trang.", "", "Ảnh được chụp từ website thực tế. Các biểu mẫu được điền để minh họa và chưa gửi lưu.", "Ảnh thanh toán là bước xem trước, không có giao dịch phát sinh.", "Đổi số hình theo chương báo cáo. Khi chèn vào Word, giữ nguyên tỷ lệ ảnh.", ""]
for key,label in groups:
    lines.extend([label.upper(), ""])
    for item in data["images"]:
        if not item["file"].startswith(key + "/"):
            continue
        lines += [f'Hình {item["number"]}. {item["caption"]}', f'  Tệp: {item["file"]}', f'  Mức ưu tiên: {"Đề xuất đưa vào báo cáo" if item["recommended"] else "Bổ sung / phụ lục"}']
        if item.get("note"):
            lines.append("  Ghi chú: " + item["note"])
        lines.append("")
(root / "CHU_THICH_ANH.txt").write_text("\n".join(lines), encoding="utf-8-sig")
print(json.dumps({"images":len(data["images"]), "fullPages":data["fullPageCount"], "recommended":len(preferred), "issues":data["issues"], "blockedWrites":data["blockedWrites"]}, ensure_ascii=False))
