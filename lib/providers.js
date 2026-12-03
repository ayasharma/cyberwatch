import sax from './vendor/sax/sax.cjs';
import {normalizeNews} from './data.js';

const feeds = [
  ['NCSC News','https://www.ncsc.gov.uk/api/1/services/v1/news-rss-feed.xml'],
  ['NCSC Blog','https://www.ncsc.gov.uk/api/1/services/v1/blog-post-rss-feed.xml']
];
async function read(url, fetcher, limit, headers = {}) {
  const response = await fetcher(url,{headers,signal:AbortSignal.timeout(8000),redirect:'error'});
  if (!response.ok || !response.body) throw Error('Source unavailable');
  const parts = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw Error('Response too large');
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString('utf8');
}
export function parseFeed(xml, source) {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw Error('Unsupported XML');
  const parser = sax.parser(true, {strictEntities:true});
  const path = [], rows = [];
  let row, field, root, channel = false;
  parser.onopentag = ({name}) => {
    path.push(name);
    if (path.length > 48) throw Error('Deep XML');
    root ??= name;
    const key = path.join('/');
    if (key === 'rss/channel') channel = true;
    if (key === 'rss/channel/item') row = {source};
    if (row && path.length === 4 && ['title','link','pubDate','dc:date','description'].includes(name)) {
      field = name; row[field] = '';
    }
  };
  parser.ontext = parser.oncdata = value => { if (row && field) row[field] += value; };
  parser.onclosetag = () => {
    if (path.length === 4) field = null;
    if (row && path.length === 3) {
      rows.push({...row,description:row.description?.replace(/<[^>]*>/g,' '),url:row.link,publishedAt:row.pubDate || row['dc:date']}); row = null;
    }
    path.pop();
  };
  parser.write(xml).close();
  if (root !== 'rss' || !channel) throw Error('Invalid feed');
  return rows;
}
export async function news(env=process.env, fetcher=fetch) {
  const warnings = [];
  const publicMode = !!env.VERCEL || env.NODE_ENV === 'production' || env.CYBERWATCH_LOCAL !== 'true';
  if (env.NEWS_PROVIDER === 'gnews') {
    if (env.GNEWS_API_KEY && (!publicMode || env.GNEWS_PUBLIC_USE_CONFIRMED === 'true')) {
      try {
        const url = new URL('https://gnews.io/api/v4/search');
        const max = Number(env.GNEWS_MAX_ARTICLES || 10);
        const ceiling = env.GNEWS_PUBLIC_USE_CONFIRMED === 'true' ? 100 : 10;
        url.search = new URLSearchParams({lang:'en',q:'cybersecurity OR ransomware OR phishing OR "data breach" OR "software vulnerability"',max:String(Number.isInteger(max)?Math.min(ceiling,Math.max(1,max)):10),sortby:'publishedAt'});
        const data = JSON.parse(await read(url,fetcher,2_000_000,{'X-Api-Key':env.GNEWS_API_KEY}));
        if (!Array.isArray(data.articles)) throw Error('Invalid articles');
        const articles = normalizeNews(data.articles.map(r=>({...r,source:r?.source?.name})));
        const delay = Number(env.GNEWS_DELAY_HOURS || 12);
        return {articles,provider:'GNews',articleCount:articles.length,dataDelayHours:Number.isFinite(delay)&&delay>=0?delay:null,warnings};
      } catch { warnings.push('GNews is unavailable. Showing public feeds.'); }
    } else warnings.push('GNews is not enabled for this environment. Showing public feeds.');
  }
  const results = await Promise.allSettled(feeds.map(async ([source,url])=>parseFeed(await read(url,fetcher,2_000_000),source)));
  const rows = [];
  results.forEach((result,i)=>{
    if (result.status === 'fulfilled') rows.push(...result.value.map(row=>({...row,publisher:'National Cyber Security Centre'})));
    else warnings.push(feeds[i][0]+' could not be retrieved.');
  });
  if (results.every(r=>r.status==='rejected')) throw Error('Feeds unavailable');
  const articles = normalizeNews(rows);
  return {articles,articleCount:articles.length,provider:'NCSC RSS',sources:feeds.filter((_,i)=>results[i].status==='fulfilled').map(f=>f[0]),warnings,dataDelayHours:null};
}
