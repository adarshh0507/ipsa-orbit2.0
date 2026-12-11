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
    background_color: '#0B0908',
    theme_color: '#0B0908',
    prefer_related_applications: false,
    icons: [
      // The manifest type allows only one purpose per entry, so the same icon is listed twice.
      { src: '/icons/ipsa-orbit-app.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icons/ipsa-orbit-app.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  };
}
