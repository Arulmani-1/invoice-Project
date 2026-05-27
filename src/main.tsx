import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HeadProvider } from "react-head";
/* Bootstrap first */
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";

/* Tailwind next */
import "./index.css";

import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HeadProvider>
    <App />
    </HeadProvider>
  </StrictMode>
);
