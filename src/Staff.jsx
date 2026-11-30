// SVG renderer for the five-line staff and the two-line solfege staffs.
// Coordinates: one viewBox row per system of measures; everything scales with the container.
import React from 'react';
import {
  SOLFEGE_INFO, SOLFEGE_LABEL, UNITS_PER_MEASURE, isTwoLineMode, isNotesOnlyMode, isColorMode,
} from './music.js';

const W = 1000;          // viewBox width
const LEFT = 128;        // left margin reserved for clef and time signature
const RIGHT_PAD = 12;
// Two measures per system keeps eighth-note solfege labels from colliding.
// A single measure gets the full width.
const PER_ROW = 2;
const TOP = 56;          // room above the staff for measure numbers and upward stems
const ROW_H = 210;       // height of one system
const PAD_X = 26;        // padding inside each measure
const LABEL_DY = 62;     // solfege label distance below the bottom line

// s = distance between adjacent staff lines.
// middle = index in "half-space" units of the staff's middle line (E4 = 0 on the standard staff).
const GEOM = {
  standard: { lines: 5, s: 18, headRx: 10.5, headRy: 7.5, stemLen: 54, middle: 4, labelSize: 20, clef: true, timeSize: null },
  // Two-line staff: one gap between the lines (s). Positions are in half-space steps:
  // Do = 0 (bottom line), Re = 1 (middle of the space), Mi = 2 (top line).
  twoLine: { lines: 2, s: 40, headRx: 14, headRy: 10, stemLen: 52, middle: 1, labelSize: 22, clef: false, timeSize: 28 },
};


const COLORS = {
  do: { fill: '#E53935', stroke: '#7F1D1D' },
  re: { fill: '#FB8C00', stroke: '#7C3F00' },
  mi: { fill: '#FDD835', stroke: '#6B5300' },
};

// Vertical position in half-space steps above the bottom line.
function posOf(solfege, mode) {
  return !isTwoLineMode(mode)
    ? SOLFEGE_INFO[solfege].staffStep    // E4=0 ... E5=7
    : SOLFEGE_INFO[solfege].scaleIndex;  // two-line: Do=0 (bottom line), Re=1 (middle space), Mi=2 (top line)
}

// Quarter-rest outline on a 200-unit box (see the reference image). Filled, not stroked.
const QUARTER_REST_PATH =
  'M 80 10 L 124 62 L 96 88 Q 124 104 130 124 Q 136 150 116 166 Q 104 178 102 188 Q 98 196 88 192 Q 80 188 84 178 Q 90 166 100 156 Q 110 144 100 128 Q 92 116 78 104 Z';

export default function Staff({ measures, mode, showSolfege, activeIndex }) {
  const g = GEOM[isTwoLineMode(mode) ? 'twoLine' : 'standard'];
  const colored = isColorMode(mode);
  // Notes Only hides every written solfege label, whatever the solfege toggle says.
  const labelsOn = showSolfege && !isNotesOnlyMode(mode);
  // Stem direction follows the solfege name, in every display mode. Do, Re, and Mi always point up.
  // Sol and La always point down. Fa is not covered by the rule; it points down, so Fa, Sol, and La share one direction.
  const stemUpFor = (solfege) => ['do', 're', 'mi'].includes(solfege);
  const staffH = (g.lines - 1) * g.s;
  const perRow = measures.length === 1 ? 1 : PER_ROW;
  const rowCount = Math.ceil(measures.length / perRow);
  const mW = (W - LEFT - RIGHT_PAD) / perRow;
  const viewH = rowCount * ROW_H;
  const showNumbers = measures.length > 1;

  const yOf = (yb, pos) => yb - (pos * g.s) / 2;
  const ink = '#1b1b1b';
  // Rests are never colored; they are simply drawn in ink.
  const els = [];
  let globalIdx = 0;

  for (let r = 0; r < rowCount; r++) {
    const rowTop = r * ROW_H;
    const yb = rowTop + TOP + staffH; // y of the bottom staff line
    const rowMeasures = measures.slice(r * perRow, r * perRow + perRow);
    const rowEnd = LEFT + rowMeasures.length * mW;
    const isLastRow = r === rowCount - 1;

    // Staff lines
    for (let k = 0; k < g.lines; k++) {
      els.push(
        <line key={`l${r}-${k}`} x1={8} x2={rowEnd} y1={yb - k * g.s} y2={yb - k * g.s}
          stroke={colored ? '#3a3a3a' : ink} strokeWidth={2} />
      );
    }

    // Clef (standard staff only) and 4/4 time signature
    if (g.clef) {
      els.push(
        <text key={`clef${r}`} x={12} y={yb - g.s} fontSize={g.s * 4.2} fill={ink}
          fontFamily="'Noto Music','Segoe UI Symbol','Apple Symbols','Times New Roman',serif"
          aria-hidden="true">{'\u{1D11E}'}</text>
      );
    }
    const timeX = g.clef ? 104 : 60;
    const tsSize = g.timeSize ?? staffH * 0.45;
    els.push(
      <text key={`ts-top${r}`} x={timeX} y={yb - staffH * 0.75} fontSize={tsSize} fontWeight={700}
        textAnchor="middle" dominantBaseline="central" fill={ink} fontFamily="Georgia, serif">4</text>,
      <text key={`ts-bot${r}`} x={timeX} y={yb - staffH * 0.25} fontSize={tsSize} fontWeight={700}
        textAnchor="middle" dominantBaseline="central" fill={ink} fontFamily="Georgia, serif">4</text>
    );

    // Bar lines at the start of each measure, and at the end of the row
    rowMeasures.forEach((_, j) => {
      const x0 = LEFT + j * mW;
      els.push(<line key={`bs${r}-${j}`} x1={x0} x2={x0} y1={yb} y2={yb - staffH} stroke={ink} strokeWidth={2} />);
    });
    if (isLastRow) {
      els.push(
        <line key={`bf1-${r}`} x1={rowEnd - 8} x2={rowEnd - 8} y1={yb} y2={yb - staffH} stroke={ink} strokeWidth={2} />,
        <line key={`bf2-${r}`} x1={rowEnd - 1} x2={rowEnd - 1} y1={yb} y2={yb - staffH} stroke={ink} strokeWidth={7} />
      );
    } else {
      els.push(<line key={`be${r}`} x1={rowEnd} x2={rowEnd} y1={yb} y2={yb - staffH} stroke={ink} strokeWidth={2} />);
    }

    // Measure numbers
    if (showNumbers) {
      rowMeasures.forEach((_, j) => {
        const x0 = LEFT + j * mW;
        els.push(
          <text key={`mn${r}-${j}`} x={x0 + 6} y={yb - staffH - 14} fontSize={16} fontWeight={700} fill="#555"
            fontFamily="system-ui, sans-serif">{r * perRow + j + 1}</text>
        );
      });
    }

    // Notes and rests
    rowMeasures.forEach((tokens, j) => {
      const mStart = LEFT + j * mW;
      const innerX = mStart + PAD_X;
      const innerW = mW - 2 * PAD_X;
      const xOf = (t) => innerX + ((t.startUnit + t.units / 2) / UNITS_PER_MEASURE) * innerW;
      const measureGlobalStart = globalIdx;

      const renderNote = (t, gi, cx, stemUp, tipY, color, extra) => {
        const y = yOf(yb, posOf(t.solfege, mode));
        const c = colored && color ? color : null;
        const headFill = c ? c.fill : ink;
        const headStroke = c ? c.stroke : ink;
        const hollow = t.rhythm === 'half';
        const stemX = stemUp ? cx + g.headRx - 1 : cx - g.headRx + 1;
        const tip = stemUp ? y - g.stemLen : y + g.stemLen;
        const out = [];
        if (gi === activeIndex) {
          out.push(
            <rect key={`hl${gi}`} x={cx - innerW / 16} y={yb - staffH - 16} width={innerW / 8}
              height={staffH + 90} fill="#FFE066" opacity={0.45} rx={8} />
          );
        }
        out.push(
          <ellipse key={`h${gi}`} cx={cx} cy={y} rx={g.headRx} ry={g.headRy}
            transform={`rotate(-18 ${cx} ${y})`}
            fill={hollow ? '#fff' : headFill} stroke={headStroke} strokeWidth={hollow ? 2.6 : 1.5} />
        );
        out.push(
          <line key={`s${gi}`} x1={stemX} x2={stemX} y1={y} y2={tip} stroke={headStroke} strokeWidth={2.4} />
        );
        if (extra) out.push(...extra(stemX, tip, stemUp));
        if (labelsOn) {
          out.push(
            <text key={`lb${gi}`} x={cx} y={yb + LABEL_DY} fontSize={g.labelSize} fontWeight={700}
              textAnchor="middle" fill={headFill} stroke={colored ? headStroke : 'none'}
              strokeWidth={colored ? 0.8 : 0} paintOrder="stroke" fontFamily="system-ui, sans-serif">
              {SOLFEGE_LABEL[t.solfege]}
            </text>
          );
        }
        return out;
      };

      // An eighth note with its own flag. The flag hangs from the end of the stem on the right.
      const drawFlaggedEighth = (t, gi) => {
        const stemUp = stemUpFor(t.solfege);
        const y = yOf(yb, posOf(t.solfege, mode));
        const tip = stemUp ? y - g.stemLen : y + g.stemLen;
        const color = colored ? COLORS[t.solfege] : null;
        return renderNote(t, gi, xOf(t), stemUp, tip, color, (sx, tipY, up) => {
          const d = up
            ? `M ${sx} ${tipY} Q ${sx + 16} ${tipY + 10} ${sx + 6} ${tipY + 26}`
            : `M ${sx} ${tipY} Q ${sx + 16} ${tipY - 10} ${sx + 6} ${tipY - 26}`;
          const flagColor = colored ? COLORS[t.solfege].stroke : ink;
          return [<path key={`flag${gi}`} d={d} fill="none" stroke={flagColor} strokeWidth={3} />];
        });
      };

      let i = 0;
      while (i < tokens.length) {
        const t = tokens[i];
        const gi = measureGlobalStart + i;

        if (t.kind === 'rest') {
          // Quarter rest, drawn as a filled engraved-style shape (traced from the reference image).
          // The outline is designed on a 200-unit box and scaled to 3 staff spaces (two-line: 1.5).
          // Centered on the middle line (or middle space for two-line staffs).
          const cx = xOf(t);
          const midY = yOf(yb, g.middle);
          const H = g.lines === 2 ? g.s * 1.5 : g.s * 3;
          const k = H / 186; // the glyph spans about 186 units tall
          if (gi === activeIndex) {
            els.push(<rect key={`hl${gi}`} x={cx - innerW / 16} y={yb - staffH - 16} width={innerW / 8}
              height={staffH + 90} fill="#FFE066" opacity={0.45} rx={8} />);
          }
          els.push(
            <path key={`rest${gi}`} fill={ink}
              transform={`translate(${cx - 107 * k} ${midY - 103 * k}) scale(${k})`}
              d={QUARTER_REST_PATH} />
          );
          i++;
          continue;
        }

        if (t.rhythm === 'eighth') {
          // Beam together eighth notes that share the same beat.
          const beat = Math.floor(t.startUnit / 2);
          let j = i;
          while (j + 1 < tokens.length && tokens[j + 1].kind === 'note' && tokens[j + 1].rhythm === 'eighth'
            && Math.floor(tokens[j + 1].startUnit / 2) === beat) j++;
          const group = tokens.slice(i, j + 1);
          const groupPos = group.map((n) => posOf(n.solfege, mode));
          const sameStems = group.every((n) => stemUpFor(n.solfege) === stemUpFor(group[0].solfege));
          // Exception: a beamed Mi-Sol pair (Mi first, then Sol) is beamed with both stems down.
          const miSolPair = group.length === 2 && group[0].solfege === 'mi' && group[1].solfege === 'sol';
          if (group.length >= 2 && (sameStems || miSolPair)) {
            const ups = group.map((n) => (miSolPair ? false : stemUpFor(n.solfege)));
            const xs = group.map((n) => xOf(n));
            const tips = group.map((n, k) => {
              const y = yOf(yb, groupPos[k]);
              return ups[k] ? y - g.stemLen : y + g.stemLen;
            });
            group.forEach((n, k) => {
              const gIdx = measureGlobalStart + i + k;
              const color = colored ? COLORS[n.solfege] : null;
              els.push(...renderNote(n, gIdx, xs[k], ups[k], tips[k], color));
            });
            const beamColor = colored ? COLORS[group[0].solfege].stroke : ink;
            const last = xs.length - 1;
            const sx1 = xs[0] + (ups[0] ? g.headRx - 1 : -g.headRx + 1);
            const sx2 = xs[last] + (ups[last] ? g.headRx - 1 : -g.headRx + 1);
            els.push(
              <line key={`beam${measureGlobalStart + i}`} x1={sx1} x2={sx2} y1={tips[0]} y2={tips[last]}
                stroke={beamColor} strokeWidth={6} />
            );
          } else {
            // A single eighth, or eighths whose stems point different ways (a beam cannot do that).
            group.forEach((n, k) => els.push(...drawFlaggedEighth(n, measureGlobalStart + i + k)));
          }
          i = j + 1;
          continue;
        }

        // Quarter and half notes
        const p = posOf(t.solfege, mode);
        const stemUp = stemUpFor(t.solfege);
        const y = yOf(yb, p);
        const tip = stemUp ? y - g.stemLen : y + g.stemLen;
        const color = colored ? COLORS[t.solfege] : null;
        els.push(...renderNote(t, gi, xOf(t), stemUp, tip, color));
        i++;
      }

      globalIdx += tokens.length;
    });
  }

  return (
    <svg className="staff-svg" viewBox={`0 0 ${W} ${viewH}`} width="100%" role="img"
      aria-label={`Melody with ${measures.length} measure${measures.length > 1 ? 's' : ''} on a ${isTwoLineMode(mode) ? 'two-line solfege staff' : 'five-line staff'}${labelsOn ? '' : ' with no solfege labels'}`}>
      <rect x={0} y={0} width={W} height={viewH} fill="#ffffff" />
      {els}
    </svg>
  );
}

