import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

const ZOOM_MIN = 0.75;
const ZOOM_MAX = 2.0;
const ZOOM_STEP = 0.25;

export default function ResumePdfViewer({ url, title, fit = false }) {
  const [pdf, setPdf] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(null); // null = auto fit in fit mode
  const [renderedKey, setRenderedKey] = useState("");
  const renderKey = `${pageNumber}:${zoom ?? "fit"}`;
  const rendering = renderedKey !== renderKey;
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const canvas = useRef(null);

  useEffect(() => {
    let disposed = false;
    setPageNumber(1);
    setZoom(null);
    setError("");
    const task = getDocument({
      url,
      cMapUrl: "/pdf-assets/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/pdf-assets/standard_fonts/",
      wasmUrl: "/pdf-assets/wasm/",
    });
    task.promise
      .then((document) => {
        if (!disposed) setPdf(document);
      })
      .catch((err) => {
        if (!disposed)
          setError(
            err.name === "PasswordException"
              ? "PDF được bảo vệ bằng mật khẩu. Tải file để mở bằng trình đọc PDF của bạn."
              : "Không thể đọc bản xem trước PDF. Bạn vẫn có thể tải file hoặc tải lên một PDF khác.",
          );
      });
    return () => {
      disposed = true;
      task.destroy().catch(() => {});
    };
  }, [url]);

  useEffect(() => {
    if (!pdf) return;
    let disposed = false,
      task;
    setRenderedKey("");
    setText("");
    async function render() {
      try {
        const page = await pdf.getPage(pageNumber);
        if (disposed || !canvas.current) return;
        const scale = fit ? (zoom ? 1.35 * zoom : 1.75) : 1.5;
        const viewport = page.getViewport({ scale });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.current.width = Math.floor(viewport.width * ratio);
        canvas.current.height = Math.floor(viewport.height * ratio);
        if (fit && zoom === null) {
          canvas.current.style.width = "auto";
          canvas.current.style.height = "auto";
        } else if (fit && zoom !== null) {
          canvas.current.style.width = `${Math.floor(viewport.width)}px`;
          canvas.current.style.height = `${Math.floor(viewport.height)}px`;
        } else {
          canvas.current.style.width = "100%";
          canvas.current.style.height = "auto";
        }
        task = page.render({
          canvas: canvas.current,
          viewport,
          transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
        });
        await task.promise;
        const content = await page.getTextContent();
        if (!disposed) {
          setText(content.items.map((item) => item.str || "").join(" "));
          setRenderedKey(renderKey);
        }
      } catch (err) {
        if (!disposed && err.name !== "RenderingCancelledException") {
          setError(
            "Không thể hiển thị trang PDF này. Bạn có thể tải file để xem.",
          );
          setRenderedKey(renderKey);
        }
      }
    }
    render();
    return () => {
      disposed = true;
      task?.cancel();
    };
  }, [pdf, pageNumber, fit, zoom, renderKey]);

  const zoomOut = () =>
    setZoom((z) => {
      const next = Number(((z ?? 1) - ZOOM_STEP).toFixed(2));
      return Math.max(ZOOM_MIN, next);
    });

  const zoomIn = () =>
    setZoom((z) => {
      const next = Number(((z ?? 1) + ZOOM_STEP).toFixed(2));
      return Math.min(ZOOM_MAX, next);
    });

  return (
    <div
      className={`resume-pdf-viewer ${fit ? "is-fit" : ""} ${
        fit && zoom !== null ? "is-zoomed" : ""
      }`}
    >
      {pdf && (
        <div className="resume-pdf-pagination">
          <div className="resume-pdf-nav">
            <button
              type="button"
              className="resume-page-button"
              aria-label="Trang PDF trước"
              disabled={pageNumber <= 1 || rendering}
              onClick={() => setPageNumber((value) => value - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              Trang {pageNumber} / {pdf.numPages}
            </span>
            <button
              type="button"
              className="resume-page-button"
              aria-label="Trang PDF tiếp"
              disabled={pageNumber >= pdf.numPages || rendering}
              onClick={() => setPageNumber((value) => value + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          {fit && (
            <div className="resume-pdf-zoom">
              <button
                type="button"
                className="resume-page-button"
                aria-label="Thu nhỏ"
                title="Thu nhỏ"
                disabled={(zoom ?? 1) <= ZOOM_MIN || rendering}
                onClick={zoomOut}
              >
                <ZoomOut size={15} />
              </button>
              <span className="resume-zoom-label">
                {zoom === null ? "Vừa khung" : `${Math.round(zoom * 100)}%`}
              </span>
              <button
                type="button"
                className="resume-page-button"
                aria-label="Phóng to"
                title="Phóng to"
                disabled={(zoom ?? 1) >= ZOOM_MAX || rendering}
                onClick={zoomIn}
              >
                <ZoomIn size={15} />
              </button>
              {zoom !== null && (
                <button
                  type="button"
                  className="resume-page-button"
                  aria-label="Vừa khung"
                  title="Vừa khung"
                  disabled={rendering}
                  onClick={() => setZoom(null)}
                >
                  <RotateCcw size={14} />
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <div className="resume-pdf-canvas-wrap">
        {error ? (
          <div className="resume-preview-empty cv-file-error">
            <FileText size={35} />
            <p role="alert">{error}</p>
          </div>
        ) : (
          <>
            {rendering && (
              <p className="resume-pdf-loading" role="status">
                Đang hiển thị PDF…
              </p>
            )}
            <canvas
              key={renderKey}
              ref={canvas}
              className="resume-pdf-canvas"
              role="img"
              aria-label={`CV ${title}, trang ${pageNumber}`}
              data-rendered={!rendering}
              style={{ visibility: rendering ? "hidden" : "visible" }}
            />
            <p className="resume-pdf-text">{text}</p>
          </>
        )}
      </div>
    </div>
  );
}
