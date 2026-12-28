import "./globals.css";

import { GoogleTagManager } from "@next/third-parties/google";
import type { Metadata } from "next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";

import { EventBanner } from "@/components/EventBanner";
import { AppProviders } from "@/components/layout/AppProviders";
import MetaPixel from "@/components/MetaPixel";
import { SentryErrorBoundary } from "@/components/SentryErrorBoundary";
import { ThemeProvider } from "@/components/ThemeProvider";
import { APP_NAME, APP_TAGLINE } from "@/constants/brand";


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_TAGLINE,
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode
}) {
  const gtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim();
  const metaPixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  const reoClientId = process.env.NEXT_PUBLIC_REO_CLIENT_ID?.trim();
  // Dograh Cloud only. Self-hosted/OSS installs leave this blank and never
  // render the event bar — same gating shape as the Meta Pixel above.
  const showEventBanner = process.env.NEXT_PUBLIC_EVENT_BANNER?.trim() === "1";

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* Inline script to prevent flash of light theme - runs before React hydrates.
            Dark is the locked default: only an explicit stored 'light' opts out. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme');
                  if (theme === 'light') {
                    document.documentElement.classList.remove('dark');
                  } else {
                    document.documentElement.classList.add('dark');
                  }
                } catch (e) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} antialiased`}>
        {gtmId ? <GoogleTagManager gtmId={gtmId} /> : null}
        {metaPixelId ? <MetaPixel pixelId={metaPixelId} /> : null}
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <SentryErrorBoundary>
            {/* Above the app chrome on every route (auth pages included). It
                is sticky at top-0 and publishes --event-banner-h, which the
                header/sidebar offsets in AppLayout + globals.css consume. */}
            {showEventBanner ? <EventBanner /> : null}
            <AppProviders reoClientId={reoClientId}>{children}</AppProviders>
          </SentryErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  );
}
