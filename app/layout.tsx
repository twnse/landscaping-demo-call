import type { ReactNode } from "react";
import { Manrope, Playfair_Display } from "next/font/google";

/* Brand type, pulled from her logo: an elegant roman serif for the
   wordmark/headlines (Playfair Display) and a warm geometric sans
   (Manrope) for everything else. Self-hosted by Next at build time. */
const sans = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const display = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata = {
  title: "MONTE ALEGRE CALL",
  description:
    "Live demo: Rosa measures your lawn from satellite view and prices your service on the call.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${sans.variable} ${display.variable}`}
        style={{
          margin: 0,
          fontFamily:
            "var(--font-sans), system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          background:
            "radial-gradient(1200px 700px at 85% -10%, #1e4229 0%, rgba(10,31,18,0) 60%), radial-gradient(900px 600px at -10% 110%, #14351f 0%, rgba(10,31,18,0) 55%), linear-gradient(160deg, #0c2415 0%, #07130b 55%, #050d07 100%)",
          backgroundColor: "#07130b",
          backgroundAttachment: "fixed",
          color: "#f2f7f2",
        }}
      >
        {children}
      </body>
    </html>
  );
}
