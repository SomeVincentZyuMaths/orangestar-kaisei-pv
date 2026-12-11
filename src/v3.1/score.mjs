// Groups follow the sung Japanese. Chinese fragments stay in Chinese reading order.
// An index (or range of indices) assigns each translated fragment to its vocal cue.
const verses = [
  [56.15, '梅雨が|明けるまで|あと|どれくらい？', 'tsuyu ga|akeru made|ato|dore kurai?', '距离|梅雨|停歇|还有|多久呢？', [1, 0, 1, 2, 3]],
  [58.79, 'まだ|紫陽花の|光る朝 |君の|愚痴', 'mada|ajisai no|hikaru asa|kimi no|guchi', '绣球花的|光亮早晨|你|仍|发着牢骚', [1, 2, 3, 0, 4]],
  [61.71, '夏の|足音は|すぐ|そこまで', 'natsu no|ashioto wa|sugu|soko made', '夏天的|脚步声|马上|就要到这里了'],
  [64.29, 'ねぇ|迎えに行こって|僕を|急かす', 'nee|mukae ni iko tte|boku o|sekasu', '呐 |我们去迎接他吧 |你催促着|我', [0, 1, 3, 2]],
  [67.28, '君に|言われるがまま|路地を|抜け', 'kimi ni|iwareru ga mama|roji o|nuke', '穿过|你|所说的|小巷', [3, 0, 1, 2]],
  [69.97, 'あの時の|坂を|越え |虹を|越え', 'ano toki no|saka o|koe|niji o|koe', '越过|那时的|坡道 |越过|彩虹', [2, 0, 1, 4, 3]],
  [72.79, 'まだ|誰もいない|夏の|空を', 'mada|dare mo inai|natsu no|sora o', '将|仍|没有任何人的|夏日|天空', [3, 0, 1, 2, 3]],
  [75.50, '全部|全部|二人占めに|するんだ', 'zenbu|zenbu|futarijime ni|suru nda', '全部|全部|由两人|占有'],
  [80.55, 'なんて|君は|笑ってたよな', 'nante|kimi wa|waratteta yo na', '这么说着的|你，|那时笑了吧'],
  [84.61, '遠い|夏の|記憶', 'tooi|natsu no|kioku', '遥远的|夏日|记忆'],
  [88.27, 'もう|逢えなくても', 'mou|aenakute mo', '即便|已经|不能再相见', [1, 0, 1]],
  [90.32, '二度と|帰れなくても', 'nido to|kaerenakute mo', '即便|再也|不能回去', [1, 0, 1]],
  [93.26, 'それは|美しい', 'sore wa|utsukushii', '那仍然是|美丽动人的'],
  [95.99, '僕ら|だけの|夏|だったろう', 'bokura|dake no|natsu|dattarou', '只属于|我们|的|夏天|吧', [1, 0, 1, 2, 3]],
  [100.19, 'さ|よ|な|ら| I| love| you', 'sa|yo|na|ra|I|love|you', '再见了，|我|爱|你', [[0, 1, 2, 3], 4, 5, 6]],
  [103.41, 'それで|全て', 'sore de|subete', '若是让|一切都'],
  [105.73, '終わって|しまう|ような', 'owatte|shimau|you na', '如此|结束', [2, [0, 1]]],
  [108.88, '僕ら|じゃない|だろう', 'bokura|ja nai|darou', '那就不像是|我们|了吧', [1, 0, 2]],
  [111.55, '変わらない|な', 'kawaranai|na', '没有改变|呢'],
  [114.86, '空も|星も |その|泣き顔も', 'sora mo|hoshi mo|sono|nakigao mo', '不管是天空|或繁星 |还有那|流泪的脸庞'],
  [117.89, 'って|いつか|君と', 'tte|itsuka|kimi to', '这么说着，|总有一天|能和你'],
  [121.13, 'また|笑えます|ように', 'mata|waraemasu|you ni', '愿我们|再次|欢笑', [2, 0, 1]],
  [146.80, 'そりゃ|色々|あった|だろう', 'sorya|iroiro|atta|darou', '是啊，|发生了|很多事|呢', [0, 2, 1, 3]],
  [149.65, '今も|ある|だろう', 'ima mo|aru|darou', '现在|也是|呢'],
  [151.77, 'でも|笑いながら|生きて|いく', 'demo|warai nagara|ikite|iku', '但|笑着|活|下去'],
  [155.14, '「それが|人世だ」|って', '“sore ga|jinsei da”|tte', '「这就是|人生啊」|这么说着'],
  [157.63, 'そんな|単細胞に|なれたなら', 'sonna|tansaibou ni|nareta nara', '要是变得|如此|单细胞|的话', [2, 0, 1, 2]],
  [160.54, 'どれだけ|良い|かって', 'dore dake|ii|ka tte', '会有多么|好|呢'],
  [162.98, '過ぎ去っていく|日々に|意味は|ない', 'sugisatte iku|hibi ni|imi wa|nai', '若逝去的|日子|没有任何|意义', [0, 1, 3, 2]],
  [166.22, 'なら|明日の|僕は|僕じゃない', 'nara|ashita no|boku wa|boku ja nai', '那么|明日的|我|将不会是我'],
  [169.01, 'そんな|筈はない|だろう', 'sonna|hazu wa nai|darou', '并不该是|这样|的吧', [1, 0, 2]],
  [174.28, '泣いて|いたって|空は|晴れるよ', 'naite|itatte|sora wa|hareru yo', '即使|哭泣过 |天空|也会放晴唷', [1, 0, 2, 3]],
  [179.47, '君が|濡らしたって|滲まないほど', 'kimi ga|nurashitatte|nijimanai hodo', '即使|你|用泪打湿，|也不会晕开', [1, 0, 1, 2]],
  [185.24, 'あがいて|いたって|空は|星を|降らすから', 'agaite|itatte|sora wa|hoshi o|furasu kara', '即使|挣扎过 |天空|也会降下|星星', [1, 0, 2, 4, 3]],
  [192.27, 'まぁ、|生きて|いく|よ', 'maa,|ikite|iku|yo', '所以 嘛，|活|下去|吧'],
  [196.43, 'I| know| this| sky| loves| you', 'I|know|this|sky|loves|you', '我|知道，|这片|天空|爱着|你'],
  [200.01, 'いずれ|全て', 'izure|subete', '总有一天，|一切'],
  [201.81, '変わって|しまったって', 'kawatte|shimattatte', '纵然|都会改变', [1, 0]],
  [205.53, '空は|青い|だろう！', 'sora wa|aoi|darou!', '天空|还会是|蓝色的|唷', [0, 2, 1, 2]],
  [207.58, '忘れない|さ', 'wasurenai|sa', '我不会忘记|的'],
  [210.75, 'でも|また|出逢えます|ように', 'demo|mata|deaemasu|you ni', '但|愿能|再次|相逢', [0, 3, 1, 2]],
  [214.67, 'って|生きて|征くよ', 'tte|ikite|yuku yo', '怀着这心愿，|我会活着|走下去'],
  [217.90, '君は|笑って|いて', 'kimi wa|waratte|ite', '愿你|一直|微笑', [0, 2, 1]],
];

// The old alignment treated English letters as Japanese characters. These two
// word cues use the lead vocal and its note attacks instead of splitting letters.
const englishCues = new Map([
  [100.19, {starts: [100.190, 100.492, 100.813, 101.174, 102.28, 102.94, 103.26], end: 103.41}],
  [196.43, {starts: [196.430, 196.75, 197.12, 197.43, 199.22, 199.65], end: 200.01}],
]);
const compact = s => s.replace(/\s+/gu, '');

export function buildScore(alignment) {
  if (alignment?.length !== verses.length) throw Error('V3.1 needs the 43-line character alignment.');
  return verses.map(([t0, jaText, reading, translation, map], index) => {
    const source = alignment[index];
    const ja = jaText.split('|'), romaji = reading.split('|'), zh = translation.split('|');
    const owners = map ?? zh.map((_, i) => i);
    if (Math.abs(source.t0 - t0) > .015 || compact(ja.join('')) !== compact(source.ja) ||
        compact(source.ja) !== source.chars.map(c => c.c).join('') || romaji.length !== ja.length ||
        owners.length !== zh.length) throw Error('Score mismatch at ' + t0);
    const groups = owners.map(id => Array.isArray(id) ? id : [id]);
    const mapped = new Set(groups.flat());
    if (mapped.size !== ja.length || [...mapped].some(id => !Number.isInteger(id) || id < 0 || id >= ja.length))
      throw Error('Incomplete Chinese lyric mapping at ' + t0);
    const edit = englishCues.get(t0);
    const t1 = Math.min(edit?.end ?? source.t1, alignment[index + 1]?.t0 ?? Infinity);
    let char = 0, previous = t0;
    const starts = ja.map((part, i) => {
      const raw = edit?.starts[i] ?? (i === 0 ? t0 : source.chars[char].t0);
      char += [...compact(part)].length;
      // Keep every group visible for at least a video frame at the master rate.
      const latest = t1 - (ja.length - i) / 24;
      const start = Math.min(latest, i ? Math.max(previous + 1 / 24, raw) : t0);
      if (!Number.isFinite(start) || (i && start <= previous)) throw Error('Invalid cue at ' + t0);
      previous = start;
      return start;
    });
    const latin = romaji.map((text, i) => (i && !(t0 === 100.19 && i < 4) ? ' ' : '') + text);
    return {t0, t1, ja: ja.join(''), zh: zh.join(''), romaji: latin.join(''), starts,
      rows: [ja, zh, latin].map((row, lane) => row.map((text, i) => ({text, groups: lane === 1 ? groups[i] : [i]})))};
  });
}
