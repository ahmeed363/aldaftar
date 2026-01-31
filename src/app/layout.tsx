import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "الدفتر | تطبيق الحسابات اليومية",
  description: "تطبيق بسيط لإدارة الدخل والمصروفات اليومية لأصحاب الأعمال الصغيرة",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-512.png"
  },
};

export const viewport = {
  themeColor: "#6366f1",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#6366f1" />
        <link rel="apple-touch-icon" href="/icon-512.png" />
        <script dangerouslySetInnerHTML={{
          __html: `
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                // Force unregister existing workers to clear conflicts
                navigator.serviceWorker.getRegistrations().then(function(registrations) {
                  for(let registration of registrations) {
                    registration.unregister();
                  }
                  // Register the new robust version
                  navigator.serviceWorker.register('/sw.js').then(function(reg) {
                    console.log('SW (v11) registered: ', reg);
                  }).catch(function(err) {
                    console.log('SW registration failed: ', err);
                  });
                });
              });
            }
          `
        }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
