import React, { useState, useEffect, useRef, useCallback } from 'react';
import Settings from './Settings.jsx';
import Staff from './Staff.jsx';
import {
  SOLFEGE, RHYTHMS, BPM_DEFAULT,
  validateSettings, generateFreshMelody, melodyEvents, styleMotion,
  isTwoLineSelectionValid, isStepwiseDoReMi, TWO_LINE_NOTES,
  isTwoLineMode, isNotesOnlyMode, fallbackMode,
} from './music.js';
import { playMelody } from './audio.js';

const RHYTHM_KEYS = Object.keys(RHYTHMS);

const MODE_NAMES = {
  standard: 'Five-line staff',
  standardNotesOnly: 'Five-line staff, notes only',
  twoLine: 'Standard two-line staff',
  colorTwo: 'Color-coded two-line staff',
  twoLineNotesOnly: 'Standard two-line staff, notes only',
  colorTwoNotesOnly: 'Color-coded two-line staff, notes only',
};

export default function App() {
  const [notes, setNotes] = useState(['do', 're', 'mi']);
  const [rhythms, setRhythms] = useState(['quarter', 'eighth', 'quarterRest', 'half']);
  const [measures, setMeasures] = useState(2);
  const [mode, setMode] = useState('standard');
  const [style, setStyle] = useState('standard'); // melody style: standard, samePairs, or stepwise
  const [bpm, setBpm] = useState(BPM_DEFAULT);
  const [showSolfege, setShowSolfege] = useState(true);

  const [melody, setMelody] = useState(null); // array of measures, kept even when a staff can't show it
  const [message, setMessage] = useState('');
  const [playing, setPlaying] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const playerRef = useRef(null);
  const firstBpmRender = useRef(true);

  // ----- Validation and staff compatibility -----
  const problems = validateSettings({ notes, rhythms });
  // Two-line options depend only on the note selection (Re plus Do and/or Mi).
  // They are never locked by the current melody: if that melody can't be shown on a two-line
  // staff, the staff area offers a new Do-Re-Mi melody, and the melody itself is kept.
  const selectionTwoLineOK = isTwoLineSelectionValid(notes);
  const effectiveMode = isTwoLineMode(mode) && !selectionTwoLineOK ? fallbackMode(mode) : mode;
  const modeFallback = effectiveMode !== mode;
  // Same-pitch eighth pairs need repeated notes, which two-line melodies never allow.
  const pairsOnTwoLine = isTwoLineMode(effectiveMode) && (style === 'samePairs' || style === 'combined');
  const melodyFitsTwoLine = melody ? isStepwiseDoReMi(melody) : true;
  const needsTwoLineMelody = isTwoLineMode(effectiveMode) && melody !== null && !melodyFitsTwoLine;
  const melodyHasOtherNotes = melody
    ? melody.flat().some((t) => t.kind === 'note' && !TWO_LINE_NOTES.includes(t.solfege))
    : false;

  // ----- Playback -----
  const stopPlayback = useCallback(() => {
    if (playerRef.current) {
      playerRef.current.stop();
      playerRef.current = null;
    }
    setPlaying(false);
    setActiveIndex(-1);
  }, []);

  const startPlayback = useCallback(() => {
    if (!melody) {
      setMessage('Press GENERATE NEW MELODY first, then press PLAY MELODY.');
      return;
    }
    const events = melodyEvents(melody);
    playerRef.current = playMelody({
      events,
      bpm,
      onIndex: (i) => setActiveIndex(i),
      onEnd: () => {
        playerRef.current = null;
        setPlaying(false);
      },
    });
    setPlaying(true);
  }, [melody, bpm]);

  // Changing the tempo while playing restarts the melody at the new speed (the notes stay the same).
  useEffect(() => {
    if (firstBpmRender.current) {
      firstBpmRender.current = false;
      return;
    }
    if (playerRef.current) {
      stopPlayback();
      startPlayback();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm]);

  useEffect(() => () => playerRef.current?.stop(), []);

  // ----- Generation and staff switching -----
  const handleGenerate = () => {
    stopPlayback();
    // Two-line displays get a melody that uses only Do, Re, and Mi and moves by step.
    // Two-line staffs always use the two-line rule. Otherwise the chosen melody style decides.
    const motion = isTwoLineMode(effectiveMode) ? 'twoLine' : styleMotion(style);
    const result = generateFreshMelody({ notes, rhythms, measures, motion }, melody);
    if (!result.ok) {
      setMessage(result.problems.join(' '));
      return;
    }
    setMelody(result.measures);
    setMessage('');
  };

  const handleStartOver = () => {
    stopPlayback();
    setMelody(null);
    setMessage('');
  };

  const setMode_ = (m) => {
    if (isTwoLineMode(m) && !selectionTwoLineOK) {
      setMessage('The two-line staffs need Re plus Do and/or Mi selected, because every step moves through Re.');
      return;
    }
    setMessage('');
    setMode(m);
  };

  // ----- Settings handlers -----
  const toggleNote = (n) =>
    setNotes((prev) => {
      const set = new Set(prev);
      set.has(n) ? set.delete(n) : set.add(n);
      return SOLFEGE.filter((s) => set.has(s));
    });

  const toggleRhythm = (r) =>
    setRhythms((prev) => {
      const set = new Set(prev);
      set.has(r) ? set.delete(r) : set.add(r);
      return RHYTHM_KEYS.filter((k) => set.has(k));
    });

  const generateDisabled = problems.length > 0 || pairsOnTwoLine;
  const toggleSolfege = () => setShowSolfege((v) => !v);

  const notice = message || (pairsOnTwoLine
    ? 'Same-pitch eighth-note styles need a five-line staff, because two-line melodies cannot repeat a note. Switch to a five-line staff, or choose another melody style.'
    : modeFallback
      ? `The ${MODE_NAMES[mode].toLowerCase()} needs Re plus Do and/or Mi selected. Showing the five-line staff instead.`
      : '');

  return (
    <div className="app">
      <header className="site-header">
        <h1>Solfege Melody Randomizer</h1>
        <p className="subtitle">Create, explore, and read melodies!</p>
      </header>

      <div className="layout">
        <Settings
          notes={notes}
          onSetNotes={setNotes}
          onToggleNote={toggleNote}
          rhythms={rhythms}
          onToggleRhythm={toggleRhythm}
          measures={measures}
          onSetMeasures={setMeasures}
          mode={mode}
          onSetMode={setMode_}
          style={style}
          onSetStyle={setStyle}
          twoLineOK={selectionTwoLineOK}
          bpm={bpm}
          onSetBpm={setBpm}
          problems={problems}
        />

        <main className="main-col">
          <section className="staff-card print-area">
            <h2 className="print-title">Solfege Melody Randomizer</h2>
            {needsTwoLineMelody ? (
              <div className="empty-state fit-prompt">
                <p className="fit-title">
                  {melodyHasOtherNotes
                    ? 'The current melody uses Fa, Sol, or La, which the two-line staff cannot show.'
                    : 'The current melody has leaps or repeated notes, which the two-line staff cannot show (every step goes through Re).'}
                </p>
                <p>Your melody is kept. Switch to a five-line staff to see it, or make a new one for the two-line staff.</p>
                <button type="button" className="btn btn-newtwo" onClick={handleGenerate} disabled={pairsOnTwoLine}>
                  GENERATE NEW DO-RE-MI MELODY
                </button>
              </div>
            ) : melody ? (
              <Staff
                measures={melody}
                mode={effectiveMode}
                showSolfege={showSolfege}
                activeIndex={activeIndex}
              />
            ) : (
              <div className="empty-state">
                <p>Press <strong>GENERATE NEW MELODY</strong> to create a melody!</p>
              </div>
            )}
          </section>

          {notice && <div className="notice" role="status">{notice}</div>}

          <section className="controls" aria-label="Playback and actions">
            <button
              type="button"
              className="btn-generate"
              onClick={handleGenerate}
              disabled={generateDisabled}
            >
              GENERATE NEW MELODY
            </button>
            <button type="button" className="btn-startover" onClick={handleStartOver} disabled={!melody}>
              START OVER (discard this melody)
            </button>
            <div className="control-row">
              <button
                type="button"
                className={`btn ${playing ? 'btn-disabled' : 'btn-play'}`}
                onClick={startPlayback}
                disabled={playing || !melody}
              >
                PLAY MELODY
              </button>
              <button type="button" className="btn btn-stop" onClick={stopPlayback} disabled={!playing}>
                STOP
              </button>
              <button
                type="button"
                className={`btn btn-toggle ${showSolfege ? 'on' : ''}`}
                onClick={toggleSolfege}
                aria-pressed={showSolfege}
                disabled={isNotesOnlyMode(effectiveMode)}
                title={isNotesOnlyMode(effectiveMode) ? 'Notes-only display never shows solfege labels' : ''}
              >
                {showSolfege ? 'HIDE SOLFEGE' : 'SHOW SOLFEGE'}
              </button>
              <button type="button" className="btn btn-print" onClick={() => window.print()} disabled={!melody}>
                PRINT MELODY
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
