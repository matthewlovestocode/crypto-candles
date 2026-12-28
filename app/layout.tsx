import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crypto Candles",
  description: "Live candlestick charts for hundreds of cryptocurrencies.",
};

export const viewport: Viewport = { colorScheme: "dark", themeColor: "#10141b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
