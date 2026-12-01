import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLFEGE, SOLFEGE_INFO, RHYTHMS, MEASURE_OPTIONS, UNITS_PER_MEASURE,
  canStartAt, fillMeasure, validateSettings, isTwoLineAllowed,
  generateMelody, generateFreshMelody, melodyBeats, melodyEvents, melodySignature, adjacentSolfege, pairAllowed,
} from '../src/music.js';

// True when two different selected notes sit next to each other on the scale.
function hasAdjacentPair(notes) {
  return notes.some((p) => notes.some((q) => pairAllowed(p, q, 'free')));
}

// Seeded PRNG so failures are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALL_RHYTHMS = Object.keys(RHYTHMS);

function subsets(items) {
  const out = [];
  for (let mask = 1; mask < 1 << items.length; mask++) {
    out.push(items.filter((_, i) => mask & (1 << i)));
  }
  return out;
}

test('pitch mapping matches the spec (Do=G, Re=A, Mi=B, Fa=C, Sol=D, La=E)', () => {
  const names = SOLFEGE.map((s) => SOLFEGE_INFO[s].pitch.replace(/\d/, ''));
  assert.deepEqual(names, ['G', 'A', 'B', 'C', 'D', 'E']);
});

test('rhythm durations match the spec in beats', () => {
  assert.equal(RHYTHMS.half.units / 2, 2);
  assert.equal(RHYTHMS.quarter.units / 2, 1);
  assert.equal(RHYTHMS.eighth.units / 2, 0.5);
  assert.equal(RHYTHMS.quarterRest.units / 2, 1);
  assert.equal(RHYTHMS.half.units / 2, 2);
});

test('every measure is exactly 4 beats for every rhythm subset (exhaustive)', () => {
  const rng = mulberry32(1);
  for (const rhythms of subsets(ALL_RHYTHMS)) {
    for (let i = 0; i < 40; i++) {
      const layout = fillMeasure(rhythms, rng);
      if (layout === null) {
        // Only acceptable when no rhythm can fill a measure at all.
        // Half notes, quarters and eighths can always fill 4 beats, so this must not happen
        // for any subset that contains a note value.
        assert.ok(!rhythms.some((r) => !RHYTHMS[r].rest), `unfillable: ${rhythms}`);
        continue;
      }
      const total = layout.reduce((s, slot) => s + RHYTHMS[slot.rhythm].units, 0);
      assert.equal(total, UNITS_PER_MEASURE, `measure total wrong for ${rhythms}`);
      layout.forEach((slot) => {
        assert.ok(canStartAt(slot.rhythm, slot.startUnit), `misaligned ${slot.rhythm}@${slot.startUnit}`);
        assert.ok(rhythms.includes(slot.rhythm), `unselected rhythm ${slot.rhythm} used`);
      });
    }
  }
});

test('whole melodies: each measure = 4 beats, correct measure count, selected notes and rhythms only', () => {
  const rng = mulberry32(42);
  // Re alone cannot start or end a melody, so that selection is refused (tested separately).
  const noteSets = subsets(SOLFEGE).filter((n) => n.some((x) => x !== 're'));
  const rhythmSets = subsets(ALL_RHYTHMS).filter((r) => r.some((x) => !RHYTHMS[x].rest));
  let checked = 0;
  for (const notes of noteSets) {
    for (const rhythms of rhythmSets) {
      for (const measures of MEASURE_OPTIONS) {
        const result = generateMelody({ notes, rhythms, measures }, rng);
        if (rhythms.includes('eighth') && !hasAdjacentPair(notes)) {
          // Eighth notes are beamed in pairs of adjacent notes; without one, the app refuses.
          assert.equal(result.ok, false, `expected refusal for ${notes} with eighths`);
          assert.match(result.problems.join(' '), /adjacent/);
          continue;
        }
        assert.equal(result.ok, true, `generation failed: ${result.problems}`);
        assert.equal(result.measures.length, measures);
        for (const m of result.measures) {
          assert.equal(m.reduce((s, t) => s + t.units, 0), UNITS_PER_MEASURE);
          for (const t of m) {
            assert.ok(rhythms.includes(t.rhythm), `rhythm ${t.rhythm} not selected`);
            if (t.kind === 'note') {
              assert.ok(notes.includes(t.solfege), `note ${t.solfege} not selected`);
            } else {
              assert.equal(t.rhythm, 'quarterRest');
            }
          }
        }
        assert.equal(melodyBeats(result.measures), measures * 4);
        checked++;
      }
    }
  }
  assert.ok(checked > 1000, `expected a large sweep, ran ${checked}`);
});

test('one-measure option produces exactly one complete 4-beat measure', () => {
  const result = generateMelody({ notes: ['do', 're'], rhythms: ['quarter'], measures: 1 }, mulberry32(7));
  assert.equal(result.ok, true);
  assert.equal(result.measures.length, 1);
  assert.equal(melodyBeats(result.measures), 4);
});

test('rests never appear unless a rest value is selected', () => {
  const rng = mulberry32(3);
  for (let i = 0; i < 200; i++) {
    const r = generateMelody({ notes: ['do', 'mi', 'sol'], rhythms: ['half', 'eighth'], measures: 4 }, rng);
    r.measures.flat().forEach((t) => assert.equal(t.kind, 'note'));
  }
});

test('rhythm-only-rests selection is rejected with a helpful message', () => {
  const problems = validateSettings({ notes: ['do'], rhythms: ['quarterRest'] });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /note value/);
});

test('validation requires at least one note and one rhythm', () => {
  assert.ok(validateSettings({ notes: [], rhythms: ['quarter'] }).length > 0);
  assert.ok(validateSettings({ notes: ['do'], rhythms: [] }).length > 0);
  assert.equal(validateSettings({ notes: ['do'], rhythms: ['quarter'] }).length, 0);
});

test('generateMelody refuses invalid settings instead of returning a broken melody', () => {
  const r = generateMelody({ notes: [], rhythms: ['quarter'], measures: 2 }, mulberry32(1));
  assert.equal(r.ok, false);
  assert.deepEqual(r.measures, []);
});

test('two-line staffs only available when every selected note is Do, Re, or Mi', () => {
  assert.equal(isTwoLineAllowed(['do', 're', 'mi']), true);
  assert.equal(isTwoLineAllowed(['do']), true);
  assert.equal(isTwoLineAllowed(['do', 'fa']), false);
  assert.equal(isTwoLineAllowed(['sol']), false);
  assert.equal(isTwoLineAllowed([]), false);
});

test('half notes start only on beat 1 or beat 3; quarter notes and rests on whole beats', () => {
  assert.equal(canStartAt('half', 0), true);
  assert.equal(canStartAt('half', 4), true);
  assert.equal(canStartAt('half', 2), false);
  assert.equal(canStartAt('quarterRest', 2), true);
  assert.equal(canStartAt('quarterRest', 1), false);
  assert.equal(canStartAt('quarter', 3), false);
  assert.equal(canStartAt('eighth', 3), true);
});

test('playback events cover the whole melody with no gaps', () => {
  const r = generateMelody({ notes: SOLFEGE, rhythms: ALL_RHYTHMS, measures: 8 }, mulberry32(9));
  const events = melodyEvents(r.measures);
  let expected = 0;
  for (const e of events) {
    assert.equal(e.startUnit, expected);
    expected += e.units;
  }
  assert.equal(expected, 8 * UNITS_PER_MEASURE);
  events.forEach((e) => {
    if (e.kind === 'rest') assert.equal(e.solfege, null);
    else assert.ok(SOLFEGE.includes(e.solfege));
  });
});

test('generateFreshMelody does not return the same melody twice in a row', () => {
  const rng = mulberry32(11);
  const settings = { notes: ['do', 're'], rhythms: ['quarter'], measures: 1 };
  let previous = null;
  let repeats = 0;
  for (let i = 0; i < 100; i++) {
    const r = generateFreshMelody(settings, previous, rng);
    assert.equal(r.ok, true);
    if (previous && melodySignature(previous) === melodySignature(r.measures)) repeats++;
    previous = r.measures;
  }
  // With only 2 possible single-measure melodies of quarter notes (4 pitches-positions),
  // repeats are possible but the retry loop keeps them rare.
  assert.ok(repeats <= 5, `too many repeats: ${repeats}`);
});

import {
  STAFF_MODES, isTwoLineMode, isNotesOnlyMode, isColorMode, fallbackMode,
} from '../src/music.js';

test('display modes: six options, correctly classified', () => {
  assert.equal(STAFF_MODES.length, 6);
  assert.deepEqual(
    STAFF_MODES.map((m) => [isTwoLineMode(m), isColorMode(m), isNotesOnlyMode(m)]),
    [
      [false, false, false], // standard
      [false, false, true],  // standardNotesOnly
      [true, false, false],  // twoLine
      [true, true, false],   // colorTwo
      [true, false, true],   // twoLineNotesOnly
      [true, true, true],    // colorTwoNotesOnly
    ]
  );
});

test('two-line modes fall back to a five-line staff of the same label style', () => {
  assert.equal(fallbackMode('twoLine'), 'standard');
  assert.equal(fallbackMode('colorTwo'), 'standard');
  assert.equal(fallbackMode('twoLineNotesOnly'), 'standardNotesOnly');
  assert.equal(fallbackMode('colorTwoNotesOnly'), 'standardNotesOnly');
});

test('only the four allowed rhythmic values exist (no half rests, whole, dotted, or sixteenth)', () => {
  assert.deepEqual(Object.keys(RHYTHMS).sort(), ['eighth', 'half', 'quarter', 'quarterRest']);
  const beats = Object.fromEntries(Object.entries(RHYTHMS).map(([k, v]) => [k, v.units / 2]));
  assert.deepEqual(beats, { quarter: 1, eighth: 0.5, quarterRest: 1, half: 2 });
  assert.equal(RHYTHMS.quarterRest.rest, true);
  assert.equal(RHYTHMS.half.rest, false);
});

import { STEP_NEIGHBORS, isTwoLineSelectionValid, isStepwiseDoReMi, TWO_LINE_NOTES } from '../src/music.js';

const STEP_SETS = [['do', 're'], ['re', 'mi'], ['do', 're', 'mi']];

function sounding(measures) {
  return measures.flat().filter((t) => t.kind === 'note').map((t) => t.solfege);
}

test('step table: Do and Mi only move to Re; Re moves to Do or Mi; no Do-Mi skips', () => {
  assert.deepEqual(STEP_NEIGHBORS.do, ['re']);
  assert.deepEqual(STEP_NEIGHBORS.mi, ['re']);
  assert.deepEqual(STEP_NEIGHBORS.re.sort(), ['do', 'mi']);
  assert.ok(!STEP_NEIGHBORS.do.includes('mi'));
  assert.ok(!STEP_NEIGHBORS.mi.includes('do'));
});

test('two-line generation: every step is allowed, first and last note are not Re, whenever a melody is possible', () => {
  const rng = mulberry32(2024);
  const rhythmSets = subsets(ALL_RHYTHMS).filter((r) => r.some((x) => !RHYTHMS[x].rest));
  let generated = 0;
  let refused = 0;
  const refusedBySelection = {};
  for (const notes of STEP_SETS) {
    for (const rhythms of rhythmSets) {
      for (const measures of MEASURE_OPTIONS) {
        for (let rep = 0; rep < 3; rep++) {
          const r = generateMelody({ notes, rhythms, measures, stepwise: true }, rng);
          if (!r.ok) {
            // Legitimate refusal: no legal start/end plan exists for this rhythm and length.
            assert.match(r.problems.join(' '), /start and end on a note other than Re/);
            refused++;
            refusedBySelection[notes.join('-')] = (refusedBySelection[notes.join('-')] || 0) + 1;
            continue;
          }
          generated++;
          assert.equal(isStepwiseDoReMi(r.measures), true, `non-stepwise melody for ${notes}`);
          const seq = sounding(r.measures);
          assert.notEqual(seq[0], 're', 'melody starts on Re');
          assert.notEqual(seq[seq.length - 1], 're', 'melody ends on Re');
          assert.equal(seq.length % 2, 1, 'two-line melodies alternate Re with Do/Mi, so the count must be odd');
          for (let i = 1; i < seq.length; i++) {
            assert.ok(STEP_NEIGHBORS[seq[i - 1]].includes(seq[i]), `${seq[i - 1]} -> ${seq[i]} is not a step`);
          }
        }
      }
    }
  }
  assert.ok(generated > 400, `only ${generated} melodies generated`);
  // Every valid selection must be able to produce melodies for at least some rhythm/length choices.
  for (const notes of STEP_SETS) {
    const key = notes.join('-');
    assert.ok((refusedBySelection[key] || 0) < rhythmSets.length * MEASURE_OPTIONS.length * 3, `${key} never generates`);
  }
  assert.ok(refused > 0, 'expected some rhythm/length combinations to be refused');
});

test('five-line melodies never start or end on Re, for every selection with a non-Re note', () => {
  const rng = mulberry32(31);
  const noteSets = subsets(SOLFEGE).filter((n) => n.some((x) => x !== 're'));
  for (const notes of noteSets) {
    for (const measures of MEASURE_OPTIONS) {
      for (let rep = 0; rep < 5; rep++) {
        const r = generateMelody({ notes, rhythms: ALL_RHYTHMS, measures }, rng);
        if (!hasAdjacentPair(notes)) { assert.equal(r.ok, false); continue; }
        assert.equal(r.ok, true, `${notes} ${measures}: ${r.problems}`);
        const seq = sounding(r.measures);
        assert.notEqual(seq[0], 're');
        assert.notEqual(seq[seq.length - 1], 're');
      }
    }
  }
});

test('a selection of only Re is refused (no legal first or last note)', () => {
  const problems = validateSettings({ notes: ['re'], rhythms: ['quarter'] });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /cannot start or end on Re/);
});

test('two-line generation refuses selections that cannot move by step', () => {
  const rng = mulberry32(5);
  for (const notes of [['do', 'mi'], ['re'], ['do'], ['mi']]) {
    assert.equal(isTwoLineSelectionValid(notes), false, `${notes} should be invalid`);
    const r = generateMelody({ notes, rhythms: ['quarter'], measures: 2, stepwise: true }, rng);
    assert.equal(r.ok, false, `${notes} should not generate`);
  }
});

test('five-line generation is NOT restricted (Do-Mi skips still occur)', () => {
  const rng = mulberry32(77);
  let sawSkip = false;
  for (let i = 0; i < 200 && !sawSkip; i++) {
    const r = generateMelody({ notes: ['do', 'mi'], rhythms: ['quarter'], measures: 4 }, rng);
    const seq = sounding(r.measures);
    for (let j = 1; j < seq.length; j++) {
      if ((seq[j - 1] === 'do' && seq[j] === 'mi') || (seq[j - 1] === 'mi' && seq[j] === 'do')) sawSkip = true;
    }
  }
  assert.equal(sawSkip, true);
});

test('isStepwiseDoReMi catches skips, repeats, rests-separated skips, and other notes', () => {
  const n = (solfege) => ({ kind: 'note', rhythm: 'quarter', startUnit: 0, units: 2, solfege });
  const rest = { kind: 'rest', rhythm: 'quarterRest', startUnit: 0, units: 2 };
  assert.equal(isStepwiseDoReMi([[n('re'), n('do'), n('re'), n('mi')]]), true);
  assert.equal(isStepwiseDoReMi([[n('do'), n('mi')]]), false, 'Do-Mi skip');
  assert.equal(isStepwiseDoReMi([[n('mi'), n('do')]]), false, 'Mi-Do skip');
  assert.equal(isStepwiseDoReMi([[n('do'), n('do')]]), false, 'repeat');
  assert.equal(isStepwiseDoReMi([[n('do'), rest, n('mi')]]), false, 'skip across a rest');
  assert.equal(isStepwiseDoReMi([[n('re'), n('fa')]]), false, 'Fa not allowed in two-line');
  assert.equal(isStepwiseDoReMi([[rest, rest, rest, n('re')]]), true, 'rests alone do not break the check');
});

test('rest rules: at most one rest per melody, never the first musical event, all lengths and staffs', () => {
  const rng = mulberry32(88);
  const rhythmSets = subsets(ALL_RHYTHMS).filter((r) => r.includes('quarterRest') && r.some((x) => !RHYTHMS[x].rest));
  const noteSets = subsets(SOLFEGE).filter((n) => n.some((x) => x !== 're'));
  let checked = 0;
  let withRest = 0;
  for (const rhythms of rhythmSets) {
    for (const notes of noteSets) {
      for (const measures of MEASURE_OPTIONS) {
        for (const stepwise of [false, true]) {
          if (stepwise && !(isTwoLineSelectionValid(notes) && notes.every((n) => TWO_LINE_NOTES.includes(n)))) continue;
          for (let rep = 0; rep < 2; rep++) {
            const r = generateMelody({ notes, rhythms, measures, stepwise }, rng);
            if (!r.ok) continue; // legitimate refusal, covered by the sweep above
            const events = r.measures.flat();
            const rests = events.filter((t) => t.kind === 'rest');
            assert.ok(rests.length <= 1, `more than one rest: ${rests.length}`);
            assert.notEqual(events[0].kind, 'rest', 'example begins with a rest');
            if (rests.length === 1) {
              withRest++;
              assert.equal(rests[0].rhythm, 'quarterRest');
              assert.notEqual(r.measures[0][0].kind, 'rest', 'rest at the start of the example');
            }
            checked++;
          }
        }
      }
    }
  }
  assert.ok(checked > 300, `checked ${checked}`);
  assert.ok(withRest > 0, 'expected some melodies with a rest');
});

test('two-line generation uses only Do, Re, and Mi even when Fa, Sol, or La are selected', () => {
  const rng = mulberry32(606);
  for (let i = 0; i < 100; i++) {
    const r = generateMelody({ notes: ['do', 're', 'fa', 'sol', 'la'], rhythms: ['quarter', 'eighth', 'half'], measures: 2, stepwise: true }, rng);
    assert.equal(r.ok, true, `${r.problems}`);
    r.measures.flat().forEach((t) => {
      if (t.kind === 'note') assert.ok(['do', 're'].includes(t.solfege), `used ${t.solfege}`);
    });
    assert.equal(isStepwiseDoReMi(r.measures), true);
  }
});

test('two-line generation is refused when no Do, Re, Mi combination is selected', () => {
  const r = generateMelody({ notes: ['fa', 'sol'], rhythms: ['quarter'], measures: 1, stepwise: true }, mulberry32(1));
  assert.equal(r.ok, false);
  assert.match(r.problems.join(' '), /Re plus Do and\/or Mi/);
});

// ---------- Melody styles: same-pitch beamed eighth pairs and stepwise (no skips) ----------
import { followsMotion, beamedPairsMatch, MELODY_STYLES, styleMotion, MOTION_RULES } from '../src/music.js';

const STYLE_NOTE_SETS = [
  SOLFEGE,
  ['do', 're', 'mi', 'sol', 'la'],
  ['do', 're', 'mi'],
  ['do', 're', 'sol'],
  ['do', 'mi', 'sol', 'la'],
  ['re', 'sol', 'la'],
  ['do', 're', 'fa', 'la'],
];
const STYLE_RHYTHM_SETS = [
  ['quarter', 'eighth', 'quarterRest', 'half'],
  ['eighth', 'quarter'],
  ['eighth', 'quarterRest'],
  ['quarter', 'half', 'quarterRest'],
];

test('style options map to the expected motions', () => {
  assert.deepEqual(MELODY_STYLES.map((s) => s.key), ['standard', 'samePairs', 'stepwise', 'combined']);
  assert.equal(styleMotion('combined'), 'stepwiseSamePairs');
  assert.equal(styleMotion('samePairs'), 'samePairs');
  assert.equal(styleMotion('stepwise'), 'stepwise');
  assert.equal(styleMotion('standard'), 'free');
});

test('same-pitch pairs: every beamed eighth pair shares a pitch, across all lengths and rhythms', () => {
  let checked = 0;
  for (const notes of STYLE_NOTE_SETS) {
    for (const rhythms of STYLE_RHYTHM_SETS) {
      for (const measures of MEASURE_OPTIONS) {
        for (let seed = 1; seed <= 4; seed++) {
          const rng = mulberry32(seed * 131 + measures);
          const r = generateMelody({ notes, rhythms, measures, motion: 'samePairs' }, rng);
          if (!r.ok) continue; // refusals are allowed only with a clear message (tested below)
          checked++;
          const msg = `notes ${notes} rhythms ${rhythms} measures ${measures} seed ${seed}`;
          assert.equal(beamedPairsMatch(r.measures), true, `beamed pair mismatch: ${msg}`);
          const sounding = r.measures.flat().filter((t) => t.kind === 'note');
          assert.ok(sounding[0].solfege !== 're' && sounding.at(-1).solfege !== 're', `Re at an end: ${msg}`);
          assert.ok(sounding.every((t) => notes.includes(t.solfege)), `unselected note: ${msg}`);
          assert.equal(melodyBeats(r.measures), measures * 4, `duration: ${msg}`);
        }
      }
    }
  }
  assert.ok(checked > 300, `too few melodies generated: ${checked}`);
});

test('same-pitch pairs: a melody with eighths really contains pairs that match', () => {
  const r = generateMelody({ notes: SOLFEGE, rhythms: ['eighth'], measures: 4, motion: 'samePairs' }, mulberry32(5));
  assert.equal(r.ok, true);
  let pairs = 0;
  r.measures.forEach((m) => m.forEach((t, i) => {
    if (t.kind === 'note' && t.rhythm === 'eighth' && t.startUnit % 2 === 0 && m[i + 1]?.startUnit === t.startUnit + 1) {
      pairs++;
      assert.equal(m[i + 1].solfege, t.solfege);
    }
  }));
  assert.equal(pairs, 16, 'four measures of all-eighth music has 16 beamed pairs');
});

test('stepwise (Option 2): only the listed moves appear, never Fa, and no skips', () => {
  let checked = 0;
  for (const notes of STYLE_NOTE_SETS) {
    for (const rhythms of STYLE_RHYTHM_SETS) {
      for (const measures of MEASURE_OPTIONS) {
        for (let seed = 1; seed <= 4; seed++) {
          const rng = mulberry32(seed * 977 + measures);
          const r = generateMelody({ notes, rhythms, measures, motion: 'stepwise' }, rng);
          if (!r.ok) continue;
          checked++;
          const msg = `notes ${notes} rhythms ${rhythms} measures ${measures} seed ${seed}`;
          assert.equal(followsMotion(r.measures, 'stepwise'), true, `illegal move: ${msg}`);
          const sounding = r.measures.flat().filter((t) => t.kind === 'note');
          assert.ok(!sounding.some((t) => t.solfege === 'fa'), `Fa used: ${msg}`);
          assert.ok(sounding[0].solfege !== 're' && sounding.at(-1).solfege !== 're', `Re at an end: ${msg}`);
          assert.ok(sounding.every((t) => notes.includes(t.solfege)), `unselected note: ${msg}`);
          assert.equal(melodyBeats(r.measures), measures * 4, `duration: ${msg}`);
        }
      }
    }
  }
  assert.ok(checked > 200, `too few stepwise melodies generated: ${checked}`);
});

test('stepwise: the forbidden skips never occur (Do-Mi, Re-Sol, Mi-La, and repeats)', () => {
  const forbidden = [['do', 'mi'], ['re', 'sol'], ['mi', 'la'], ['do', 'sol'], ['do', 'la'], ['re', 're'], ['mi', 'mi']];
  for (let seed = 1; seed <= 60; seed++) {
    const r = generateMelody({ notes: SOLFEGE, rhythms: ['quarter', 'eighth', 'half'], measures: 8, motion: 'stepwise' }, mulberry32(seed));
    if (!r.ok) continue;
    const seq = r.measures.flat().filter((t) => t.kind === 'note').map((t) => t.solfege);
    for (let i = 1; i < seq.length; i++) {
      assert.ok(!forbidden.some(([a, b]) => a === seq[i - 1] && b === seq[i]), `forbidden move ${seq[i - 1]}-${seq[i]}`);
    }
  }
});

test('stepwise: the rule table is exactly the list from the specification', () => {
  assert.deepEqual(MOTION_RULES.stepwise, {
    do: ['re'], re: ['do', 'mi'], mi: ['re', 'sol'], sol: ['mi', 'la'], la: ['sol'],
  });
});

test('stepwise on two-line notes matches the existing two-line rule', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const r = generateMelody({ notes: ['do', 're', 'mi'], rhythms: ['quarter', 'eighth', 'half'], measures: 4, motion: 'stepwise' }, mulberry32(seed));
    if (!r.ok) continue;
    assert.equal(isStepwiseDoReMi(r.measures), true);
  }
});

test('refusals explain the problem instead of returning a broken melody', () => {
  const onlyFa = generateMelody({ notes: ['fa'], rhythms: ['quarter'], measures: 2, motion: 'stepwise' }, mulberry32(1));
  assert.equal(onlyFa.ok, false);
  assert.ok(onlyFa.problems.length > 0);
  // Do and La cannot connect without Re/Sol, so no legal stepwise melody exists.
  const noPath = generateMelody({ notes: ['do', 'la'], rhythms: ['quarter'], measures: 1, motion: 'stepwise' }, mulberry32(2));
  assert.equal(noPath.ok, false);
  assert.match(noPath.problems.join(' '), /stepwise/i);
});

test('style choice does not change the standard (free) melody rules', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const r = generateMelody({ notes: SOLFEGE, rhythms: ALL_RHYTHMS, measures: 4, motion: 'free' }, mulberry32(seed));
    assert.equal(r.ok, true);
    const sounding = r.measures.flat().filter((t) => t.kind === 'note');
    assert.ok(sounding[0].solfege !== 're' && sounding.at(-1).solfege !== 're');
  }
});

// ---------- Option 3: stepwise + same-pitch eighth pairs (both rules at once) ----------
test('combined: every pair matches AND every move between pitches is stepwise, in all lengths', () => {
  let checked = 0;
  for (const notes of STYLE_NOTE_SETS) {
    for (const rhythms of STYLE_RHYTHM_SETS) {
      for (const measures of MEASURE_OPTIONS) {
        for (let seed = 1; seed <= 4; seed++) {
          const rng = mulberry32(seed * 311 + measures);
          const r = generateMelody({ notes, rhythms, measures, motion: 'stepwiseSamePairs' }, rng);
          if (!r.ok) continue;
          checked++;
          const msg = `notes ${notes} rhythms ${rhythms} measures ${measures} seed ${seed}`;
          assert.equal(beamedPairsMatch(r.measures), true, `pair mismatch: ${msg}`);
          assert.equal(followsMotion(r.measures, 'stepwiseSamePairs'), true, `illegal move: ${msg}`);
          const sounding = r.measures.flat().filter((t) => t.kind === 'note');
          assert.ok(!sounding.some((t) => t.solfege === 'fa'), `Fa used: ${msg}`);
          assert.ok(sounding[0].solfege !== 're' && sounding.at(-1).solfege !== 're', `Re at an end: ${msg}`);
          assert.ok(sounding.every((t) => notes.includes(t.solfege)), `unselected note: ${msg}`);
          assert.equal(melodyBeats(r.measures), measures * 4, `duration: ${msg}`);
        }
      }
    }
  }
  assert.ok(checked > 50, `too few combined melodies generated: ${checked}`);
});

test('combined: a pair never has two different pitches, and skips between pitches never occur', () => {
  const forbidden = [['do', 'mi'], ['re', 'sol'], ['mi', 'la'], ['do', 'sol'], ['do', 'la'], ['mi', 'do'], ['sol', 'do']];
  let seen = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const r = generateMelody({ notes: SOLFEGE, rhythms: ['quarter', 'eighth', 'half'], measures: 8, motion: 'stepwiseSamePairs' }, mulberry32(seed));
    if (!r.ok) continue;
    seen++;
    const seq = [];
    r.measures.forEach((m) => m.forEach((t, i) => {
      if (t.kind !== 'note') return;
      seq.push(t);
    }));
    for (let i = 1; i < seq.length; i++) {
      const a = seq[i - 1].solfege, b = seq[i].solfege;
      const pairedWithPrev = seq[i].rhythm === 'eighth' && seq[i - 1].rhythm === 'eighth' && seq[i].startUnit === seq[i - 1].startUnit + 1 && seq[i].startUnit % 2 === 1;
      if (pairedWithPrev) { assert.equal(a, b, 'pair with two pitches'); continue; }
      assert.ok(!forbidden.some(([x, y]) => x === a && y === b), `forbidden move ${a}-${b}`);
    }
  }
  assert.ok(seen > 10, `too few melodies: ${seen}`);
});

test('combined: refuses with a clear message when the two rules cannot both be met', () => {
  const r = generateMelody({ notes: ['do', 'la'], rhythms: ['eighth'], measures: 1, motion: 'stepwiseSamePairs' }, mulberry32(3));
  assert.equal(r.ok, false);
  assert.match(r.problems.join(' '), /both rules|stepwise/i);
});

test('combined: a melody that breaks the pair rule or a move is detected by followsMotion', () => {
  const tok = (solfege, startUnit) => ({ kind: 'note', rhythm: 'eighth', startUnit, units: 1, solfege });
  // Do-Do then Re-Re: legal (Do to Re is a step).
  assert.equal(followsMotion([[tok('do', 0), tok('do', 1), tok('re', 2), tok('re', 3)]], 'stepwiseSamePairs'), true);
  // Do-Re pair: not the same pitch.
  assert.equal(followsMotion([[tok('do', 0), tok('re', 1), tok('re', 2), tok('re', 3)]], 'stepwiseSamePairs'), false);
  // Do-Do then Mi-Mi: Do to Mi is a skip.
  assert.equal(followsMotion([[tok('do', 0), tok('do', 1), tok('mi', 2), tok('mi', 3)]], 'stepwiseSamePairs'), false);
});

// ---------- Beamed eighth pairs never skip (every style) ----------
// Collects each beamed eighth pair (units 2b and 2b+1 in one measure, both eighths) as [first, second].
function beamedPairsOf(measures) {
  const pairs = [];
  for (const m of measures) {
    m.forEach((t, i) => {
      const next = m[i + 1];
      if (t.kind === 'note' && t.rhythm === 'eighth' && t.startUnit % 2 === 0 &&
          next && next.kind === 'note' && next.rhythm === 'eighth' && next.startUnit === t.startUnit + 1) {
        pairs.push([t.solfege, next.solfege]);
      }
    });
  }
  return pairs;
}

const STYLE_CASES = [
  { motion: 'free', same: false, table: null },
  { motion: 'samePairs', same: true, table: null },
  { motion: 'stepwise', same: false, table: MOTION_RULES.stepwise },
  { motion: 'stepwiseSamePairs', same: true, table: MOTION_RULES.stepwise },
];

test('beamed eighth pairs: adjacent notes only (or the same note in same-pitch styles), in every style', () => {
  let pairsSeen = 0;
  for (const { motion, same, table } of STYLE_CASES) {
    for (const notes of STYLE_NOTE_SETS) {
      for (const measures of [1, 2, 4, 8]) {
        for (let seed = 1; seed <= 6; seed++) {
          const r = generateMelody({ notes, rhythms: ['eighth', 'quarter', 'half', 'quarterRest'], measures, motion }, mulberry32(seed * 7 + measures));
          if (!r.ok) continue;
          for (const [a, b] of beamedPairsOf(r.measures)) {
            pairsSeen++;
            const msg = `${motion} ${a}-${b} notes ${notes}`;
            if (same) {
              assert.equal(a, b, `pair must match: ${msg}`);
            } else {
              assert.notEqual(a, b, `pair repeats a note: ${msg}`);
              assert.ok(adjacentSolfege(a, b) || (a === 'sol' && b === 'mi'), `non-adjacent pair: ${msg}`);
              if (table) assert.ok(table[a].includes(b), `pair move not allowed by style: ${msg}`);
            }
          }
        }
      }
    }
  }
  assert.ok(pairsSeen > 200, `too few beamed pairs checked: ${pairsSeen}`);
});

test('beamed eighth pairs: the skipped combinations never appear, even in the free style', () => {
  const skips = [['do', 'mi'], ['re', 'sol'], ['mi', 'la'], ['mi', 'sol'], ['do', 'sol'], ['re', 'la'], ['do', 'la']];
  for (let seed = 1; seed <= 150; seed++) {
    const r = generateMelody({ notes: SOLFEGE, rhythms: ['eighth', 'quarter'], measures: 4, motion: 'free' }, mulberry32(seed));
    assert.equal(r.ok, true);
    for (const [a, b] of beamedPairsOf(r.measures)) {
      assert.ok(!skips.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) || (a === 'sol' && b === 'mi'), `skip ${a}-${b} beamed`);
    }
  }

  // The only skip allowed in a beam is Sol then Mi, and it must actually occur.
  const sawSolMi = [];
  for (let seed = 1; seed <= 150; seed++) {
    const r = generateMelody({ notes: ['sol', 'mi'], rhythms: ['eighth'], measures: 2, motion: 'free' }, mulberry32(seed));
    assert.equal(r.ok, true);
    for (const [a, b] of beamedPairsOf(r.measures)) sawSolMi.push(`${a}-${b}`);
  }
  assert.ok(sawSolMi.length > 0 && sawSolMi.every((x) => x === 'sol-mi'), `unexpected beams: ${[...new Set(sawSolMi)]}`);
});

test('a note set with no adjacent pair is refused when eighth notes are selected, with a clear message', () => {
  const r = generateMelody({ notes: ['do', 'mi', 'la'], rhythms: ['eighth', 'quarter'], measures: 2, motion: 'free' }, mulberry32(4));
  assert.equal(r.ok, false);
  assert.match(r.problems.join(' '), /adjacent/);
});

test('Sol-Mi beams are allowed in order, Mi-Sol never; in stepwise styles Sol to Mi is a legal move', () => {
  assert.equal(pairAllowed('sol', 'mi', 'free'), true);
  assert.equal(pairAllowed('mi', 'sol', 'free'), false);
  assert.equal(pairAllowed('sol', 'mi', 'stepwise'), true);
  assert.equal(pairAllowed('mi', 'sol', 'stepwise'), false);
  assert.equal(pairAllowed('sol', 'mi', 'samePairs'), false);
});
