import { describe, expect, it, beforeEach } from 'vitest';
import { buildCanonicalUrl, syncCanonicalUrl } from './seo';

const SITE = 'https://restaurant-mvp-tau.vercel.app';

describe('buildCanonicalUrl', () => {
  it("garde l'accueil sur la racine", () => {
    expect(buildCanonicalUrl(SITE, '/')).toBe(`${SITE}/`);
  });

  it("donne à chaque article sa propre URL", () => {
    expect(buildCanonicalUrl(SITE, '/blog/gerer-son-stock')).toBe(`${SITE}/blog/gerer-son-stock`);
  });

  it('retire la barre oblique finale', () => {
    expect(buildCanonicalUrl(`${SITE}/`, '/blog/')).toBe(`${SITE}/blog`);
  });
});

describe('syncCanonicalUrl', () => {
  beforeEach(() => {
    document.head.innerHTML = `
      <link rel="canonical" href="${SITE}/" />
      <meta property="og:url" content="${SITE}/" />`;
  });

  it("remplace l'URL canonique et og:url en gardant le domaine de production", () => {
    syncCanonicalUrl('/success-stories/chez-awa');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href'))
      .toBe(`${SITE}/success-stories/chez-awa`);
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content'))
      .toBe(`${SITE}/success-stories/chez-awa`);
  });

  it("crée la balise si elle manque", () => {
    document.head.innerHTML = '';
    syncCanonicalUrl('/blog');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href'))
      .toBe(`${window.location.origin}/blog`);
  });
});
