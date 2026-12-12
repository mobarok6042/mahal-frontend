"use client";

import { useSyncExternalStore } from "react";

/** Re-render once every 30 seconds. */
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(id);
}

function currentTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Clock. The server renders an empty value, so the first HTML matches the client. */
function Clock() {
  const time = useSyncExternalStore(subscribe, currentTime, () => "");

  return <time className="tabular-nums">{time}</time>;
}

/** Top menu bar in the style of a desktop operating system. */
export default function MenuBar() {
  return (
    <header className="flex h-7 shrink-0 items-center justify-between bg-black/25 px-3 text-xs text-white backdrop-blur-md">
      <span className="font-semibold tracking-wide">Mahal</span>
      <div className="flex items-center gap-4 text-white/85">
        <span>Pilot</span>
        <Clock />
      </div>
    </header>
  );
}
