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
