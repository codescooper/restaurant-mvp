import { basePrisma } from '../config/prisma';
import { env } from '../config/env';

// Sitemap du site public, généré à chaque demande : un article publié depuis la console
// super-admin y apparaît sans redéploiement. Servi sur le domaine du site via une
// réécriture Vercel (/sitemap.xml → /api/public/sitemap.xml).

type SitemapEntry = { path: string; lastmod?: Date; changefreq: string; priority: string };

const STATIC_PAGES: SitemapEntry[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/blog', changefreq: 'weekly', priority: '0.8' },
  { path: '/success-stories', changefreq: 'monthly', priority: '0.7' },
  { path: '/signup', changefreq: 'monthly', priority: '0.8' },
];

// Mêmes routes que le frontend (App.tsx).
const ARTICLE_BASE_PATH: Record<string, string> = {
  blog: '/blog',
  success_story: '/success-stories',
};

// Limite du protocole sitemap : 50 000 URL par fichier.
const MAX_ARTICLES = 45_000;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function buildSitemapXml(siteUrl: string = env.appBaseUrl): Promise<string> {
  const origin = siteUrl.replace(/\/+$/, '');
  const articles = await basePrisma.article.findMany({
    where: { status: 'published' },
    orderBy: { publishedAt: 'desc' },
    select: { type: true, slug: true, updatedAt: true },
    take: MAX_ARTICLES,
  });

  const entries: SitemapEntry[] = [
    ...STATIC_PAGES,
    ...articles
      .filter((a) => ARTICLE_BASE_PATH[a.type])
      .map((a) => ({
        path: `${ARTICLE_BASE_PATH[a.type]}/${encodeURIComponent(a.slug)}`,
        lastmod: a.updatedAt,
        changefreq: 'monthly',
        priority: a.type === 'blog' ? '0.6' : '0.5',
      })),
  ];

  const urls = entries.map((e) => [
    '  <url>',
    `    <loc>${escapeXml(origin + e.path)}</loc>`,
    ...(e.lastmod ? [`    <lastmod>${e.lastmod.toISOString().slice(0, 10)}</lastmod>`] : []),
    `    <changefreq>${e.changefreq}</changefreq>`,
    `    <priority>${e.priority}</priority>`,
    '  </url>',
  ].join('\n'));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
