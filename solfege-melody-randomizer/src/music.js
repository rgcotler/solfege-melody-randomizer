// Core music logic for the Solfege Melody Randomizer.
// Pure functions only (no React, no DOM) so they can be tested in Node.
//
// Timing model: every duration is counted in "units" where 1 unit = 1/2 beat.
// A 4/4 measure therefore has 8 units. This keeps all arithmetic in integers.
//   half note  = 4 units = 2 beats
//   quarter    = 2 units = 1 beat
//   eighth     = 1 unit  = 1/2 beat
//   quarter rest = 2 units = 1 beat (silence)

export const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la'];

export const SOLFEGE_LABEL = {
  do: 'Do',
  re: 'Re',
  mi: 'Mi',
  fa: 'Fa',
  sol: 'Sol',
  la: 'La',
};

// Key of G major, movable-Do. Do = G4 on the treble clef.
// Diatonic position counts staff steps from the bottom line (E4 = 0):
// E4=0, F4=1, G4=2, A4=3, B4=4, C5=5, D5=6, E5=7.
export const SOLFEGE_INFO = {
  do: { pitch: 'G4', freq: 392.0, staffStep: 2, scaleIndex: 0 },
  re: { pitch: 'A4', freq: 440.0, staffStep: 3, scaleIndex: 1 },
  mi: { pitch: 'B4', freq: 493.88, staffStep: 4, scaleIndex: 2 },
  fa: { pitch: 'C5', freq: 523.25, staffStep: 5, scaleIndex: 3 },
  sol: { pitch: 'D5', freq: 587.33, staffStep: 6, scaleIndex: 4 },
  la: { pitch: 'E5', freq: 659.25, staffStep: 7, scaleIndex: 5 },
};

// The two-line solfege staffs only support these notes.
export const TWO_LINE_NOTES = ['do', 're', 'mi'];

// The only rhythmic values allowed anywhere in the app, in the order they appear in settings.
export const RHYTHMS = {
  quarter: { label: 'Quarter note', units: 2, rest: false },
  eighth: { label: 'Eighth note', units: 1, rest: false },
  quarterRest: { label: 'Quarter rest', units: 2, rest: true },
  half: { label: 'Half note', units: 4, rest: false },
};

export const UNITS_PER_MEASURE = 8; // 4 beats * 2 units per beat
export const UNITS_PER_BEAT = 2;
export const MEASURE_OPTIONS = [1, 2, 4, 8, 12, 16];
// Display modes. The staff type and the solfege-label choice are separate concepts:
//   standard*          five-line treble staff (all solfege notes allowed)
//   twoLine*, colorTwo* two-line solfege staff (Do, Re, Mi only)
//   *NotesOnly         same staff with every written solfege label removed
export const STAFF_MODES = [
  'standard', 'standardNotesOnly',
  'twoLine', 'colorTwo', 'twoLineNotesOnly', 'colorTwoNotesOnly',
];
export const isTwoLineMode = (mode) => !mode.startsWith('standard');
export const isNotesOnlyMode = (mode) => mode.endsWith('NotesOnly');
export const isColorMode = (mode) => mode.startsWith('colorTwo');
// Where a two-line mode falls back to when the melody contains Fa, Sol, or La.
export const fallbackMode = (mode) => (isNotesOnlyMode(mode) ? 'standardNotesOnly' : 'standard');
export const BPM_MIN = 60;
export const BPM_MAX = 160;
export const BPM_DEFAULT = 100;

// Default rng is Math.random; tests pass a seeded function.
function shuffle(items, rng) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// A rhythm may only start where a notated beat would allow it:
//   half notes start on beat 1 or beat 3 (units 0 or 4),
//   quarter notes and quarter rests start on a whole beat (even units),
//   eighth notes may start on either half of a beat.
// This keeps the notation readable for beginners and matches
// standard engraving practice for 4/4.
export function canStartAt(rhythmKey, startUnit) {
  const { units } = RHYTHMS[rhythmKey];
  return startUnit % units === 0 && startUnit + units <= UNITS_PER_MEASURE;
}

// Fill one measure with the allowed rhythms so it totals exactly 8 units.
// Depth-first search with shuffled choices: random results, but it never
// leaves a measure incomplete. Returns null if the rhythms cannot fill it.
export function fillMeasure(allowedRhythms, rng = Math.random) {
  function search(pos) {
    if (pos === UNITS_PER_MEASURE) return [];
    const candidates = shuffle(
      allowedRhythms.filter((r) => canStartAt(r, pos)),
      rng
    );
    for (const r of candidates) {
      const rest = search(pos + RHYTHMS[r].units);
      if (rest) return [{ rhythm: r, startUnit: pos }, ...rest];
    }
    return null;
  }
  return search(0);
}

// Returns a list of human-readable problems. Empty list means settings are valid.
export function validateSettings({ notes, rhythms }) {
  const problems = [];
  if (notes.length === 0) {
    problems.push('Choose at least one solfege note (Do, Re, Mi, Fa, Sol, or La).');
  }
  if (notes.length > 0 && notes.every((n) => n === 're')) {
    problems.push('Melodies cannot start or end on Re, so select at least one other note (Do, Mi, Fa, Sol, or La).');
  }
  if (rhythms.length === 0) {
    problems.push('Choose at least one rhythm value.');
  } else if (!rhythms.some((r) => !RHYTHMS[r].rest)) {
    problems.push(
      'Choose at least one note value (half, quarter, or eighth). Rests alone make a melody with no sound.'
    );
  }
  return problems;
}

export function isTwoLineAllowed(notes) {
  return notes.length > 0 && notes.every((n) => TWO_LINE_NOTES.includes(n));
}

// Two-line staffs move by step only. Do and Mi each move only to Re; Re moves to Do or Mi.
// Do and Mi never move to each other (that would be a skip), and no note repeats.
export const STEP_NEIGHBORS = { do: ['re'], re: ['do', 'mi'], mi: ['re'] };

// Two-line melodies need Re (every step goes through Re) plus Do and/or Mi.
export function isTwoLineSelectionValid(notes) {
  return notes.includes('re') && (notes.includes('do') || notes.includes('mi'));
}

// True when every sounding note is Do, Re, or Mi and every step between consecutive
// sounding notes is allowed. Rests are skipped, so Do, rest, Mi is still a skip.
export function isStepwiseDoReMi(measures) {
  let prev = null;
  for (const m of measures) {
    for (const t of m) {
      if (t.kind !== 'note') continue;
      if (!TWO_LINE_NOTES.includes(t.solfege)) return false;
      if (prev !== null && !STEP_NEIGHBORS[prev].includes(t.solfege)) return false;
      prev = t.solfege;
    }
  }
  return true;
}

// Melody motion rules. A motion decides which note may follow which, and it is enforced
// inside the pitch planner (not just in drawing):
//   'free'      standard melodies: any selected note may follow any other (repeats allowed).
//   'samePairs' same as 'free', except each pair of beamed eighth notes shares one pitch.
//   'stepwise'  Option 2: only these moves, nothing else. Fa has no moves, so Fa is never used.
//   'twoLine'   two-line staffs: Do, Re, and Mi only, moving by step (STEP_NEIGHBORS above).
export const MOTION_RULES = {
  stepwise: { do: ['re'], re: ['do', 'mi'], mi: ['re', 'sol'], sol: ['mi', 'la'], la: ['sol'] },
  twoLine: STEP_NEIGHBORS,
};

// Options shown in Settings ("Melody Style"). Each option maps to one motion.
export const MELODY_STYLES = [
  { key: 'standard', label: 'Standard melody', motion: 'free' },
  { key: 'samePairs', label: 'Same-Pitch Beamed Eighth Notes', motion: 'samePairs' },
  { key: 'stepwise', label: 'Stepwise Melody (No Skips)', motion: 'stepwise' },
  { key: 'combined', label: 'Stepwise + Same-Pitch Eighth Notes', motion: 'stepwiseSamePairs' },
];
export const styleMotion = (key) => MELODY_STYLES.find((s) => s.key === key)?.motion ?? 'free';

// Solfege pitches that sit next to each other on the scale (Do-Re, Re-Mi, Mi-Fa, Fa-Sol, Sol-La).
export const adjacentSolfege = (p, q) => Math.abs(SOLFEGE.indexOf(p) - SOLFEGE.indexOf(q)) === 1;

// Notes a note may move to next, restricted to the selected notes.
function allowedNext(p, notes, motion) {
  const table = motionTable(motion);
  const rule = table ? table[p] ?? [] : notes;
  return rule.filter((q) => notes.includes(q));
}

// The note-to-note move table for a motion, or null when every move is allowed.
function motionTable(motion) {
  if (motion === 'twoLine') return MOTION_RULES.twoLine;
  if (motion === 'stepwise' || motion === 'stepwiseSamePairs') return MOTION_RULES.stepwise;
  return null;
}

const SAME_PITCH_MOTIONS = ['samePairs', 'stepwiseSamePairs'];

// May two notes be a beamed eighth pair? Beamed notes must never skip, in any mode:
//   same-pitch styles: both notes are the same pitch (that is the rule for those styles);
//   every other style: two different adjacent notes, and the move between them must be allowed
//   by the style (stepwise and two-line styles).
export function pairAllowed(p, q, motion) {
  if (SAME_PITCH_MOTIONS.includes(motion)) return p === q;
  const table = motionTable(motion);
  // Exception: Sol followed by Mi may be beamed (it skips Fa). Mi followed by Sol may not.
  if (p === 'sol' && q === 'mi') return !table || (table.sol ?? []).includes('mi');
  if (!adjacentSolfege(p, q)) return false;
  return !table || (table[p] ?? []).includes(q);
}

// Options for one planning unit: a single note (in = out), or a beamed eighth pair
// (in = first note, out = second note).
function unitOptions(size, notes, motion) {
  if (size === 1) return notes.map((p) => ({ in: p, out: p }));
  const opts = [];
  for (const p of notes) {
    for (const q of notes) {
      if (pairAllowed(p, q, motion)) opts.push({ in: p, out: q });
    }
  }
  return opts;
}

// Picks a pitch for every unit so that all rules hold. sizes[k] is 1 (a note) or 2 (a beamed pair).
// Returns, for each unit, its pitches in order, or null if no legal plan exists.
// Rules: the first note is never Re, the last note is never Re, and every move between units
// follows the style. Beamed pairs must satisfy pairAllowed.
function planUnits(sizes, notes, motion, rng) {
  const G = sizes.length;
  const allowed = (p) => allowedNext(p, notes, motion);
  const opts = sizes.map((s) => unitOptions(s, notes, motion));
  if (opts.some((o) => o.length === 0)) return null;

  // good[k]: pitches that may come right before unit k and still let the melody finish legally.
  // good[G]: pitches that may end the melody (anything but Re).
  const good = new Array(G + 1);
  good[G] = new Set(notes.filter((p) => p !== 're'));
  for (let k = G - 1; k >= 1; k--) {
    good[k] = new Set(
      notes.filter((x) => opts[k].some((o) => allowed(x).includes(o.in) && good[k + 1].has(o.out)))
    );
  }
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const startOptions = opts[0].filter((o) => o.in !== 're' && good[1].has(o.out));
  if (startOptions.length === 0) return null;
  const chosen = [];
  let cur = pick(startOptions);
  chosen.push(cur);
  for (let k = 1; k < G; k++) {
    const prev = cur.out;
    const cands = opts[k].filter((o) => allowed(prev).includes(o.in) && good[k + 1].has(o.out));
    if (cands.length === 0) return null;
    cur = pick(cands);
    chosen.push(cur);
  }
  return chosen.map((o, k) => (sizes[k] === 1 ? [o.in] : [o.in, o.out]));
}

// Groups the sounding notes (in time order) into planning units. Two eighth notes in the same beat
// (units 2b and 2b+1) form one beamed pair. Every eighth note is part of such a pair, because an
// eighth can only start on unit 2b or 2b+1 and a quarter rest takes a whole beat.
// Returns the count of sounding notes and, for each unit, the indices of its notes.
function soundingGroups(layouts) {
  const sounding = [];
  layouts.forEach((layout, mi) =>
    layout.forEach((slot) => {
      if (!RHYTHMS[slot.rhythm].rest) sounding.push({ ...slot, mi });
    })
  );
  const groups = [];
  for (let i = 0; i < sounding.length; ) {
    const a = sounding[i];
    const b = sounding[i + 1];
    const pairable =
      a.rhythm === 'eighth' && a.startUnit % UNITS_PER_BEAT === 0 &&
      b && b.rhythm === 'eighth' && b.mi === a.mi && b.startUnit === a.startUnit + 1;
    if (pairable) {
      groups.push([i, i + 1]);
      i += 2;
    } else {
      groups.push([i]);
      i += 1;
    }
  }
  return { count: sounding.length, groups };
}

// Builds a melody. Each measure is a list of tokens:
//   { kind: 'note', rhythm, startUnit, units, solfege }
//   { kind: 'rest', rhythm, startUnit, units }
// Rules enforced here: first and last sounding note are never Re, the motion rule (see above),
// and the rest rules (at most one quarter rest, never the first musical event).
//
// Options:
//   motion: 'free' (default) | 'samePairs' | 'stepwise' | 'twoLine'
//   stepwise: true is kept as an alias for motion 'twoLine' (two-line staffs).
export function generateMelody({ notes: selected, rhythms, measures, motion = 'free', stepwise = false }, rng = Math.random) {
  if (stepwise) motion = 'twoLine';
  let notes = selected;
  if (motion === 'twoLine') notes = selected.filter((n) => TWO_LINE_NOTES.includes(n));
  if (motion === 'stepwise' || motion === 'stepwiseSamePairs') notes = selected.filter((n) => n !== 'fa');

  const problems = validateSettings({ notes, rhythms });
  if (motion === 'twoLine' && !isTwoLineSelectionValid(notes)) {
    problems.push('Two-line melodies use Do, Re, and Mi. Select Re plus Do and/or Mi.');
  }
  if ((motion === 'stepwise' || motion === 'stepwiseSamePairs') && notes.length === 0 && problems.length === 0) {
    problems.push('Stepwise melodies use Do, Re, Mi, Sol, and La. Select at least one of them.');
  }
  if (rhythms.includes('eighth') && unitOptions(2, notes, motion).length === 0) {
    problems.push(
      'Beamed eighth notes must move between two different adjacent notes (Do-Re, Re-Mi, Mi-Fa, Fa-Sol, or Sol-La, in either direction). Select adjacent notes, or remove eighth notes.'
    );
  }
  if (problems.length) {
    return { ok: false, problems, measures: [] };
  }
  if (!MEASURE_OPTIONS.includes(measures)) {
    return { ok: false, problems: [`Unsupported measure count: ${measures}`], measures: [] };
  }

  // Step 1: choose rhythms for every measure, then plan pitches for the sounding notes.
  // Rest rules, enforced here (not just in drawing):
  //   - at most ONE rest in the whole melody,
  //   - that rest is never the first musical event (no rest at measure 1, beat 1).
  // The rest, if any, is placed in one randomly chosen measure; other measures use notes only.
  // Retry until a legal pitch plan exists (stepwise staffs need an odd number of sounding notes).
  const noRestRhythms = rhythms.filter((r) => !RHYTHMS[r].rest);
  const restAllowed = rhythms.some((r) => RHYTHMS[r].rest);
  const countRests = (layout) => layout.filter((s) => RHYTHMS[s.rhythm].rest).length;
  let layouts = null;
  let plan = null;
  for (let attempt = 0; attempt < 500 && !plan; attempt++) {
    const restMeasure = restAllowed && rng() < 0.5 ? Math.floor(rng() * measures) : -1;
    const lays = [];
    for (let m = 0; m < measures; m++) {
      let layout = null;
      if (m === restMeasure) {
        for (let t = 0; t < 60 && !layout; t++) {
          const cand = fillMeasure(rhythms, rng);
          if (!cand || countRests(cand) > 1) continue;
          if (m === 0 && cand.some((s) => RHYTHMS[s.rhythm].rest && s.startUnit === 0)) continue;
          layout = cand;
        }
      }
      if (!layout) {
        layout = fillMeasure(noRestRhythms, rng);
      }
      if (!layout) {
        return {
          ok: false,
          problems: ['These rhythm values cannot fill a complete measure. Select additional rhythmic values.'],
          measures: [],
        };
      }
      lays.push(layout);
    }
    const { count: sounding, groups } = soundingGroups(lays);
    if (sounding === 0) continue;
    const seq = planUnits(groups.map((g) => g.length), notes, motion, rng);
    if (seq) {
      layouts = lays;
      plan = new Array(sounding);
      groups.forEach((g, gi) => g.forEach((idx, j) => { plan[idx] = seq[gi][j]; }));
    }
  }
  if (!plan) {
    const why = {
      free: '. Try a different rhythm mix or length.',
      samePairs: ' when each pair of beamed eighth notes shares one pitch. Try adding quarter notes or changing the length.',
      stepwiseSamePairs: ' with both rules at once. Add half notes or quarter rests, add Sol or La, or change the length.',
      stepwise: ' while following the stepwise moves (Do to Re, Re to Do or Mi, Mi to Re or Sol, Sol to Mi or La, La to Sol). Try different notes, rhythms, or length.',
      twoLine: ' while moving by step (Do-Re-Mi only). Try adding eighth notes or quarter rests, or change the length.',
    }[motion];
    return {
      ok: false,
      problems: ['No melody can start and end on a note other than Re' + why],
      measures: [],
    };
  }

  // Step 2: write the planned pitches into the layout.
  let k = 0;
  const built = layouts.map((layout) =>
    layout.map((slot) => {
      const units = RHYTHMS[slot.rhythm].units;
      if (RHYTHMS[slot.rhythm].rest) {
        return { kind: 'rest', rhythm: slot.rhythm, startUnit: slot.startUnit, units };
      }
      const solfege = plan[k++];
      return { kind: 'note', rhythm: slot.rhythm, startUnit: slot.startUnit, units, solfege };
    })
  );
  return { ok: true, problems: [], measures: built };
}

// Checks a finished melody against a motion rule. Rests are skipped, as in generation.
// In the same-pitch styles, the two notes of a beamed eighth pair must match, and the
// stepwise rule applies only between pairs (no movement happens inside a pair).
export function followsMotion(measures, motion) {
  const pairsOK = motion === 'samePairs' || motion === 'stepwiseSamePairs';
  if (pairsOK && !beamedPairsMatch(measures)) return false;
  const table = motion === 'twoLine' ? MOTION_RULES.twoLine
    : motion === 'stepwise' || motion === 'stepwiseSamePairs' ? MOTION_RULES.stepwise
    : null;
  if (!table) return true;

  // Sounding notes in time order, marking the second note of each beamed eighth pair.
  const notes = [];
  measures.forEach((m, mi) =>
    m.forEach((t) => {
      if (t.kind !== 'note') return;
      const prev = notes[notes.length - 1];
      const second = pairsOK && t.rhythm === 'eighth' && t.startUnit % UNITS_PER_BEAT === 1 &&
        prev && prev.mi === mi && prev.rhythm === 'eighth' && prev.startUnit === t.startUnit - 1;
      notes.push({ solfege: t.solfege, rhythm: t.rhythm, startUnit: t.startUnit, mi, second });
    })
  );
  for (let i = 0; i < notes.length; i++) {
    const cur = notes[i];
    if (!(cur.solfege in table)) return false;
    if (i === 0 || cur.second) continue; // the second note of a pair matches the first (checked above)
    if (!table[notes[i - 1].solfege].includes(cur.solfege)) return false;
  }
  return true;
}

// True when every pair of beamed eighth notes (units 2b and 2b+1 in one measure) shares a pitch.
export function beamedPairsMatch(measures) {
  return measures.every((m) =>
    m.every((t, i) => {
      if (t.kind !== 'note' || t.rhythm !== 'eighth' || t.startUnit % UNITS_PER_BEAT !== 0) return true;
      const next = m[i + 1];
      if (!next || next.kind !== 'note' || next.rhythm !== 'eighth' || next.startUnit !== t.startUnit + 1) return true;
      return next.solfege === t.solfege;
    })
  );
}

// Stable text form of a melody, used to avoid repeating the same melody.
export function melodySignature(measures) {
  return measures
    .map((m) =>
      m.map((t) => (t.kind === 'rest' ? `r${t.rhythm}` : `${t.solfege}:${t.rhythm}`)).join(',')
    )
    .join('|');
}

// Generate, retrying a few times to avoid an identical repeat of the last melody.
export function generateFreshMelody(settings, previousMelody, rng = Math.random) {
  const previousSig = previousMelody ? melodySignature(previousMelody) : null;
  let result = null;
  for (let attempt = 0; attempt < 20; attempt++) {
    result = generateMelody(settings, rng);
    if (!result.ok) return result;
    if (melodySignature(result.measures) !== previousSig) break;
  }
  return result;
}

// Total duration of a melody in beats. Used by tests and playback checks.
export function melodyBeats(measures) {
  return measures.reduce(
    (sum, m) => sum + m.reduce((s, t) => s + t.units, 0) / UNITS_PER_BEAT,
    0
  );
}

// Flattens a melody into timed events for playback.
// Rests are included with no pitch so playback can skip them but keep timing.
export function melodyEvents(measures) {
  const events = [];
  let unitOffset = 0;
  measures.forEach((m, mi) => {
    m.forEach((t, ti) => {
      events.push({
        kind: t.kind,
        solfege: t.solfege ?? null,
        rhythm: t.rhythm,
        startUnit: unitOffset,
        units: t.units,
        measureIndex: mi,
        tokenIndex: ti,
      });
      unitOffset += t.units;
    });
  });
  return events;
}
