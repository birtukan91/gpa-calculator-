'use client';

import { useRef, useState } from 'react';

const LETTERS = {
  'A+': [98, 4.0], A: [95, 4.0], 'A-': [91, 3.7],
  'B+': [88, 3.3], B: [85, 3.0], 'B-': [81, 2.7],
  'C+': [78, 2.3], C: [75, 2.0], 'C-': [71, 1.7],
  'D+': [68, 1.3], D: [65, 1.0], 'D-': [61, 0.7],
  F: [50, 0],
};

const SCALE = [
  ['F', 0, 60, 'bg-red-200 text-red-800'],
  ['D', 60, 70, 'bg-orange-200 text-orange-800'],
  ['C', 70, 80, 'bg-yellow-200 text-yellow-800'],
  ['B', 80, 90, 'bg-lime-200 text-lime-800'],
  ['A', 90, 100, 'bg-emerald-200 text-emerald-800'],
];

const TABS = [
  ['grade', 'Grade calculator'],
  ['final', 'Final grade calculator'],
  ['gpa', 'GPA calculator'],
  ['hs', 'High school GPA'],
];

const num = (v) => (v === '' || v == null ? null : Number(v));
const fmt = (n) => String(Math.round(n * 100) / 100);
const nextId = (list) => Math.max(0, ...list.map((x) => x.id)) + 1;
const letterFor = (g) =>
  g >= 90 ? 'A' : g >= 80 ? 'B' : g >= 70 ? 'C' : g >= 60 ? 'D' : 'F';

const newRow = (id) => ({
  id, on: true, name: '', grade: '', letter: '', score: '', max: '', weight: '',
});
const newClass = (id) => ({
  id,
  name: `Class ${id}`,
  mode: 'percent',
  target: '',
  rows: Array.from({ length: 6 }, (_, i) => newRow(i + 1)),
});
const newCourse = (id) => ({ id, name: '', letter: '', credits: '', type: 'regular' });
const newCourses = () => Array.from({ length: 5 }, (_, i) => newCourse(i + 1));

const inputCls =
  'w-full min-w-0 rounded-lg border border-stone-400 bg-white px-3 py-3 text-stone-800 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20';
const panelCls = 'rounded-2xl bg-[#efe8d5] p-4 sm:p-7';
const greenBtn =
  'rounded-lg bg-emerald-700 px-6 py-3 text-white hover:bg-emerald-800';
const greyBtn = 'rounded-lg bg-slate-500 px-6 py-3 text-white hover:bg-slate-600';
const addBtn =
  'mt-3 w-full rounded-lg border border-dashed border-stone-400 bg-white/50 py-3 text-emerald-800 hover:bg-white';

function NumberInput({ value, onChange, label, suffix }) {
  return (
    <div className="relative min-w-0">
      <input
        type="number"
        min="0"
        step="any"
        inputMode="decimal"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} ${suffix ? 'pr-8' : ''}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-stone-500">
          {suffix}
        </span>
      )}
    </div>
  );
}

function LetterSelect({ value, onChange }) {
  return (
    <select
      aria-label="Letter grade"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={inputCls}
    >
      <option value="">-</option>
      {Object.keys(LETTERS).map((l) => (
        <option key={l}>{l}</option>
      ))}
    </select>
  );
}

function Switch({ options, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl border border-stone-400 bg-white p-1">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`rounded-lg px-4 py-2 ${
            value === id ? 'bg-emerald-700 text-white' : 'text-stone-700'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function calcClass({ rows, mode, target }) {
  const items = [];
  for (const r of rows.filter((x) => x.on)) {
    let grade = null;
    if (mode === 'percent') grade = num(r.grade);
    if (mode === 'letters' && r.letter) grade = LETTERS[r.letter][0];
    if (mode === 'points') {
      const score = num(r.score);
      const max = num(r.max);
      if (score === null) continue;
      if (max === null || max <= 0)
        return { error: 'Enter a maximum above 0 for every score.' };
      grade = (score / max) * 100;
    }
    if (grade === null) continue;
    const weight = num(r.weight);
    if (grade < 0 || (weight !== null && weight < 0))
      return { error: 'Grades and weights cannot be negative.' };
    items.push({ grade, weight, max: num(r.max) });
  }

  if (!items.length) return { error: 'Enter at least one grade.' };

  const weighted = items.some((i) => i.weight !== null);
  if (weighted && items.some((i) => i.weight === null))
    return { error: 'Add a weight to every graded row, or leave all weights empty.' };

  const w = (i) => (weighted ? i.weight : mode === 'points' ? i.max : 1);
  const total = items.reduce((s, i) => s + w(i), 0);
  if (total <= 0) return { error: 'Total weight must be above 0.' };
  const sum = items.reduce((s, i) => s + i.grade * w(i), 0);

  let note = '';
  const goal = num(target);
  if (goal !== null) {
    if (!weighted) note = 'Enter weights in % to use the target average.';
    else if (total >= 100) note = 'No weight remains, so the average is already final.';
    else {
      const need = (goal * 100 - sum) / (100 - total);
      note =
        need <= 0
          ? `You have already secured ${fmt(goal)}%.`
          : `You need an average of ${fmt(need)}% on the remaining ${fmt(100 - total)}%` +
            (need > 100 ? ', which is not possible without extra credit.' : '.');
    }
  }
  return { average: sum / total, note };
}

function ResultCard({ result, totalWeight }) {
  const hasAverage = result.average !== undefined;
  const letter = hasAverage ? letterFor(result.average) : '';

  return (
    <aside
      className="rounded-2xl bg-[#efe8d5] p-4 lg:sticky lg:top-6"
      aria-live="polite"
    >
      <h2 className="mb-3 text-lg font-bold">Overall Result</h2>

      <div className="rounded-xl bg-white p-4 text-center">
        <p className="text-sm text-stone-600">Average grade</p>
        <p className="mt-2 text-4xl font-bold text-emerald-800">
          {hasAverage ? `${fmt(result.average)}%` : '–'}
        </p>
        {hasAverage && (
          <p className="mt-3 inline-block rounded-full border border-emerald-700 px-4 py-1 text-sm text-emerald-800">
            Grade: <strong>{letter}</strong> • GPA:{' '}
            <strong>{LETTERS[letter][1].toFixed(1)}</strong>
          </p>
        )}
        {result.error && (
          <p className="mt-3 text-sm text-stone-600">{result.error}</p>
        )}

        <div className="relative mt-9">
          {hasAverage && (
            <span
              className="absolute -top-5 -translate-x-1/2 text-stone-800"
              style={{ left: `${Math.min(100, Math.max(0, result.average))}%` }}
            >
              ▼
            </span>
          )}
          <div className="flex overflow-hidden rounded-lg text-sm font-bold">
            {SCALE.map(([l, from, to, color]) => (
              <div
                key={l}
                style={{ width: `${to - from}%` }}
                className={`border-r-2 border-white py-1 text-center last:border-0 ${color}`}
              >
                {l}
              </div>
            ))}
          </div>
          <div className="relative mt-1 h-5 text-[10px] text-stone-500">
            <span className="absolute left-0">0</span>
            {[60, 70, 80, 90].map((n) => (
              <span
                key={n}
                className="absolute -translate-x-1/2"
                style={{ left: `${n}%` }}
              >
                {n}
              </span>
            ))}
            <span className="absolute right-0">100</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex justify-between border-b border-stone-300 pb-2 text-sm">
        <span>Total weight entered</span>
        <strong>{fmt(totalWeight)}</strong>
      </div>
      {result.note && <p className="mt-3 text-sm">{result.note}</p>}
      <p className="mt-3 text-center text-xs text-stone-500">
        Updates automatically as you type.
      </p>
    </aside>
  );
}

function GradeCalculator() {
  const [classes, setClasses] = useState([newClass(1)]);
  const [activeId, setActiveId] = useState(1);
  const fileRef = useRef(null);

  const cls = classes.find((c) => c.id === activeId) ?? classes[0];
  const update = (patch) =>
    setClasses((all) => all.map((c) => (c.id === cls.id ? { ...c, ...patch } : c)));
  const setRow = (id, patch) =>
    update({ rows: cls.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  const addClass = () => {
    const id = nextId(classes);
    setClasses([...classes, newClass(id)]);
    setActiveId(id);
  };

  const removeClass = () => {
    const left = classes.filter((c) => c.id !== cls.id);
    setClasses(left);
    setActiveId(left[0].id);
  };

  const saveFile = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(classes, null, 2)], { type: 'application/json' })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grades.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const openFile = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const valid =
        Array.isArray(data) &&
        data.length > 0 &&
        data.every((c) => c && Array.isArray(c.rows) && typeof c.name === 'string');
      if (!valid) throw new Error('Invalid file');
      const loaded = data.map((c, i) => ({
        ...newClass(i + 1),
        ...c,
        id: i + 1,
        rows: c.rows.map((r, j) => ({ ...newRow(j + 1), ...r, id: j + 1 })),
      }));
      setClasses(loaded);
      setActiveId(1);
    } catch {
      alert('This is not a valid grades file.');
    }
    input.value = '';
  };

  const result = calcClass(cls);
  const totalWeight = cls.rows
    .filter((r) => r.on)
    .reduce((sum, r) => sum + (num(r.weight) ?? 0), 0);
  const allOn = cls.rows.every((r) => r.on);
  const cols =
    cls.mode === 'points'
      ? 'grid-cols-[20px_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_20px]'
      : 'grid-cols-[20px_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_20px]';

  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          {classes.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveId(c.id)}
              className={`rounded-t-xl px-4 py-3 font-semibold ${
                c.id === cls.id ? 'bg-[#efe8d5]' : 'bg-stone-100 text-stone-500'
              }`}
            >
              {c.name}
            </button>
          ))}
          <button
            type="button"
            aria-label="Add class"
            onClick={addClass}
            className="mb-1 rounded-lg border border-dashed border-stone-400 px-4 py-2 text-xl text-emerald-800"
          >
            +
          </button>
        </div>
        <div className="flex gap-3 pb-3 text-sm text-emerald-800">
          <button type="button" onClick={() => fileRef.current?.click()}>Open</button>
          <button type="button" onClick={saveFile}>Save</button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={openFile}
            className="hidden"
          />
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 rounded-2xl rounded-tl-none bg-[#efe8d5] p-4 sm:p-5">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Switch
              options={[['percent', 'Percent'], ['letters', 'Letters'], ['points', 'Points']]}
              value={cls.mode}
              onChange={(mode) => update({ mode })}
            />
            {classes.length > 1 && (
              <button type="button" onClick={removeClass} className="text-sm text-red-700">
                Delete class
              </button>
            )}
          </div>

          <div className={`mb-2 grid ${cols} items-center gap-2 text-sm text-stone-600`}>
            <input
              type="checkbox"
              aria-label="Select all"
              checked={allOn}
              onChange={() => update({ rows: cls.rows.map((r) => ({ ...r, on: !allOn })) })}
              className="h-5 w-5 accent-emerald-700"
            />
            <span>Assignment</span>
            {cls.mode === 'points' ? (
              <>
                <span>Score</span>
                <span>Max</span>
              </>
            ) : (
              <span>Grade</span>
            )}
            <span>Weight</span>
            <span />
          </div>

          <div className="space-y-2">
            {cls.rows.map((r, i) => (
              <div
                key={r.id}
                className={`grid ${cols} items-center gap-2 ${r.on ? '' : 'opacity-50'}`}
              >
                <input
                  type="checkbox"
                  aria-label={`Include row ${i + 1}`}
                  checked={r.on}
                  onChange={() => setRow(r.id, { on: !r.on })}
                  className="h-5 w-5 accent-emerald-700"
                />
                <input
                  aria-label="Assignment name"
                  value={r.name}
                  placeholder={`Assignment ${i + 1}`}
                  onChange={(e) => setRow(r.id, { name: e.target.value })}
                  className={inputCls}
                />
                {cls.mode === 'percent' && (
                  <NumberInput
                    label="Grade"
                    suffix="%"
                    value={r.grade}
                    onChange={(grade) => setRow(r.id, { grade })}
                  />
                )}
                {cls.mode === 'letters' && (
                  <LetterSelect
                    value={r.letter}
                    onChange={(letter) => setRow(r.id, { letter })}
                  />
                )}
                {cls.mode === 'points' && (
                  <>
                    <NumberInput
                      label="Score"
                      value={r.score}
                      onChange={(score) => setRow(r.id, { score })}
                    />
                    <NumberInput
                      label="Maximum score"
                      value={r.max}
                      onChange={(max) => setRow(r.id, { max })}
                    />
                  </>
                )}
                <NumberInput
                  label="Weight"
                  value={r.weight}
                  onChange={(weight) => setRow(r.id, { weight })}
                />
                <button
                  type="button"
                  aria-label="Delete row"
                  disabled={cls.rows.length === 1}
                  onClick={() => update({ rows: cls.rows.filter((x) => x.id !== r.id) })}
                  className="text-stone-500 hover:text-red-700 disabled:opacity-30"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => update({ rows: [...cls.rows, newRow(nextId(cls.rows))] })}
            className={addBtn}
          >
            + Add grade
          </button>
          <p className="mt-2 text-sm text-stone-600">
            {cls.mode === 'points'
              ? 'Leave all weights empty to use total score ÷ total maximum.'
              : 'Weights can be percents, credits or points. Leave all weights empty for a simple average.'}
          </p>

          <div className="my-5 flex flex-wrap items-center gap-3 border-t border-stone-300 pt-5">
            <span>
              Target average <em>(optional, for weights in %)</em>
            </span>
            <div className="w-32">
              <NumberInput
                label="Target average"
                suffix="%"
                value={cls.target}
                onChange={(target) => update({ target })}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => update({ ...newClass(cls.id), name: cls.name, mode: cls.mode })}
            className={greyBtn}
          >
            × Reset
          </button>
        </div>

        <ResultCard result={result} totalWeight={totalWeight} />
      </div>
    </section>
  );
}

function calcFinal({ mode, current, target, weight }) {
  const c = num(current);
  const t = num(target);
  const w = num(weight);
  if (t === null || w === null || (c === null && w !== 100))
    return { error: 'Fill in all three fields.' };
  if (w <= 0 || w > 100)
    return { error: 'Final exam weight must be above 0 and at most 100.' };
  if ((c ?? 0) < 0 || t < 0) return { error: 'Grades cannot be negative.' };

  const before = 100 - w;
  if (mode === 'points' && (c ?? 0) > before)
    return {
      error: `Only ${fmt(before)} points were available before the final. If ${fmt(c)} is your average, choose "Average %".`,
    };

  const earned = mode === 'points' ? c ?? 0 : ((c ?? 0) * before) / 100;
  const points = t - earned;
  return { need: (points / w) * 100, points, earned, before, w, t };
}

function FinalCalculator() {
  const [mode, setMode] = useState('points');
  const [data, setData] = useState({ current: '', target: '', weight: '' });

  const r = calcFinal({ mode, ...data });
  const incomplete =
    data.target === '' ||
    data.weight === '' ||
    (data.current === '' && num(data.weight) !== 100);

  const fields = [
    [
      'current',
      mode === 'points' ? 'Points Earned So Far' : 'Current Average (%)',
      mode === 'points' ? 'e.g. 40' : 'e.g. 82',
    ],
    ['target', 'Target Grade (%)', 'e.g. 65'],
    ['weight', 'Final Exam Weight (%)', 'e.g. 40'],
  ];

  const color = r.error
    ? ''
    : r.need > 100
    ? 'text-rose-500'
    : r.need <= 0
    ? 'text-emerald-500'
    : 'text-indigo-600';

  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="mb-2 text-xl font-bold text-slate-800">
        Final Exam Target Score
      </h2>
      <p className="mb-6 text-sm text-slate-500">
        Find out what score you need on your final exam to achieve your desired
        target grade.
      </p>

      <div className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1">
        {[
          ['points', 'Points earned'],
          ['average', 'Average %'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${
              mode === id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {fields.map(([key, label, placeholder]) => (
          <label key={key} className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">
              {label}
            </span>
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder={placeholder}
              value={data[key]}
              onChange={(e) => setData({ ...data, [key]: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </label>
        ))}
      </div>

      <div
        className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-5 text-center"
        aria-live="polite"
      >
        {incomplete ? (
          <p className="py-3 text-sm text-slate-400">
            Enter all values above to see your required final exam score.
          </p>
        ) : r.error ? (
          <p className="py-3 text-sm text-rose-600">{r.error}</p>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Score Needed on Final Exam
            </p>
            <p className={`mt-2 text-4xl font-black ${color}`}>
              {fmt(Math.max(0, r.points))} / {fmt(r.w)}
            </p>
            <p className={`mt-1 text-lg font-semibold ${color}`}>
              {fmt(Math.max(0, r.need))}%
            </p>
            <p className="mt-2 text-sm text-slate-500">
              {r.need <= 0
                ? 'You have already secured your target grade!'
                : r.need > 100
                ? `Not reachable without extra credit. Your highest possible grade is ${fmt(r.earned + r.w)}%.`
                : `Score at least ${fmt(r.points)} out of ${fmt(r.w)} to reach ${fmt(r.t)}%.`}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function calcGpa(rows) {
  const used = rows.filter((r) => r.letter);
  if (!used.length) return { error: 'Choose at least one grade.' };
  const hasCredits = used.some((r) => num(r.credits) !== null);
  if (hasCredits && used.some((r) => !(num(r.credits) > 0)))
    return { error: 'Enter credits above 0 for every course, or leave all empty.' };

  let total = 0;
  let plain = 0;
  let weighted = 0;
  for (const r of used) {
    const credits = hasCredits ? num(r.credits) : 1;
    const gp = LETTERS[r.letter][1];
    const bonus =
      r.letter === 'F' ? 0 : r.type === 'ap' ? 1 : r.type === 'honors' ? 0.5 : 0;
    total += credits;
    plain += gp * credits;
    weighted += (gp + bonus) * credits;
  }
  return { plain: plain / total, weighted: weighted / total };
}

function GpaCalculator({ highSchool = false }) {
  const [rows, setRows] = useState(newCourses);
  const [shown, setShown] = useState(false);
  const setRow = (id, patch) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const r = shown ? calcGpa(rows) : null;
  const ok = r && !r.error;
  const cols = highSchool
    ? 'grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_20px]'
    : 'grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_20px]';

  return (
    <section>
      <h2 className="mb-4 text-3xl">
        {highSchool ? 'High school GPA calculator' : 'GPA calculator'}
      </h2>
      <div className={panelCls}>
        <div className={`mb-2 grid ${cols} gap-2 text-sm text-stone-600`}>
          <span>Course</span>
          <span>Grade</span>
          <span>Credits</span>
          {highSchool && <span>Type</span>}
          <span />
        </div>

        <div className="space-y-2">
          {rows.map((row, i) => (
            <div key={row.id} className={`grid ${cols} items-center gap-2`}>
              <input
                aria-label="Course name"
                value={row.name}
                placeholder={`Course ${i + 1}`}
                onChange={(e) => setRow(row.id, { name: e.target.value })}
                className={inputCls}
              />
              <LetterSelect
                value={row.letter}
                onChange={(letter) => setRow(row.id, { letter })}
              />
              <NumberInput
                label="Credits"
                value={row.credits}
                onChange={(credits) => setRow(row.id, { credits })}
              />
              {highSchool && (
                <select
                  aria-label="Course type"
                  value={row.type}
                  onChange={(e) => setRow(row.id, { type: e.target.value })}
                  className={inputCls}
                >
                  <option value="regular">Regular</option>
                  <option value="honors">Honors</option>
                  <option value="ap">AP / IB</option>
                </select>
              )}
              <button
                type="button"
                aria-label="Delete course"
                disabled={rows.length === 1}
                onClick={() => setRows(rows.filter((x) => x.id !== row.id))}
                className="text-stone-500 hover:text-red-700 disabled:opacity-30"
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setRows([...rows, newCourse(nextId(rows))])}
          className={addBtn}
        >
          + Add course
        </button>
        <p className="mt-2 text-sm text-stone-600">
          Leave all credits empty to count every course equally.
          {highSchool && ' Weighted GPA adds 0.5 for Honors and 1.0 for AP / IB.'}
        </p>

        <div className="mt-5 flex gap-3">
          <button type="button" onClick={() => setShown(true)} className={greenBtn}>
            = Calculate
          </button>
          <button
            type="button"
            onClick={() => {
              setRows(newCourses());
              setShown(false);
            }}
            className={greyBtn}
          >
            × Reset
          </button>
        </div>

        <div className="mt-6 rounded-xl bg-white p-5" aria-live="polite">
          {r?.error && <p className="mb-2 text-red-700">{r.error}</p>}
          <div className="flex flex-wrap gap-10">
            <div>
              <p className="text-stone-600">{highSchool ? 'Unweighted GPA' : 'GPA'}</p>
              <p className="text-4xl font-bold text-emerald-800">
                {ok ? r.plain.toFixed(2) : '–'}
              </p>
            </div>
            {highSchool && (
              <div>
                <p className="text-stone-600">Weighted GPA</p>
                <p className="text-4xl font-bold text-emerald-800">
                  {ok ? r.weighted.toFixed(2) : '–'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [tab, setTab] = useState('grade');

  return (
    <main className="min-h-screen bg-white px-3 py-8 text-stone-800 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-4xl">Grade Calculator</h1>
        <nav className="mb-7 flex flex-wrap gap-2">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-full border px-5 py-3 ${
                tab === id
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-stone-300 text-emerald-800 hover:bg-stone-50'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className={tab === 'grade' ? '' : 'hidden'}>
          <GradeCalculator />
        </div>
        <div className={tab === 'final' ? '' : 'hidden'}>
          <FinalCalculator />
        </div>
        <div className={tab === 'gpa' ? '' : 'hidden'}>
          <GpaCalculator />
        </div>
        <div className={tab === 'hs' ? '' : 'hidden'}>
          <GpaCalculator highSchool />
        </div>
      </div>
    </main>
  );
}