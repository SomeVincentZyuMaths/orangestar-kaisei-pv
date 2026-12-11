const crypto = require('crypto');
const https = require('https');
const EAPI_KEY = Buffer.from('e82ckenh8dichen8');
const UA = 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/3.1.29.205117';
function eapiEncrypt(p, o) {
  const j = JSON.stringify(o);
  const d = crypto.createHash('md5').update(`nobody${p}use${j}md5forencrypt`).digest('hex');
  const c = crypto.createCipheriv('aes-128-ecb', EAPI_KEY, null);
  return (c.update(`${p}-36cd479b6b5-${j}-36cd479b6b5-${d}`, 'utf8', 'hex') + c.final('hex')).toUpperCase();
}
function dec(b) { try { const d = crypto.createDecipheriv('aes-128-ecb', EAPI_KEY, null); return JSON.parse(Buffer.concat([d.update(b), d.final()]).toString('utf8')); } catch (e) { return JSON.parse(b.toString('utf8')); } }
function req(p, o) {
  return new Promise((res, rej) => {
    o.header = { os: 'pc', appver: '3.1.17.204416', osver: 'Microsoft-Windows-10-Professional-build-19045-64bit', channel: 'netease', requestId: `${Date.now()}_x` };
    const r = https.request(`https://interfacepc.music.163.com/eapi${p.slice(4)}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA, Cookie: 'os=pc; appver=3.1.17.204416; channel=netease;' } }, (rs) => { const c = []; rs.on('data', (x) => c.push(x)); rs.on('end', () => res(dec(Buffer.concat(c)))); });
    r.on('error', rej); r.write(`params=${encodeURIComponent(eapiEncrypt(p, o))}`); r.end();
  });
}
(async () => {
  const r = await req('/api/song/lyric/v1', { id: 502455387, cp: false, tv: -1, lv: -1, rv: -1, kv: -1, yv: -1, ytv: -1, yrv: -1 });
  for (const k of ['lrc', 'klyric', 'yrc', 'ytlrc', 'tlyric', 'romalrc']) {
    const v = r[k] && r[k].lyric;
    console.log(`${k}: ${v ? v.length + ' chars' : 'EMPTY'}`);
  }
  console.log('--- klyric sample ---');
  console.log((r.klyric && r.klyric.lyric || '(none)').split('\n').slice(0, 12).join('\n'));
  console.log('--- yrc sample ---');
  console.log((r.yrc && r.yrc.lyric || '(none)').split('\n').slice(0, 6).join('\n'));
})();
