// URL canonique par page.
// index.html déclare une URL canonique pointant vers l'accueil : sans mise à jour,
// chaque page de la SPA (articles du blog compris) se déclarerait doublon de l'accueil
// et Google ne l'indexerait pas. Le domaine reste défini une seule fois, dans index.html.

export function buildCanonicalUrl(siteOrigin: string, pathname: string): string {
  // Sans query ni hash ; « /blog/ » et « /blog » donnent la même URL.
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
  return `${siteOrigin.replace(/\/+$/, '')}${path || '/'}`;
}

export function syncCanonicalUrl(pathname: string, doc: Document = document): void {
  let link = doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  let origin = doc.location?.origin ?? '';
  if (link?.href) {
    try { origin = new URL(link.href).origin; } catch { /* garde l'origine courante */ }
  }
  if (!link) {
    link = doc.createElement('link');
    link.rel = 'canonical';
    doc.head.appendChild(link);
  }
  const url = buildCanonicalUrl(origin, pathname);
  link.href = url;
  doc.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
}
