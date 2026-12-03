export function endpoint(load, ttl) {
  return async (req,res) => {
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    if (req.method !== 'GET') {
      res.setHeader('Allow','GET'); res.statusCode=405;
      return res.end(JSON.stringify({error:'Use GET.'}));
    }
    if (req.url.includes('?')) {
      res.statusCode=400; return res.end(JSON.stringify({error:'This endpoint accepts no parameters.'}));
    }
    try {
      const data = await load();
      res.setHeader('Cache-Control','public, max-age=60');
      res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage='+ttl+', stale-while-revalidate=600');
      res.end(JSON.stringify({...data,fetchedAt:data.fetchedAt || new Date().toISOString()}));
    } catch {
      res.statusCode=503; res.end(JSON.stringify({error:'The external source is temporarily unavailable.'}));
    }
  };
}
