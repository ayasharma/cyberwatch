import {$,el,articleRow,countryCounts,matchesCountry,populateCountries,option,ordered,watchForm,loadNews} from './common.js';
loadNews(articles=>{
  let limit=10;
  const initial=new URLSearchParams(location.hash.slice(1)).get('country') || '';
  const codes=new Set(countryCounts(articles).keys());
  if (/^(?:[A-Z]{2}|CYN|SOL)$/.test(initial)) codes.add(initial);
  populateCountries(codes,initial);
  for (const name of [...new Set(articles.map(a=>a.category))].sort()) option('category',name);
  function render() {
    const query=$('q').value.trim().toLowerCase(),category=$('category').value;
    const filtered=articles.filter(a=>matchesCountry(a,$('country').value) && (!category || category===a.category) &&
      [a.title,a.source,a.publisher,a.category].join(' ').toLowerCase().includes(query));
    const rows=ordered(filtered,'publishedAt',$('order').value==='old');
    $('count').textContent=rows.length+' matching '+(rows.length===1?'article':'articles');
    $('headlines').replaceChildren(...rows.slice(0,limit).map(articleRow));
    if (!rows.length) $('headlines').append(el('p',$('country').value?'No matching cybersecurity articles were found for this country in the current dataset.':'No articles match the current filters.','empty'));
    $('more').hidden=rows.length<=limit;
  }
  $('more').onclick=()=>{limit+=10;render();};
  watchForm(()=>{limit=10;render();});
  render();
});
