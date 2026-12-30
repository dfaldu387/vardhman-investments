import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Vardhman Investment",
    template: "%s · Vardhman Investment",
  },
  description:
    "Private wealth management and mutual fund distribution portal for Vardhman Investment clients.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#1a3a5c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={inter.variable} suppressHydrationWarning>
      <body className="antialiased">
        {children}
        <Toaster
          position="bottom-right"
          closeButton
          toastOptions={{
            classNames: {
              toast:
                "!rounded-[var(--radius-card)] !border !border-border !bg-card !text-foreground !shadow-overlay",
              description: "!text-muted-foreground",
            },
          }}
        />
      </body>
    </html>
  );
}
