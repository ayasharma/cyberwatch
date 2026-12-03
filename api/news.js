import {endpoint} from '../lib/endpoint.js';
import {news} from '../lib/providers.js';

// Share a successful sample across local page loads and concurrent requests.
let pending;
let sample;
let expires = 0;
async function currentNews() {
  if (Date.now() < expires) return sample;
  if (!pending) {
    pending = news().then(data => {
      sample = {...data, fetchedAt:new Date().toISOString()};
      expires = Date.now() + (data.warnings.length ? 60_000 : 300_000);
      return sample;
    }).finally(() => { pending = undefined; });
  }
  return pending;
}
export default endpoint(currentNews,1800);
