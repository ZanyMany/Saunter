// Reads what someone writes about themselves with plain word matching. No AI.
// It only recognises phrases it knows, so the sliders let people correct it.
const LEX = {
  relax: /relax|chill|loung|unwind|slow|lazy|do nothing|peaceful|calm|sunbath|read(ing)? (a|my) book|nap/,
  views: /view|scen(ic|ery)|sunset|sunrise|overlook|lookout|horizon|panoram|ocean front|looking at the (sea|ocean|water)/,
  swim: /beach|swim|snorkel|surf|ocean|sea\b|lagoon|sand/,
  pools: /pool|resort|cabana|jacuzzi|hot tub|spa\b|amenit/,
  nature: /nature|wildlife|animal|bird|forest|jungle|garden|plants?|tree|turtle|fish|waterfall/,
  towns: /town|neighbou?rhood|wander|stroll|street|explor(e|ing) (the )?(city|area|town)|walk(ing)? around/,
  food: /food|eat|restaurant|caf[eé]|coffee|brunch|dinner|tacos?|sushi|ramen|noodle|dessert|ice cream|cook/,
  shop: /shop|boutique|mall|market|souvenir|thrift|vintage|surf shops?/,
  adventure: /hik(e|ing)|climb|adventure|trail|kayak|dive|diving|bike|cycling|active|adrenaline|boulder/,
  photo: /photo|camera|architect|building|design|instagram|film/,
  culture: /cultur|histor|museum|art\b|tradition|local (life|people|customs)|music|heritage/,
  unique: /unique|unusual|different|weird|one of a kind|unforgettable|special/,
  hidden: /hidden|secret|quiet|crowds?|off the beaten|lesser.known|people miss|nobody knows|most (people|tourists)|locals? (go|love|spot)|undiscovered|away from/,
  night: /night|bar\b|bars\b|club|cocktail|live music|party|show\b|concert|drinks/,
};
const NEG = /\b(no|not|never|hate|dislike|avoid|don'?t (like|want|enjoy|care)|without|less|bored (of|by)|sick of|rather than|instead of|isn'?t|aren'?t)\b/;
export function readTaste(text) {
  const w = {}, pr = {}, s = ' ' + text.toLowerCase().replace(/’/g, "'") + ' ';
  for (const c of s.split(/[.!?;\n]| but |, (?=no |not |i don|i hate)/)) {
    const neg = NEG.exec(c);
    for (const [k, re] of Object.entries(LEX)) {
      const m = re.exec(c); if (!m) continue;
      const against = neg && neg.index < m.index;
      if (k === 'hidden') { w.hidden = Math.max(w.hidden ?? 0, .85); pr.crowd = -1; continue; }
      const strong = /love|obsess|favou?rite|best|always|adore/.test(c);
      w[k] = against ? 0 : Math.max(w[k] ?? 0, strong ? 1 : .75);
    }
    if (/(drive|driving) far|far (away|drive)|long drive|close by|nearby/.test(c)) pr.travel = 15;
    if (/no car|without a car|don't (have|drive)( a)? car|don't drive/.test(c)) pr.car = false;
    if (/cheap|budget|free (things|stuff|activities)|spend(ing)? (a lot|lots|much)|expensive/.test(c)) pr.budget = 1;
    if (/luxur|splurge|high.end|treat (myself|ourselves)/.test(c)) pr.budget = 3;
    if (/lively|buzz|busy places/.test(c) && !neg) pr.crowd = 1;
    if (/tours?|excursion/.test(c) && neg) pr.plan = 0;
  }
  return { weights: w, practical: pr };
}
