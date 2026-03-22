import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SIGOCC Camacon',
  description: 'Sistema de gestión de obra para constructora, optimizado para campo y PWA.',
  themeColor: '#1F2937',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/icon-192x192.svg', sizes: '192x192', type: 'image/svg+xml' },
      { url: '/icons/icon-512x512.svg', sizes: '512x512', type: 'image/svg+xml' },
    ],
    apple: { url: '/icons/icon-192x192.svg' },
  },
  viewport: {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="app-html">
      <body className="app-body">
        {children}
      </body>
    </html>
  );
}
