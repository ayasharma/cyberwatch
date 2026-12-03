import {detectCountries} from './countries.js';
import { createHash } from 'node:crypto';

export const clean = value => typeof value === 'string' ? value.trim() : '';
const rules = [
  ['Data Breaches', /\b(data breach(es)?|data leaks?|exposed records|compromised database|stolen customer data)\b/gi],
  ['Ransomware and Malware', /\b(ransomware|malware|trojans?|botnets?|spyware|malicious software)\b/gi],
  ['Phishing and Fraud', /\b(phishing|smishing|vishing|credential theft|impersonation scams?|social engineering|fraud)\b/gi],
  ['Software Vulnerabilities', /\b(vulnerabilit(y|ies)|zero[- ]day|CVE|security flaws?|software patches|security updates?)\b/gi],
  ['Data Privacy', /\b(privacy|surveillance|tracking|personal data|data collection|data protection)\b/gi],
  ['Cybersecurity Policy', /\b(cybersecurity regulations?|cyber legislation|security standards|government cybersecurity policy|regulatory compliance)\b/gi]
];
export function classify(title, description) {
  let best = 0, category = 'General Cybersecurity';
  for (const [name, pattern] of rules) {
    const score = (clean(title).match(pattern)?.length || 0) * 2 + (clean(description).match(pattern)?.length || 0);
    if (score > best) { best = score; category = name; }
  }
  return category;
}
export function iso(value) {
  const s = clean(value);
  if (!s || !/\b\d{4}\b|^\d{4}-/.test(s)) return null;
  const day = s.match(/^(\d{4}-\d{2}-\d{2})(?:$|T)/)?.[1];
  const time = Date.parse(s);
  if (!Number.isFinite(time)) return null;
  if (day && new Date(day+'T00:00:00Z').toJSON()?.slice(0,10) !== day) return null;
  return new Date(time).toISOString();
}
export function normalizeNews(rows) {
  if (!Array.isArray(rows)) throw Error('Invalid articles');
  const unique = new Map();
  for (const r of rows) {
    if (!clean(r?.title) || !clean(r.source)) continue;
    let url;
    try { url = new URL(r.url); } catch { continue; }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) continue;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    const link = url.href, publishedAt = iso(r.publishedAt);
    if (unique.has(link) && (unique.get(link).publishedAt || '') >= (publishedAt || '')) continue;
    unique.set(link, {id:createHash('sha256').update(link).digest('hex'), title:clean(r.title), description:null,
      countries:detectCountries(r.title,r.description), publisher:clean(r.publisher) || clean(r.source), source:clean(r.source), url:link, publishedAt, category:classify(r.title,r.description)});
  }
  return [...unique.values()].sort((a,b)=>(b.publishedAt || '').localeCompare(a.publishedAt || ''));
}
