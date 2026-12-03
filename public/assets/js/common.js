export const $ = id=>document.getElementById(id);
export function el(tag,text,cls) {
  const node=document.createElement(tag);
  if (text != null) node.textContent=text;
  if (cls) node.className=cls;
  return node;
}
export function link(label,href) {
  const a=el('a',label);
  try { const u=new URL(href); if (['http:','https:'].includes(u.protocol)) a.href=u.href; } catch {}
  return a;
}
export function button(label,action) {
  const b=el('button',label); b.type='button'; b.onclick=action; return b;
}
export function fmt(value, time=false) {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-US',{dateStyle:'medium',...(time?{timeStyle:'short'}:{timeZone:'UTC'})}).format(new Date(value));
}
export function option(id,value,label=value) { $(id).add(new Option(label,value)); }
export function watchForm(render) {
  const form=$('filters');
  form.oninput=render; form.onsubmit=e=>{e.preventDefault();render();};
  form.onreset=()=>queueMicrotask(render);
}
export function ordered(rows,key,old) {
  return [...rows].sort((a,b)=>!a[key]?Number(!!b[key]):!b[key]?-1:(old?1:-1)*a[key].localeCompare(b[key]));
}
const names=new Intl.DisplayNames('en',{type:'region'});
export const countryName=code=>code.length===2 ? names.of(code) : ({CYN:'Northern Cyprus',SOL:'Somaliland'}[code] || code);
export function matchesCountry(article,code) {
  if (!code) return true;
  if (code==='unknown') return !article.countries.length;
  return article.countries.includes(code);
}
export function countryCounts(articles) {
  const counts=new Map();
  for (const article of articles) for (const code of new Set(article.countries))
    counts.set(code,(counts.get(code) || 0)+1);
  return counts;
}
export function populateCountries(codes,selected) {
  const select=$('country');
  select.replaceChildren(new Option('All countries',''));
  for (const code of [...codes].sort((a,b)=>countryName(a).localeCompare(countryName(b))))
    select.add(new Option(countryName(code),code));
  select.add(new Option('Country not identified','unknown'));
  select.value=selected;
  if (select.selectedIndex<0) select.value='';
}
export function articleRow(article) {
  const row=el('article'), heading=el('h3');
  heading.append(link(article.title,article.url));
  const places=article.countries.map(countryName).join(', ') || 'Country not identified';
  row.append(heading,el('p',[article.publisher || article.source,fmt(article.publishedAt),places,article.category].join(' · '),'meta'));
  return row;
}
export async function loadNews(render) {
  const status=$('status');
  status.textContent='Retrieving news…';
  try {
    const response=await fetch('/api/news');
    if (!response.ok) throw Error();
    const data=await response.json();
    if (!Array.isArray(data.articles) || !Number.isFinite(Date.parse(data.fetchedAt))) throw Error();
    status.textContent=[data.sources?.join(' + ') || data.provider,'Retrieved '+fmt(data.fetchedAt,true),
      data.dataDelayHours!=null ? 'Configured delay: '+data.dataDelayHours+' hours' : '',...data.warnings || []].filter(Boolean).join(' · ');
    render(data.articles);
  } catch {
    status.replaceChildren('News is currently unavailable.',button('Retry',()=>loadNews(render)));
  }
}
