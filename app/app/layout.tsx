import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "HeatShift - heat-safe shift planner",
  description:
    "Turn the hourly forecast into a heat-safe work plan for outdoor crews: WBGT risk per hour, split-shift optimizer, worker alerts in English and Hindi.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased dark`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{var t=new URLSearchParams(location.search).get("theme")||localStorage.getItem("theme")||"dark";document.documentElement.classList.remove("dark","light");document.documentElement.classList.add(t)}catch(e){}` }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
