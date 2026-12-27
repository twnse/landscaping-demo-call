import type { ReactNode } from "react";

export const metadata = {
  title: "MONTE ALEGRE LANDSCAPING AND HARDSCAPING — Demo Call",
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
          background: "#0d1f14",
          color: "#f2f7f2",
        }}
      >
        {children}
      </body>
    </html>
  );
}
