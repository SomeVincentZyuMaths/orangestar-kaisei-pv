/**
 * 网易云音乐单曲下载器（参考 lazer-plugin-netease 的 weapi / eapi 协议实现）
 *
 * 用法:
 *   node download_ncm.js                 # 下载默认歌曲
 *   node download_ncm.js <id|url>        # 下载指定歌曲
 *
 * 输出（相对本脚本所在目录的上一级）:
 *   ../music/<标题> - <歌手>.<ext>
 *   ../lyric/<标题> - <歌手>.lrc            日文/原文
 *   ../lyric/<标题> - <歌手>.zh.lrc         中文翻译
 *   ../lyric/<标题> - <歌手>.romaji.lrc     罗马音
 *   ../lyric/<标题> - <歌手>.trilingual.lrc 原文 + 罗马音 + 中文（同一时间戳叠行）
 */
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');

// ---- 协议常量（与 ncm/config.lua 一致）----
const API = 'https://music.163.com';
const EAPI_HOST = 'https://interfacepc.music.163.com';
const WEAPI_KEY = Buffer.from('0CoJUm6Qyw8W8jud');
const EAPI_KEY = Buffer.from('e82ckenh8dichen8');
const IV = Buffer.from('0102030405060708');
const RSA_MODULUS =
  'e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b72515' +
  '2b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ec' +
  'bda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d8' +
  '13cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
  'Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/3.1.29.205117';
const QUALITY_LADDER = [999000, 320000, 192000, 128000];

const DEFAULT_SONG = '502455387';
const ROOT = path.resolve(__dirname, '..');
const MUSIC_DIR = path.join(ROOT, 'music');
const LYRIC_DIR = path.join(ROOT, 'lyric');

// ---- 加密 ----
function aesCbcBase64(text, key) {
  const c = crypto.createCipheriv('aes-128-cbc', key, IV);
  return Buffer.concat([c.update(text, 'utf8'), c.final()]).toString('base64');
}

function modPow(base, exp, mod) {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

function weapiEncrypt(payload) {
  const first = aesCbcBase64(JSON.stringify(payload), WEAPI_KEY);
  const secret = crypto.randomBytes(8).toString('hex');
  const params = aesCbcBase64(first, Buffer.from(secret, 'utf8'));
  const modulus = BigInt('0x' + RSA_MODULUS);
  const reversed = Buffer.from(secret.split('').reverse().join(''), 'utf8');
  const encSecKey = modPow(BigInt('0x' + reversed.toString('hex')), 65537n, modulus)
    .toString(16)
    .padStart(256, '0')
    .toUpperCase();
  return { params, encSecKey };
}

function eapiEncrypt(path, payload) {
  const json = JSON.stringify(payload);
  const digest = crypto.createHash('md5').update(`nobody${path}use${json}md5forencrypt`).digest('hex');
  const plain = `${path}-36cd479b6b5-${json}-36cd479b6b5-${digest}`;
  const c = crypto.createCipheriv('aes-128-ecb', EAPI_KEY, null);
  return (c.update(plain, 'utf8', 'hex') + c.final('hex')).toUpperCase();
}

function eapiDecrypt(buffer) {
  try {
    const d = crypto.createDecipheriv('aes-128-ecb', EAPI_KEY, null);
    return JSON.parse(Buffer.concat([d.update(buffer), d.final()]).toString('utf8'));
  } catch (e) {
    return JSON.parse(buffer.toString('utf8'));
  }
}

// ---- HTTP ----
function formBody(values) {
  return Object.entries(values)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

function post(url, body, extraHeaders) {
  return new Promise((resolve, reject) => {
    const data = formBody(body);
    const target = new URL(url);
    const req = https.request(
      {
        method: 'POST',
        hostname: target.hostname,
        path: target.pathname + target.search,
        headers: Object.assign(
          {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(data),
            'User-Agent': UA,
            Referer: `${API}/`,
          },
          extraHeaders || {}
        ),
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }));
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function weapi(path, payload) {
  const res = await post(`${API}/weapi${path.slice(4)}`, weapiEncrypt(payload));
  const json = JSON.parse(res.body.toString('utf8'));
  if (json.code !== undefined && json.code !== 200) throw new Error(`${path} -> code ${json.code}`);
  return json;
}

async function eapi(path, payload) {
  payload.header = {
    os: 'pc',
    appver: '3.1.17.204416',
    osver: 'Microsoft-Windows-10-Professional-build-19045-64bit',
    channel: 'netease',
    requestId: `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
  };
  const res = await post(
    `${EAPI_HOST}/eapi${path.slice(4)}`,
    { params: eapiEncrypt(path, payload) },
    { Cookie: 'os=pc; appver=3.1.17.204416; channel=netease;' }
  );
  const json = eapiDecrypt(res.body);
  if (json.code !== undefined && json.code !== 200) throw new Error(`${path} -> code ${json.code}`);
  return json;
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const get = (current, hops) => {
      if (hops > 5) return reject(new Error('too many redirects'));
      const client = current.startsWith('https:') ? https : http;
      const req = client.get(
        current,
        { headers: { 'User-Agent': UA, Referer: `${API}/` } },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            return get(new URL(res.headers.location, current).toString(), hops + 1);
          }
          if (res.statusCode !== 200) {
            res.resume();
            return reject(new Error(`HTTP ${res.statusCode} for ${current}`));
          }
          const file = fs.createWriteStream(dest);
          res.pipe(file);
          file.on('finish', () => file.close(() => resolve(res.headers['content-length'])));
          file.on('error', reject);
        }
      );
      req.on('error', reject);
    };
    get(url, 0);
  });
}

// ---- 业务 ----
function safeName(value) {
  return String(value).replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim();
}

function parseLrc(text) {
  const rows = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('{')) continue; // 跳过 JSON 形式的制作信息行
    const m = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    if (!m) continue;
    rows.push({ time: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() });
  }
  return rows;
}

function stamp(time) {
  const min = Math.floor(time / 60);
  const sec = time - min * 60;
  return `[${String(min).padStart(2, '0')}:${sec.toFixed(2).padStart(5, '0')}]`;
}

function buildTrilingual(original, romaji, chinese) {
  const key = (r) => r.time.toFixed(2);
  const romajiByTime = new Map(romaji.map((r) => [key(r), r.text]));
  const chineseByTime = new Map(chinese.map((r) => [key(r), r.text]));
  const times = [...new Set([...original.map(key), ...romaji.map(key), ...chinese.map(key)])].sort(
    (a, b) => Number(a) - Number(b)
  );
  const out = [];
  for (const t of times) {
    const originalText = (original.find((r) => key(r) === t) || {}).text;
    const romajiText = romajiByTime.get(t);
    const chineseText = chineseByTime.get(t);
    const label = stamp(Number(t));
    if (originalText) out.push(`${label}${originalText}`);
    if (romajiText) out.push(`${label}${romajiText}`);
    if (chineseText) out.push(`${label}${chineseText}`);
  }
  return out.join('\n') + '\n';
}

async function fetchSong(id) {
  const detail = await weapi('/api/v3/song/detail', { c: JSON.stringify([{ id }]) });
  const song = (detail.songs || [])[0];
  if (!song) throw new Error(`song ${id} not found`);
  return song;
}

async function fetchStream(id) {
  for (const br of QUALITY_LADDER) {
    const body = await weapi('/api/song/enhance/player/url', { ids: JSON.stringify([id]), br });
    const row = (body.data || [])[0];
    if (!row || !row.url) continue;
    if (row.freeTrialInfo) throw new Error(`song ${id} is locked (trial only)`);
    return { url: row.url, type: row.type || 'mp3', br: row.br, size: row.size };
  }
  throw new Error(`no playable stream for song ${id}`);
}

async function fetchLyrics(id) {
  const body = await eapi('/api/song/lyric/v1', {
    id,
    cp: false,
    tv: -1,
    lv: -1,
    rv: -1,
    kv: -1,
    yv: -1,
    ytv: -1,
    yrv: -1,
  });
  const pick = (field) => (body[field] && body[field].lyric) || '';
  return { original: pick('lrc'), translation: pick('tlyric'), romaji: pick('romalrc') };
}

async function main() {
  const arg = process.argv[2] || DEFAULT_SONG;
  const id = Number(String(arg).match(/id=(\d+)/)?.[1] ?? arg);
  if (!Number.isInteger(id) || id <= 0) throw new Error(`invalid song id: ${arg}`);

  fs.mkdirSync(MUSIC_DIR, { recursive: true });
  fs.mkdirSync(LYRIC_DIR, { recursive: true });

  const song = await fetchSong(id);
  const title = song.name;
  const artists = (song.ar || []).map((a) => a.name).join(',');
  const base = safeName(`${title} - ${artists}`);
  console.log(`曲目: ${title} / ${artists} / 专辑 ${song.al && song.al.name} (id ${id})`);

  const stream = await fetchStream(id);
  const audioPath = path.join(MUSIC_DIR, `${base}.${stream.type}`);
  console.log(`音频: ${stream.br}bps ${stream.type} ${(stream.size / 1048576).toFixed(2)}MB -> ${audioPath}`);
  await downloadFile(stream.url.replace(/^http:/, 'https:'), audioPath);

  const lyrics = await fetchLyrics(id);
  const write = (suffix, content) => {
    if (!content.trim()) {
      console.log(`歌词: ${suffix || '原文'} 缺失，跳过`);
      return;
    }
    const file = path.join(LYRIC_DIR, `${base}${suffix}.lrc`);
    fs.writeFileSync(file, content.endsWith('\n') ? content : content + '\n', 'utf8');
    console.log(`歌词: ${file}`);
  };
  write('', lyrics.original);
  write('.zh', lyrics.translation);
  write('.romaji', lyrics.romaji);

  const trilingual = buildTrilingual(
    parseLrc(lyrics.original),
    parseLrc(lyrics.romaji),
    parseLrc(lyrics.translation)
  );
  const triPath = path.join(LYRIC_DIR, `${base}.trilingual.lrc`);
  fs.writeFileSync(triPath, trilingual, 'utf8');
  console.log(`歌词: ${triPath}`);
  console.log('完成');
}

main().catch((err) => {
  console.error('失败:', err.message);
  process.exit(1);
});
