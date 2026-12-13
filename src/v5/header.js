const gold = '#ffd08c', paper = '#fff8e9', muted = '#d3ebe5';
const mincho = '700 SIZEpx FilmMincho, serif';
const song = '560 SIZEpx FilmSong, serif';
const latin = 'SIZEpx Georgia, serif';
const italic = 'italic ' + latin;

export function ease(a, b, t) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Lay out each row once. Text advance stays the same as the highlight changes.
export function makeHeader(ctx, lines, cards) {
  function row(parts, x, y, maxWidth, family, size, color = paper) {
    const measure = text => ctx.measureText(text).width;
    ctx.font = family.replace('SIZE', size);
    const width = parts.reduce((total, part) => total + measure(part.text), 0);
    if (width > maxWidth) ctx.font = family.replace('SIZE', Math.floor(size * maxWidth / width));
    const spans = parts.map(({text, groups}) => {
      const start = x;
      x += measure(text);
      return {text, groups, x: start, left: start + measure(text) - measure(text.trimStart()), right: x};
    });
    return {spans, font: ctx.font, y, color};
  }

  function english(parts) {
    const words = parts.flatMap(part => part.text.trim().split(/\s+/).map(text => ({...part, text})));
    const segment = (a, b) => words.slice(a, b).map((word, i) => ({...word, text: (i ? ' ' : '') + word.text}));
    ctx.font = italic.replace('SIZE', 31);
    const width = list => ctx.measureText(list.map(w => w.text).join(' ')).width;
    if (words.length < 2 || width(words) <= 646) return [row(segment(0), 1190, 117, 646, italic, 31, muted)];
    let cut = 1, best = Infinity;
    for (let i = 1; i < words.length; i++) {
      const left = width(words.slice(0, i)), right = width(words.slice(i));
      const cost = 12 * Math.max(0, left - 646, right - 646) + Math.abs(left - right)
                 + (words[i - 1].groups === words[i].groups ? 40 : 0);
      if (cost < best) { best = cost; cut = i; }
    }
    return [row(segment(0, cut), 1190, 103, 646, italic, 30, muted),
            row(segment(cut), 1190, 137, 646, italic, 30, muted)];
  }

  const lyrics = lines.map((line, i) => {
    const [ja, zh, ro, en] = line.rows;
    const spaced = !i || line.t0 - lines[i - 1].t1 > .48;
    const stop = Math.min(line.t1 + .32, lines[i + 1]?.t0 ?? Infinity);
    return {...line, spaced, stop, start: line.t0 - (spaced ? .17 : 0), rows: [
      row(ja, 80, 78, 1050, mincho, 57), row(ro, 81, 129, 1050, italic, 33, muted),
      row(zh, 1189, 64, 649, song, 44), ...english(en),
    ]};
  });
  const credits = cards.map(([start, stop, ...columns], index) => {
    const part = text => [{text, groups: []}];
    const rows = columns.flatMap(([label, main, sub], i) => {
      const x = i ? 1189 : 80, width = i ? 649 : 1050;
      const face = /^[\x00-\x7f]*$/.test(main) ? latin : i || index === 4 ? song : mincho;
      return [row(part(label), x, 32, width, song, 20, '#bad7d6'),
              row(part(main), x, 99, width, face, i ? 44 : 63),
              row(part(sub), x, 136, width, /^[\x00-\x7f]*$/.test(sub) ? italic : song, 23, muted)];
    });
    return {start, stop, rows, divider: !!columns[1][1]};
  });

  return (t, top) => {
    const line = lyrics.findLast(item => item.start <= t && item.stop > t);
    const page = line ?? credits.find(item => item.start <= t && item.stop > t);
    if (!page) return 0;
    let alpha = 1, active = -1;
    if (line) {
      if (line.spaced) alpha = ease(line.start, line.start + .185, t);
      if (line.stop - line.t1 > .18) alpha *= 1 - ease(line.t1 + .05, line.stop, t);
      if (t < line.t1) active = line.starts.findLastIndex(s => s <= t);
    } else {
      alpha = ease(page.start, page.start + .7, t) * (1 - ease(page.stop - .65, page.stop, t));
    }
    ctx.save();
    ctx.translate(0, top - 156);
    ctx.globalAlpha *= alpha;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.strokeStyle = 'rgba(8,27,40,.60)';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    for (const {font, y, spans, color} of page.rows) {
      ctx.font = font;
      for (const span of spans) {
        if (!span.text) continue;
        ctx.fillStyle = span.groups.includes(active) ? gold : color;
        ctx.strokeText(span.text, span.x, y);
        ctx.fillText(span.text, span.x, y);
      }
    }
    if (active >= 0) {
      const end = line.starts[active + 1] ?? line.t1;
      const phase = ease(line.starts[active], end, t);
      const span = line.rows[0].spans[active];
      ctx.fillStyle = gold;
      ctx.fillRect(span.left, 89, (span.right - span.left) * (.1 + .9 * phase), 2);
    }
    if (line || page.divider) {
      ctx.fillStyle = 'rgba(212,237,239,.30)';
      ctx.fillRect(1156, 24, 1.5, 110);
    }
    ctx.restore();
    return alpha;
  };
}
