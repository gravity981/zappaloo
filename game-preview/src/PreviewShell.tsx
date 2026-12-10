// The preview has two tools that share its server: the world preview and the minigame preview (story 7b).
// The page remembers the tool in the address (`?tool=minigame`), so a reload stays where it was.
import { useState } from "react";
import App from "./App.tsx";
import MinigamePreview from "./minigame/MinigamePreview.tsx";

type Tool = "world" | "minigame";

function currentTool(): Tool {
  return new URLSearchParams(window.location.search).get("tool") === "minigame"
    ? "minigame"
    : "world";
}

export default function PreviewShell() {
  const [tool, setTool] = useState<Tool>(currentTool);

  function choose(next: Tool): void {
    const url = new URL(window.location.href);
    if (next === "world") url.searchParams.delete("tool");
    else url.searchParams.set("tool", next);
    window.history.replaceState(null, "", url);
    setTool(next);
  }

  return (
    <>
      <nav className="preview-tools" aria-label="Preview tool">
        {(["world", "minigame"] as const).map((id) => (
          <button
            key={id}
            aria-pressed={tool === id}
            className={tool === id ? "active" : undefined}
            onClick={() => {
              choose(id);
            }}
            type="button"
          >
            {id === "world" ? "World" : "Minigame"}
          </button>
        ))}
      </nav>
      {tool === "world" ? <App /> : <MinigamePreview />}
    </>
  );
}
