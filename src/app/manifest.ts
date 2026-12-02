import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

// Served at /manifest.webmanifest. Next.js adds <link rel="manifest"> to every page for us.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'IPSA ORBIT',
    short_name: 'IPSA ORBIT',
    description: 'Timetable, notes, assignments and notices for B.Tech Data Science, IPS Academy Indore.',
    lang: 'en-IN',
    categories: ['education'],
    start_url: '/',
    scope: '/',
    display: 'standalone',
    // Same as the dark theme's page colour (--page in globals.css).
    background_color: '#0B0908',
    theme_color: '#0B0908',
    prefer_related_applications: false,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
