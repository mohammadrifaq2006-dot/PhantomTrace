import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NexusCorp Internal Infrastructure Portal v4.2",
  description:
    "Authorized NexusCorp SRE & Infrastructure Operations Administrative SSO Portal.",
};

export default function AdminTrapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
