import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

// Optional brand colours: any CSS file in src/brand/ (gitignored) loads after the defaults.
const brandCss = import.meta.glob<string>("./brand/*.css", { eager: true, query: "?inline", import: "default" });
for (const css of Object.values(brandCss)) {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
}
import { Article } from "./pages/Article";
import { Home } from "./pages/Home";

// No router: ?page=home or ?page=article.
const page = new URLSearchParams(location.search).get("page");

createRoot(document.getElementById("root")!).render(
  <StrictMode>{page === "article" ? <Article /> : <Home />}</StrictMode>,
);
