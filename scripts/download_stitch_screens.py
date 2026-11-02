import os
import sys
import json
import re
import urllib.request
import shutil
import unicodedata

if sys.stdout:
    sys.stdout.reconfigure(encoding='utf-8')
if sys.stderr:
    sys.stderr.reconfigure(encoding='utf-8')

PROJECT_ID = "8615409192536394513"
SCREEN_IDS = [
    ("18a457bd7db640bcaa671a3ab4d1bdb3", "Screen 1"),
    ("4c2736e1711c4a89914a874dc1e82b06", "Screen 2"),
    ("13024512964515105205", "Screen 3 - Screenshot"),
    ("78e7931cee2042689a9c5b05596daeae", "Screen 4"),
    ("8bd52a888dc34e068f6cd2700b9ebde8", "Screen 5"),
    ("a71ae046804d40b6b0e607d2e9de68ae", "Screen 6"),
    ("af6aacb432b841c8b59537456debe2c0", "Screen 7"),
    ("e788785e8bee435a97b3d6bdcf0765aa", "Screen 8"),
    ("f32c244a1b784f3aa1217de3875db0ff", "Screen 9"),
]

MCP_URL = "https://stitch.googleapis.com/mcp"
# Keep credentials outside the repository, for example:
#   $env:STITCH_API_KEY = "..."
API_KEY = os.environ.get("STITCH_API_KEY", "")
if not API_KEY:
    raise RuntimeError("Set STITCH_API_KEY before running this script.")

WORKSPACE_DIR = r"c:\HK1\HUONGDOITUONG\TIM_KIEM_VIEC_LAM\BAOCAO"
OUTPUT_DIR = os.path.join(WORKSPACE_DIR, "stitch_designs")
ARTIFACT_DIR = r"C:\Users\nguye\.gemini\antigravity-ide\brain\829ab559-73f8-44f8-b904-242ad369dc0c"
ARTIFACT_IMG_DIR = os.path.join(ARTIFACT_DIR, "stitch_screenshots")

os.makedirs(os.path.join(OUTPUT_DIR, "screenshots"), exist_ok=True)
os.makedirs(os.path.join(OUTPUT_DIR, "html"), exist_ok=True)
os.makedirs(ARTIFACT_IMG_DIR, exist_ok=True)

def mcp_call(method_name, arguments, call_id=1):
    payload = {
        "jsonrpc": "2.0",
        "id": call_id,
        "method": "tools/call",
        "params": {
            "name": method_name,
            "arguments": arguments
        }
    }
    data = json.dumps(payload).encode("utf-8")
    headers = {
        "X-Goog-Api-Key": API_KEY,
        "Content-Type": "application/json",
        "Accept": "application/json"
    }
    req = urllib.request.Request(MCP_URL, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=60) as resp:
        res = json.loads(resp.read().decode("utf-8"))
        if "error" in res:
            raise RuntimeError(f"MCP Error: {res['error']}")
        content = res["result"]["content"]
        for c in content:
            if c.get("type") == "text":
                return json.loads(c["text"])
        return res["result"]

def slugify(text):
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode('ascii')
    text = re.sub(r"[^\w\s-]", "", text).strip().lower()
    return re.sub(r"[-\s]+", "_", text)

def download_file(url, target_path):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0"}
    )
    with urllib.request.urlopen(req, timeout=120) as resp, open(target_path, "wb") as f:
        shutil.copyfileobj(resp, f)

print("1. Fetching Project Details...")
project_details = mcp_call("get_project", {"name": f"projects/{PROJECT_ID}"}, call_id=100)
print(f"Project Title: {project_details.get('title')}")
theme = project_details.get("designTheme", {})
print(f"Font: {theme.get('font')} | Custom Color: {theme.get('customColor')} | Color Mode: {theme.get('colorMode')}")

with open(os.path.join(OUTPUT_DIR, "project.json"), "w", encoding="utf-8") as f:
    json.dump(project_details, f, indent=2, ensure_ascii=False)

collected_screens = []

for idx, (sid, default_name) in enumerate(SCREEN_IDS, 1):
    print(f"\n[{idx}/9] Fetching Screen: {sid}...")
    try:
        screen_data = mcp_call("get_screen", {"name": f"projects/{PROJECT_ID}/screens/{sid}"}, call_id=idx)
        title = screen_data.get("title", default_name)
        safe_title = slugify(title) or f"screen_{idx}"
        print(f"   Title: {title}")
        print(f"   Dimensions: {screen_data.get('width')}x{screen_data.get('height')}")

        # Download screenshot
        screenshot_info = screen_data.get("screenshot", {})
        screenshot_url = screenshot_info.get("downloadUrl")
        screenshot_filename = f"{idx:02d}_{safe_title}.png"
        screenshot_dest = os.path.join(OUTPUT_DIR, "screenshots", screenshot_filename)

        if screenshot_url:
            print(f"   Downloading image -> {screenshot_filename}...")
            download_file(screenshot_url, screenshot_dest)
            # Copy to artifact folder for markdown embedding
            artifact_img_dest = os.path.join(ARTIFACT_IMG_DIR, screenshot_filename)
            shutil.copyfile(screenshot_dest, artifact_img_dest)
            screen_data["local_screenshot"] = screenshot_dest
            screen_data["artifact_screenshot"] = artifact_img_dest

        # Download HTML code
        html_info = screen_data.get("htmlCode", {})
        html_url = html_info.get("downloadUrl")
        html_filename = f"{idx:02d}_{safe_title}.html"
        html_dest = os.path.join(OUTPUT_DIR, "html", html_filename)

        if html_url:
            print(f"   Downloading code -> {html_filename}...")
            download_file(html_url, html_dest)
            screen_data["local_html"] = html_dest

        collected_screens.append({
            "index": idx,
            "id": sid,
            "title": title,
            "safe_title": safe_title,
            "screenshot_filename": screenshot_filename,
            "html_filename": html_filename,
            "width": screen_data.get("width"),
            "height": screen_data.get("height"),
            "raw": screen_data
        })
    except Exception as e:
        print(f"   ERROR fetching screen {sid}: {e}")

with open(os.path.join(OUTPUT_DIR, "screens_summary.json"), "w", encoding="utf-8") as f:
    json.dump(collected_screens, f, indent=2, ensure_ascii=False)

print("\nAll downloads completed successfully!")
