import {$,el,button,articleRow,countryCounts,countryName,matchesCountry,populateCountries,loadNews} from './common.js';
const svgNS='http://www.w3.org/2000/svg';
let articles=null, counts=new Map(), selected='';
const shapes=new Map();
function description(code) {
  const n=counts.get(code) || 0;
  return countryName(code)+' · '+(articles===null?'Count unavailable':n+' '+(n===1?'article':'articles'));
}
function choose(code) {
  selected=code;
  $('country').value=code;
  render();
}
function render() {
  const codes=new Set([...shapes.keys(),...counts.keys()]);
  populateCountries(codes,selected);
  $('reset').disabled=!selected;
  $('hover').textContent=selected && selected!=='unknown' ? description(selected) : 'Select a country to filter headlines.';
  for (const [code,path] of shapes) {
    const n=counts.get(code) || 0;
    const level=n>=10?4:n>=5?3:n>=2?2:n?1:0;
    path.setAttribute('class','land b'+level+(code===selected?' selected':''));
    path.firstChild.textContent=description(code);
  }
  const label=selected==='unknown'?'Country not identified':selected && countryName(selected);
  $('list-title').textContent=label?'Latest headlines · '+label:'Latest headlines';
  $('all-news').href='/news.html'+(selected?'#country='+encodeURIComponent(selected):'');
  if (articles===null) return;
  $('total').textContent=articles.length;
  $('places').textContent=counts.size;
  $('publishers').textContent=new Set(articles.map(a=>a.publisher || a.source)).size;
  $('unknown').textContent=articles.filter(a=>matchesCountry(a,'unknown')).length;
  const ranked=[...counts].sort((a,b)=>b[1]-a[1] || countryName(a[0]).localeCompare(countryName(b[0]))).slice(0,8);
  $('ranking').replaceChildren();
  for (const [code,n] of ranked) {
    const row=button(countryName(code),()=>choose(code)),meter=el('meter');
    row.className='rank'; row.setAttribute('aria-pressed',String(selected===code));
    meter.max=ranked[0][1];meter.value=n;meter.setAttribute('aria-hidden','true');
    row.append(el('strong',n),meter);$('ranking').append(row);
  }
  if (!ranked.length) $('ranking').append(el('p','No country references were identified in this sample.','empty'));
  const rows=articles.filter(a=>matchesCountry(a,selected)).slice(0,6);
  $('headlines').replaceChildren(...rows.map(articleRow));
  if (!rows.length) $('headlines').append(el('p',selected?'No matching cybersecurity articles were found for this country in the current dataset.':'The provider returned no articles.','empty'));
}
async function drawMap() {
  try {
    const response=await fetch('/assets/data/world.json');
    if (!response.ok) throw Error();
    const boundaries=await response.json();
    const svg=document.createElementNS(svgNS,'svg');
    svg.setAttribute('viewBox','0 0 720 350');svg.setAttribute('aria-label','World map. Use the country menu to select by keyboard.');
    for (const {code,path:d} of boundaries) {
      const path=document.createElementNS(svgNS,'path');
      path.setAttribute('d',d);path.append(document.createElementNS(svgNS,'title'));
      path.onclick=()=>choose(code);
      path.onpointerenter=()=>$('hover').textContent=description(code);
      path.onpointerleave=()=>$('hover').textContent=selected && selected!=='unknown'?description(selected):'Select a country to filter headlines.';
      shapes.set(code,path);svg.append(path);
    }
    $('map').replaceChildren(svg);render();
  } catch { $('map').textContent='Map boundaries are unavailable. Use the country menu or ranked list to explore headlines.'; }
}
$('country').onchange=e=>choose(e.target.value);
$('reset').onclick=()=>choose('');
drawMap();
loadNews(rows=>{articles=rows;counts=countryCounts(rows);render();});
