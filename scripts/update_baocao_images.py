import shutil
import zipfile
from pathlib import Path

ROOT = Path(r"c:\HK1\HUONGDOITUONG\BAOCAO")
DOCX_PATH = ROOT / "baocao.docx"
BACKUP_PATH = ROOT / "baocao_backup_truoc_khi_chen_anh.docx"
SHOTS_DIR = ROOT / ".dev" / "baocao-screenshots"

# Skip image34.png (Hình 3.11 Email mời phỏng vấn) and image35.png (Hình 3.12 Email trúng tuyển)
TARGET_IMAGES = [
    f"image{i}.png" for i in range(24, 45) if i not in (34, 35)
]


def main():
    if not DOCX_PATH.exists():
        raise FileNotFoundError(DOCX_PATH)

    if not BACKUP_PATH.exists():
        shutil.copy2(DOCX_PATH, BACKUP_PATH)
        print(f"Created backup: {BACKUP_PATH}")

    missing = [name for name in TARGET_IMAGES if not (SHOTS_DIR / name).exists()]
    if missing:
        raise FileNotFoundError(f"Missing screenshots: {missing}")

    tmp_docx = DOCX_PATH.with_suffix(".tmp.docx")
    replaced = []

    with zipfile.ZipFile(DOCX_PATH, "r") as zin, zipfile.ZipFile(tmp_docx, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            fname = item.filename
            if fname.startswith("word/media/") and fname.split("/")[-1] in TARGET_IMAGES:
                img_name = fname.split("/")[-1]
                zout.writestr(item, (SHOTS_DIR / img_name).read_bytes())
                replaced.append(img_name)
            else:
                zout.writestr(item, zin.read(fname))

    shutil.move(tmp_docx, DOCX_PATH)
    print(f"SUCCESS! Replaced {len(replaced)} screenshots in {DOCX_PATH}:")
    print(", ".join(sorted(replaced)))


if __name__ == "__main__":
    main()
