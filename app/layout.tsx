import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PhantomTrace — AI Honeypot & Attacker Behavior Profiler",
  description:
    "Active cyber-deception platform with real-time attacker fingerprinting, keystroke dynamics, and MITRE ATT&CK behavioral profiling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#030706] text-[#e2f5ec] font-sans">
        {children}
      </body>
    </html>
  );
}
