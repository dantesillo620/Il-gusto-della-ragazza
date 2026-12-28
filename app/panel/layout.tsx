import type { Metadata, Viewport } from "next";
import "./panel.css";

export const metadata: Metadata = {
  title: "Pedidos",
  description: "Panel de pedidos de Il gusto della ragazza.",
  robots: { index: false, follow: false },
  manifest: "/panel.webmanifest",
  appleWebApp: { capable: true, title: "Pedidos", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0d1228", viewportFit: "cover" };

export default function Layout({ children }: LayoutProps<"/panel">) {
  return children;
}
