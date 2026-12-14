import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NexusCorp Node-04 Maintenance TTY",
  description: "NexusCorp Internal Gateway Diagnostics Terminal.",
};

export default function ConsoleTrapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
