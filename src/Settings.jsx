import React from 'react';
import {
  SOLFEGE, SOLFEGE_LABEL, RHYTHMS, MEASURE_OPTIONS, BPM_MIN, BPM_MAX, MELODY_STYLES,
} from './music.js';

const RHYTHM_KEYS = Object.keys(RHYTHMS);

const QUICK_SETS = [
  { label: 'Do-Re-Mi', notes: ['do', 're', 'mi'] },
  { label: 'Do-Re-Mi-Sol', notes: ['do', 're', 'mi', 'sol'] },
  { label: 'Do-Re-Mi-Fa-Sol', notes: ['do', 're', 'mi', 'fa', 'sol'] },
  { label: 'Do-Re-Mi-Fa-Sol-La', notes: ['do', 're', 'mi', 'fa', 'sol', 'la'] },
  { label: 'Select All', notes: SOLFEGE },
  { label: 'Clear All', notes: [] },
];

const MODE_GROUPS = [
  {
    heading: 'Five-line staff (all notes)',
    options: [
      { key: 'standard', label: 'Five-Line Staff with Solfege', needsDoReMi: false },
      { key: 'standardNotesOnly', label: 'Five-Line Staff \u2013 Notes Only', needsDoReMi: false },
    ],
  },
  {
    heading: 'Two-line solfege staff (Do, Re, Mi only)',
    options: [
      { key: 'twoLine', label: 'Standard Two-Line Staff', needsDoReMi: true },
      { key: 'colorTwo', label: 'Color-Coded Two-Line Staff', needsDoReMi: true },
      { key: 'twoLineNotesOnly', label: 'Standard Two-Line \u2013 Notes Only', needsDoReMi: true },
      { key: 'colorTwoNotesOnly', label: 'Color-Coded Two-Line \u2013 Notes Only', needsDoReMi: true },
    ],
  },
];

export default function Settings({
  notes, onSetNotes, onToggleNote,
  rhythms, onToggleRhythm,
  measures, onSetMeasures,
  mode, onSetMode, twoLineOK,
  style, onSetStyle,
  bpm, onSetBpm,
  problems,
}) {
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

  return (
    <aside className="settings" aria-label="Melody settings">
      <h2 className="panel-title">Melody Settings</h2>

      <section className="group">
        <h3>1. Choose Your Solfege Notes</h3>
        <div className="note-grid">
          {SOLFEGE.map((s) => (
            <label key={s} className={`check-tile note-${s} ${notes.includes(s) ? 'on' : ''}`}>
              <input type="checkbox" checked={notes.includes(s)} onChange={() => onToggleNote(s)} />
              <span>{SOLFEGE_LABEL[s]}</span>
            </label>
          ))}
        </div>
        <div className="quick-buttons">
          {QUICK_SETS.map((q) => (
            <button
              key={q.label}
              type="button"
              className={`chip ${sameSet(notes, q.notes) ? 'active' : ''}`}
              onClick={() => onSetNotes(q.notes)}
            >
              {q.label}
            </button>
          ))}
        </div>
      </section>

      <section className="group">
        <h3>2. Choose Your Rhythm</h3>
        <div className="rhythm-grid">
          {RHYTHM_KEYS.map((r) => (
            <label key={r} className={`check-tile ${rhythms.includes(r) ? 'on' : ''}`}>
              <input type="checkbox" checked={rhythms.includes(r)} onChange={() => onToggleRhythm(r)} />
              <span>{RHYTHMS[r].label}s</span>
            </label>
          ))}
        </div>
      </section>

      <section className="group">
        <h3>3. Melody Length</h3>
        <div className="measure-grid">
          {MEASURE_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              className={`measure-btn ${measures === m ? 'active' : ''} ${m === 1 ? 'one' : ''}`}
              onClick={() => onSetMeasures(m)}
            >
              <span className="measure-num">{m}</span>
              <span className="measure-label">{m === 1 ? 'measure' : 'measures'}</span>
              <span className="measure-beats">{m * 4} beats</span>
            </button>
          ))}
        </div>
      </section>

      <section className="group">
        <h3>4. Melody Style</h3>
        <div className="mode-list">
          {MELODY_STYLES.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={`mode-btn ${style === opt.key ? 'active' : ''}`}
              onClick={() => onSetStyle(opt.key)}
              aria-pressed={style === opt.key}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="style-note">Applies the next time you press GENERATE. Changing the style or staff never changes the current melody.</p>
      </section>

      <section className="group">
        <h3>5. Staff Display</h3>
        {MODE_GROUPS.map((group) => (
          <div className="mode-group" key={group.heading}>
            <p className="mode-heading">{group.heading}</p>
            <div className="mode-list">
              {group.options.map((opt) => {
                const disabled = opt.needsDoReMi && !twoLineOK;
                const isColor = opt.key.startsWith('colorTwo');
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={disabled}
                    className={`mode-btn ${mode === opt.key ? 'active' : ''} ${isColor ? 'is-color' : ''}`}
                    onClick={() => onSetMode(opt.key)}
                    aria-pressed={mode === opt.key}
                    title={disabled ? 'Needs Re plus Do and/or Mi selected, and a melody that moves by step (Do-Re-Mi only)' : ''}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="group">
        <h3>6. Tempo</h3>
        <div className="tempo-row">
          <input
            type="range"
            min={BPM_MIN}
            max={BPM_MAX}
            step={1}
            value={bpm}
            onChange={(e) => onSetBpm(Number(e.target.value))}
            aria-label="Tempo in beats per minute"
          />
          <span className="bpm-value">{bpm} BPM</span>
        </div>
      </section>

      {problems.length > 0 && (
        <div className="warn-box" role="alert">
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
    </aside>
  );
}
