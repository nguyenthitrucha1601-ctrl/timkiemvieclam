import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./brand-colors.css";
import "./styles.css";
import "./extra.css";
import "./reference-theme.css";
import "./forest-theme.css";
import "./header.css";
import "./company-profile.css";
import "./job-detail.css";
import "./resume-workspace.css";
import "./candidate-pages.css";
import "./notification-center.css";
import "./account-workspace.css";
import "./ui-audit.css";
import "./job-editor.css";
import "./times-new-roman.css";
import "./jobs-portal.css";
import "./auth.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
