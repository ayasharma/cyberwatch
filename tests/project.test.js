import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeNews,classify,iso} from '../lib/data.js';
import {parseFeed,news} from '../lib/providers.js';
import {endpoint} from '../lib/endpoint.js';
import {ordered} from '../public/assets/js/common.js';
// Synthetic records are confined to the test suite.
const base={title:'Test story',url:'https://example.org/a?id=3',source:'Test source'};
const xml='<rss version="2.0"><channel><item><title>Test &amp; test</title><link>https://example.org/a</link><pubDate>Fri, 02 Jan 2026 00:00:00 GMT</pubDate></item></channel></rss>';
test('weighted taxonomy and tie order',()=>{
  assert.equal(classify('PHISHING and malware'),'Ransomware and Malware');
  assert.equal(classify('privacy','malware'),'Data Privacy');
  assert.equal(classify('Trackingless malwarebytes',null),'General Cybersecurity');
  assert.equal(classify(null),'General Cybersecurity');
});
test('normalize, deduplicate URLs and preserve meaningful parameters',()=>{
  const rows=normalizeNews([base,{...base,url:base.url+'&utm_medium=email#comment',publishedAt:'2026-01-02'},null,{...base,title:''},...['javascript:alert(1)','file:///tmp/a','data:text/html,foo','broken'].map(url=>({...base,url}))]);
  assert.equal(rows.length,1);assert.equal(rows[0].url,base.url);assert.ok(rows[0].publishedAt);
  assert.equal(rows[0].id,normalizeNews([base])[0].id);
});
test('invalid dates and empty datasets',()=>{
  for(const value of ['2026-02-30','yesterday',null])assert.equal(iso(value),null);
  assert.deepEqual(normalizeNews([]),[]);assert.throws(()=>normalizeNews({}));
});
test('strict RSS structure and safe XML handling',()=>{
  assert.equal(parseFeed(xml,'Test')[0].title,'Test & test');
  for (const bad of ['<html/>','<!DOCTYPE rss><rss/>','<rss><channel></rss>']) assert.throws(()=>parseFeed(bad,'Test'));
});
test('RSS survives partial failure and normalizes repeated URLs',async()=>{
  const result=await news({},async url=>new Response(url.includes('blog')?'unavailable':xml,{status:url.includes('blog')?503:200}));
  assert.equal(result.articleCount,1);assert.equal(result.warnings.length,1);
  assert.equal((await news({},async()=>new Response(xml))).articleCount,1);
});
test('public GNews requires opt-in and failure falls back',async()=>{
  for (const status of [403,429,500]) {
    const result=await news({NEWS_PROVIDER:'gnews',GNEWS_API_KEY:'test-only',VERCEL:'1',GNEWS_PUBLIC_USE_CONFIRMED:'true'},async url=>new Response(String(url).includes('gnews')?'error':xml,{status:String(url).includes('gnews')?status:200}));
    assert.equal(result.provider,'NCSC RSS');assert.ok(result.warnings.length);
  }
  for(const env of [{NEWS_PROVIDER:'gnews'},{NEWS_PROVIDER:'gnews',GNEWS_API_KEY:'test-only',VERCEL:'1'}])
    await news(env,async url=>{assert.ok(String(url).includes('ncsc.gov.uk'));return new Response(xml);});
});
test('local GNews sample uses header auth, limits and delay',async()=>{
  const result=await news({CYBERWATCH_LOCAL:'true',NEWS_PROVIDER:'gnews',GNEWS_API_KEY:'test-only',GNEWS_MAX_ARTICLES:'85'},async(url,opts)=>{
    assert.equal(url.searchParams.get('max'),'10');assert.equal(opts.headers['X-Api-Key'],'test-only');
    return Response.json({articles:[]});
  });assert.equal(result.provider,'GNews');assert.equal(result.dataDelayHours,12);
});
test('all sources unavailable or malformed',async()=>{
  await assert.rejects(news({},async()=>{throw Error('offline');}));
});
test('endpoint handles query, method, cache and sanitized failure',async()=>{
  async function call(method,url,load) {
    const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=JSON.parse(v);}};
    await endpoint(load,1800)({method,url},res);return res;
  }
  assert.equal((await call('POST','/')).statusCode,405);assert.equal((await call('GET','/?a')).statusCode,400);
  const ok=await call('GET','/',()=>({articles:[]}));assert.ok(iso(ok.body.fetchedAt));assert.match(ok.headers['Vercel-CDN-Cache-Control'],/1800/);
  const fail=await call('GET','/',()=>{throw Error('private');});assert.equal(fail.statusCode,503);assert.equal(fail.headers['Cache-Control'],'no-store');assert.ok(!fail.body.error.includes('private'));
});
test('undated records sort last in both directions',()=>{
  const rows=[{d:null},{d:'2026-01-01'},{d:'2026-02-01'}];
  for(const old of [true,false])assert.equal(ordered(rows,'d',old).at(-1).d,null);
});
import {detectCountries} from '../lib/countries.js';
import {matchesCountry,countryCounts} from '../public/assets/js/common.js';
test('country aliases, overlaps, deduplication and capitalization',()=>{
  assert.deepEqual(detectCountries('US, U.S., USA and Republic of Korea','UK and UAE'),['AE','GB','KR','US']);
  assert.deepEqual(detectCountries('Tell us about Georgia, turkey and USUAL'),[]);
  assert.deepEqual(detectCountries('Republic of Georgia and Türkiye'),['GE','TR']);
  assert.deepEqual(detectCountries('Democratic Republic of the Congo'),['CD']);
});
test('RSS matches title and description without inferring publisher location',async()=>{
  const feed=xml.replace('Test &amp; test','France &amp; Japan').replace('</title>','</title><description>Japan and Brazil</description>');
  const data=await news({},async()=>new Response(feed));
  assert.deepEqual(data.articles[0].countries,['BR','FR','JP']);
  assert.equal(data.articles[0].description,null);
  assert.deepEqual(normalizeNews([{...base,source:'Germany News'}])[0].countries,[]);
});
test('country counts, unknown and empty filters',()=>{
  const rows=[{countries:['GB','US']},{countries:['GB']},{countries:[]}];
  assert.deepEqual([...countryCounts(rows)],[['GB',2],['US',1]]);
  assert.equal(rows.filter(a=>matchesCountry(a,'US')).length,1);
  assert.equal(rows.filter(a=>matchesCountry(a,'unknown')).length,1);
  assert.equal(rows.filter(a=>matchesCountry(a,'')).length,3);
  assert.equal(countryCounts([]).size,0);
});
