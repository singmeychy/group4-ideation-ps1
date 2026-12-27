import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/app/index.css";
import ForecastApp from "./ForecastApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ForecastApp />
  </StrictMode>,
);
