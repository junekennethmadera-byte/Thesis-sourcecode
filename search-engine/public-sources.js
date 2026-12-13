const cache = new Map();
function plain(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;|&gt;/g, ' ')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
async function publicSources({ title = '', keywords = '' } = {}, fetcher = fetch) {
  const query = [String(title).slice(0, 300), String(keywords).slice(0, 200)].filter(Boolean).join(' ').trim();
  if (process.env.PUBLIC_SOURCE_LOOKUP === 'false') return { status: 'disabled', sources: [] };
  if (!query) return { status: 'no_query', sources: [] };
  if (fetcher === fetch && cache.get(query)?.expires > Date.now()) return cache.get(query).result;
  const url = new URL('https://api.crossref.org/works');
  url.searchParams.set('query.bibliographic', query);
  url.searchParams.set('filter', 'has-abstract:true');
  url.searchParams.set('rows', '6');
  url.searchParams.set('select', 'DOI,title,abstract');
  try {
    // Only title/keywords are sent. No manuscript text, PDF, key or paid API header.
    const response = await fetcher(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mabini-EDataBanking/1.0' }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Public lookup unavailable');
    const body = await response.text();
    if (body.length > 2000000) throw new Error('Public response too large');
    const payload = JSON.parse(body);
    const seen = new Set();
    const sources = (payload.message?.items || []).slice(0, 6).flatMap(item => {
      const doi = String(item.DOI || '');
      const text = plain(item.abstract).slice(0, 12000);
      if (!/^10\.\d{4,9}\//.test(doi) || text.split(/\s+/).length < 8 || seen.has(doi)) return [];
      seen.add(doi);
      return [{ id: doi, title: plain(item.title?.[0]).slice(0, 500), text, sourceType: 'external',
        url: `https://doi.org/${encodeURIComponent(doi)}`, category: 'Public scholarly abstract' }];
    });
    const result = { status: sources.length ? 'checked' : 'no_sources', provider: 'Crossref public abstracts', sources };
    if (fetcher === fetch) {
      if (cache.size >= 32) cache.delete(cache.keys().next().value);
      cache.set(query, { expires: Date.now() + 600000, result });
    }
    return result;
  } catch { return { status: 'unavailable', provider: 'Crossref public abstracts', sources: [] }; }
}
module.exports = { publicSources };
