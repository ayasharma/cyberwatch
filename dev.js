import http from 'node:http';
import {readFile} from 'node:fs/promises';
import news from './api/news.js';
import {extname} from 'node:path';
process.env.CYBERWATCH_LOCAL = 'true';
const config = JSON.parse(await readFile(new URL('./vercel.json',import.meta.url)));
const types = {'.json':'application/json','.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const pages = new Map(config.rewrites.map(rule=>[rule.source,rule.destination]));
const routes = new Map([['/api/news',news]]);
http.createServer(async(req,res)=>{
  for (const {key,value} of config.headers[0].headers) res.setHeader(key,value);
  const path = req.url.split('?')[0];
  if (routes.has(path)) return routes.get(path)(req,res);
  try {
    const file = path==='/' ? '/index.html' : pages.get(path.replace(/\/$/,'')) || path;
    if (!/^\/(?:[\w-]+\.html|assets\/(?:js|css|data)\/[\w.-]+)$/.test(file)) throw Error();
    const body = await readFile(new URL('./public'+file,import.meta.url));
    res.setHeader('Content-Type',types[extname(file)]+'; charset=utf-8'); res.end(body);
  } catch {
    res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'}); res.end(await readFile(new URL('./public/404.html',import.meta.url)));
  }
}).listen(Number(process.env.PORT || 3000),'127.0.0.1',function () {
  console.log('CyberWatch: http://127.0.0.1:'+this.address().port);
});
