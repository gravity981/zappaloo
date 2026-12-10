import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import PreviewShell from "./PreviewShell.tsx";
import "./styles.css";

const root = document.getElementById("root");
if (root === null) throw new Error("The preview root element is missing");
createRoot(root).render(
  <StrictMode>
    <PreviewShell />
  </StrictMode>,
);
