import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/noto-sans-kr";
import "./styles.css";
import "./app-shell.css";
import "./overview.css";
import "./alternatives.css";
import "./picker-types.css";
import "./discovery.css";
import "./classroom.css";
import "./decision-brief.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(<React.StrictMode><App/></React.StrictMode>);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const base = new URL(import.meta.env.BASE_URL, window.location.href);
    navigator.serviceWorker.register(new URL("sw.js", base), { scope: base.pathname }).catch(() => {});
  });
}
