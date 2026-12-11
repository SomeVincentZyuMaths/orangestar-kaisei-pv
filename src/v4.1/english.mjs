// Each phrase stays in English reading order. A fragment can span several
// Japanese vocal groups, or share a group with a nonadjacent English word.
const lyrics = [
  ['How much| longer| until| the rainy season| ends?',[3,2,1,0,1]],
  ['This bright morning,| among the hydrangeas,| you| still| grumble.',[2,1,3,0,4]],
  ['Summer’s| footsteps| are almost| here.'],
  ['“Hey,| let’s go meet it!”| you urge| me.',[0,1,3,2]],
  ['At your| bidding,| I slip through| the alley.',[0,1,3,2]],
  ['Over| that old| hill,| over| the rainbow.',[2,0,1,4,3]],
  ['The summer| sky| still| belongs to no one.',[2,3,0,1]],
  ['All of it,| all of it—| let’s keep it| for the two of us.',[0,1,3,2]],
  ['That’s what| you| said with a laugh.'],
  ['A memory| of a summer| long ago.',[2,1,0]],
  ['Even if we can’t meet| again,',[1,0]],
  ['even if we can| never| go back,',[1,0,1]],
  ['it| was beautiful.'],
  ['It was| our| summer,| ours alone.',[3,0,2,1]],
  ['Goodbye,| I| love| you.',[[0,1,2,3],4,5,6]],
  ['As if that| were the whole story,'],
  ['as if| it could end| just like that.',[2,0,1]],
  ['That’s| not| us,| is it?',[1,1,0,2]],
  ['Nothing’s changed,| has it?'],
  ['The sky,| the stars,| that| tear-streaked face.'],
  ['Saying that,| someday,| with you,'],
  ['I hope| we can laugh| again.',[2,1,0]],
  ['Sure,| a lot| has happened,| hasn’t it?'],
  ['Things| still| happen,| don’t they?',[1,0,1,2]],
  ['But| we smile| and go on| living.',[0,1,3,2]],
  ['“That’s| life,”| we say.'],
  ['If only I could be| that| simple-minded.',[2,0,1]],
  ['How much| easier| would that be?'],
  ['If the days| that slip away| have no| meaning,',[1,0,3,2]],
  ['then| tomorrow’s| me| won’t be me.'],
  ['That| can’t be right,| can it?'],
  ['Even if| you cry,| the sky| will clear.',[1,0,2,3]],
  ['Even if| you| drench it in tears,| its blue won’t bleed.',[1,0,1,2]],
  ['Even if| you struggle,| the sky| will shower you| with stars.',[1,0,2,4,3]],
  ['Well,| I’ll live| on,| I will.'],
  ['I| know| this| sky| loves| you.'],
  ['Someday,| everything'],
  ['may change,| and even then,'],
  ['the sky| will still be| blue!',[0,2,1]],
  ['I won’t forget.| I promise.'],
  ['Still,| I hope| we meet| again.',[0,3,2,1]],
  ['With that wish,| I’ll live| on.'],
  ['You—| keep| smiling.',[0,2,1]],
];

export function withEnglish(lines) {
  if (lines.length !== lyrics.length) throw Error('English lyric count does not match the vocal score');
  return lines.map((line, i) => {
    const [words, owners] = lyrics[i];
    const chunks = words.split('|');
    const groups = owners ?? chunks.map((_, j) => j);
    const row = chunks.map((text, j) => ({text, groups: [groups[j]].flat()}));
    const used = new Set(row.flatMap(r => r.groups));
    if (groups.length !== row.length || used.size !== line.starts.length ||
        [...used].some(g => !Number.isInteger(g) || g < 0 || g >= line.starts.length))
      throw Error('Incomplete English cue mapping at '+line.t0);
    return {...line, en: chunks.join(''), rows:[...line.rows,row]};
  });
}
