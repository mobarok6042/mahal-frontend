import Link from "next/link";
import Dock from "@/components/dock";
import MenuBar from "@/components/menu-bar";
import MotionBackground from "@/components/motion-background";

const features = [
  "Manage products and inventory.",
  "Record purchases from suppliers.",
  "Process customer orders and sales.",
  "Track profits and expenses.",
  "Manage employees and permissions.",
  "Generate invoices.",
  "Monitor business performance.",
  "Receive low-stock notifications.",
];

export default function Home() {
  return (
    <main className="isolate relative flex h-dvh w-full flex-col overflow-hidden bg-[linear-gradient(135deg,#0b3b43_0%,#0f2a4a_55%,#1e1b4b_100%)] text-white">
      <MotionBackground />
      <MenuBar />

      <div className="flex min-h-0 flex-1 items-center justify-center px-3 py-3 sm:px-6 sm:py-5">
        <section
          aria-labelledby="welcome-title"
          className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/20 bg-white/10 shadow-2xl backdrop-blur-xl"
        >
          {/* Window title bar */}
          <header className="flex shrink-0 items-center gap-2 border-b border-white/15 px-4 py-2.5">
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-[#28c840]" />
            <p className="flex-1 text-center text-xs font-medium text-white/70">
              Welcome to Mahal
            </p>
            <span aria-hidden="true" className="w-10" />
          </header>

          <div className="win-body grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden p-4 sm:gap-6 sm:p-7 md:grid-cols-[1.1fr_1fr] md:gap-8">
            {/* Introduction and actions */}
            <div className="flex min-h-0 flex-col justify-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-200 sm:text-xs">
                Business management
              </p>
              <h1
                id="welcome-title"
                className="mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl"
              >
                Run your shop from one screen.
              </h1>
              <p className="mt-3 hidden text-sm leading-relaxed text-white/75 sm:block sm:text-base">
                Mahal keeps stock, sales, purchases, expenses and staff in one
                app, so you always know what is on the shelf and what you
                earned.
              </p>
              <div className="mt-4 flex flex-wrap gap-3 sm:mt-6">
                <Link
                  href="/register"
                  className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow transition-colors hover:bg-teal-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  Start free pilot
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  Sign in
                </Link>
              </div>
            </div>

            {/* Feature list */}
            <div className="flex min-h-0 flex-col rounded-xl border border-white/15 bg-black/20 p-2.5 sm:p-4">
              <h2 className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-white/60 sm:text-xs">
                Features
              </h2>
              <ul className="flex min-h-0 flex-col gap-0.5 overflow-hidden sm:gap-1">
                {features.map((feature, index) => (
                  <li
                    key={feature}
                    className="feature-row flex items-center gap-3 rounded-lg px-2 py-1.5 text-[13px] transition-colors hover:bg-white/10 sm:py-2 sm:text-sm"
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-teal-400/25 text-[11px] font-semibold text-teal-100"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      <Dock />
    </main>
  );
}
