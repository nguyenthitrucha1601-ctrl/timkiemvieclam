import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { JobPreviewContext } from "./JobPreviewContext";
import { DashboardModal } from "./DashboardModal";
import { JobDetailPage } from "./JobDetailPage";

export function JobPreviewProvider({ user, notify, children }) {
  const [jobId, setJobId] = useState(null);
  const location = useLocation();
  const open = useCallback((id) => setJobId(String(id)), []);

  useEffect(() => setJobId(null), [location.key]);

  function close() {
    // The application dialog handles its own Escape key and pending submission.
    if (document.querySelector(".public-job-preview-modal .modal-backdrop"))
      return;
    setJobId(null);
  }

  return (
    <JobPreviewContext.Provider value={open}>
      {children}
      {jobId !== null &&
        createPortal(
          <DashboardModal
            title="Chi tiết tin tuyển dụng"
            className="public-job-preview-modal"
            close={close}
          >
            <JobDetailPage
              key={jobId}
              jobId={jobId}
              embedded
              user={user}
              notify={notify}
            />
            <div className="public-job-preview-footer">
              <button
                type="button"
                className="button button-outline"
                onClick={close}
              >
                Đóng cửa sổ
              </button>
            </div>
          </DashboardModal>,
          document.body,
        )}
    </JobPreviewContext.Provider>
  );
}
