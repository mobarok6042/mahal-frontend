import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mahal | Business management",
  description:
    "Manage products, inventory, sales, purchases, expenses and staff in one app.",
};

export const viewport: Viewport = {
  themeColor: "#0b3b43",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="h-dvh overflow-hidden antialiased">{children}</body>
    </html>
  );
}
