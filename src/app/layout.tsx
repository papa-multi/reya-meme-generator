import type { Metadata } from "next";
import { Baloo_2, Sora } from "next/font/google";
import { MetaMaskErrorGuard } from "@/components/meta-mask-error-guard";
import "./globals.css";

const bodyFont = Sora({
  variable: "--font-body",
  subsets: ["latin"],
});

const displayFont = Baloo_2({
  variable: "--font-display",
  weight: ["700", "800"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Reya Studio",
  description: "Bold meme creation studio with playful visuals, fast canvas controls, and remix flow.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:9010"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning className={`${bodyFont.variable} ${displayFont.variable} antialiased`}>
        <MetaMaskErrorGuard />
        {children}
      </body>
    </html>
  );
}
