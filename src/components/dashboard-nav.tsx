import { DASHBOARD_SECTIONS, type DashboardSection } from "@/lib/dashboard";

/** Side navigation for the dashboard. A row of tabs on small screens, a column on medium and up. */
export default function DashboardNav({
  active,
  onSelect,
}: {
  active: DashboardSection;
  onSelect: (section: DashboardSection) => void;
}) {
  return (
    <nav aria-label="Dashboard sections" className="md:w-52 md:shrink-0">
      <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        {DASHBOARD_SECTIONS.map((section) => {
          const isActive = section.id === active;
          return (
            <li key={section.id} className="shrink-0">
              <button
                type="button"
                aria-current={isActive ? "true" : undefined}
                onClick={() => onSelect(section.id)}
                className={`w-full whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
                  isActive
                    ? "bg-white text-slate-900 shadow"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                {section.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
