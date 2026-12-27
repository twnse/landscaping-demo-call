import type { ReactNode } from "react";

export const metadata = {
  title: "MONTE ALEGRE CALL",
  description:
    "Live demo: Rosa measures your lawn from satellite view and prices your service on the call.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          background:
            "radial-gradient(1200px 700px at 85% -10%, rgba(245,197,66,0.35) 0%, rgba(255,248,231,0) 60%), radial-gradient(900px 600px at -10% 110%, rgba(201,42,42,0.14) 0%, rgba(255,248,231,0) 55%), radial-gradient(700px 500px at 60% 115%, rgba(43,131,198,0.14) 0%, rgba(255,248,231,0) 55%), linear-gradient(160deg, #fff8e7 0%, #fdeeda 55%, #fbe7d2 100%)",
          backgroundColor: "#fdf3e0",
          backgroundAttachment: "fixed",
          color: "#2e2019",
        }}
      >
        {children}
      </body>
    </html>
  );
}
