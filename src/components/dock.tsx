import type { ReactNode } from "react";

type DockItem = {
  label: string;
  icon: ReactNode;
};

/* Simple line icons, 24x24, drawn with the current text colour. */
const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className: "h-5 w-5 sm:h-6 sm:w-6",
  "aria-hidden": true,
};

const items: DockItem[] = [
  {
    label: "Products",
    icon: (
      <svg {...iconProps}>
        <path d="M3 7l9-4 9 4-9 4-9-4z" />
        <path d="M3 7v10l9 4 9-4V7" />
        <path d="M12 11v10" />
      </svg>
    ),
  },
  {
    label: "Sales",
    icon: (
      <svg {...iconProps}>
        <circle cx="9" cy="20" r="1.5" />
        <circle cx="18" cy="20" r="1.5" />
        <path d="M3 4h2l2.4 11h10.2l2-8H7" />
      </svg>
    ),
  },
  {
    label: "Invoices",
    icon: (
      <svg {...iconProps}>
        <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
        <path d="M9 8h6M9 12h6" />
      </svg>
    ),
  },
  {
    label: "Reports",
    icon: (
      <svg {...iconProps}>
        <path d="M4 20h16" />
        <rect x="5" y="11" width="3" height="7" />
        <rect x="10.5" y="7" width="3" height="11" />
        <rect x="16" y="13" width="3" height="5" />
      </svg>
    ),
  },
  {
    label: "Team",
    icon: (
      <svg {...iconProps}>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5" />
        <path d="M16 4.6a3.5 3.5 0 010 6.8" />
        <path d="M18.5 14.8c1.9.8 3 2.7 3.2 5.2" />
      </svg>
    ),
  },
  {
    label: "Alerts",
    icon: (
      <svg {...iconProps}>
        <path d="M6 16V11a6 6 0 1112 0v5l2 2H4z" />
        <path d="M10 21h4" />
      </svg>
    ),
  },
];

/**
 * Bottom dock. Decorative only: the tiles show the main areas of the app
 * and do not navigate anywhere yet.
 */
export default function Dock() {
  return (
    <div className="mx-auto mb-3 flex shrink-0 items-end gap-2 rounded-2xl border border-white/20 bg-white/10 px-3 py-2 shadow-2xl backdrop-blur-xl sm:gap-3 sm:px-4">
      {items.map((item) => (
        <span
          key={item.label}
          role="img"
          aria-label={item.label}
          title={item.label}
          className="grid h-10 w-10 place-items-center rounded-xl border border-white/25 bg-linear-to-b from-white/35 to-white/10 text-white shadow-lg transition-transform duration-200 motion-safe:hover:-translate-y-1 sm:h-12 sm:w-12"
        >
          {item.icon}
        </span>
      ))}
    </div>
  );
}
