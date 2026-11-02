import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export default function ResumePdfViewer({ url, title }) {
  const [pdf, setPdf] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [renderedKey, setRenderedKey] = useState("");
  const renderKey = String(pageNumber);
  const rendering = renderedKey !== renderKey;
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const canvas = useRef(null);
  useEffect(() => {
    let disposed = false;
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
        const viewport = page.getViewport({
          scale: 1.5,
        });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.current.width = Math.floor(viewport.width * ratio);
        canvas.current.height = Math.floor(viewport.height * ratio);
        canvas.current.style.width = "100%";
        canvas.current.style.height = "auto";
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
  }, [pdf, pageNumber]);
  return (
    <div className="resume-pdf-viewer">
      {pdf && (
        <div className="resume-pdf-pagination">
          <button
            className="resume-page-button"
            aria-label="Trang PDF trước"
            disabled={pageNumber <= 1 || rendering}
            onClick={() => setPageNumber((value) => value - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            Trang {pageNumber} / {pdf.numPages}
          </span>
          <button
            className="resume-page-button"
            aria-label="Trang PDF tiếp"
            disabled={pageNumber >= pdf.numPages || rendering}
            onClick={() => setPageNumber((value) => value + 1)}
          >
            <ChevronRight size={17} />
          </button>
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
              key={pageNumber}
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
