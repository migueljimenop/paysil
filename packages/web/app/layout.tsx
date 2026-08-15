import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { SessionBar } from "./SessionBar";

export const metadata: Metadata = {
  title: "Portal SFA",
  description: "Iniciación de pagos interbancarios (PSIP, NCG N°514 / Ley Fintec)",
};

const nav = [
  { href: "/", label: "Inicio" },
  { href: "/pagos", label: "Nuevo pago" },
  { href: "/consentimientos", label: "Consentimientos" },
  { href: "/historial", label: "Historial" },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <header className="topbar">
          <Link href="/" className="brand" style={{ color: "#fff", textDecoration: "none" }}>
            Portal SFA
          </Link>
          <nav>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="navlink">
                {n.label}
              </Link>
            ))}
          </nav>
          <SessionBar />
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}

