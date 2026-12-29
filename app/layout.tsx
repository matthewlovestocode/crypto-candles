import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mr. Anderson",
  description: "A trading simulation game with fictional money and live crypto prices.",
};

export const viewport: Viewport = { colorScheme: "dark", themeColor: "#070b09" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
