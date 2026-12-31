import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { OfflineCheckApp } from "./OfflineCheckApp";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <OfflineCheckApp />
  </StrictMode>
);
