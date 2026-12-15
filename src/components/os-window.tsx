import type { ReactNode } from "react";
import MenuBar from "@/components/menu-bar";
import MotionBackground from "@/components/motion-background";

/**
 * Same wallpaper and window chrome as the landing page, for the auth screens.
 * Auth forms can be taller than a short screen, so this page may scroll.
 */
export default function OsWindow({
  title,
  wide = false,
  children,
}: {
  title: string;
  /** Wider window for the dashboard. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="isolate relative flex h-dvh w-full flex-col overflow-y-auto bg-[linear-gradient(135deg,#0b3b43_0%,#0f2a4a_55%,#1e1b4b_100%)] text-white">
      <MotionBackground />
      <MenuBar />

      <div className="flex flex-1 p-3 sm:p-6">
        <section
          aria-labelledby="window-title"
          className={`relative m-auto w-full ${wide ? "max-w-5xl" : "max-w-md"} rounded-2xl border border-white/20 bg-white/10 shadow-2xl backdrop-blur-xl`}
        >
          <header className="flex items-center gap-2 border-b border-white/15 px-4 py-2.5">
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-[#28c840]" />
            <h1
              id="window-title"
              className="flex-1 text-center text-xs font-medium text-white/70"
            >
              {title}
            </h1>
            <span aria-hidden="true" className="w-10" />
          </header>

          <div className="p-5 sm:p-7">{children}</div>
        </section>
      </div>
    </main>
  );
}
