import type { TFunction } from 'i18next';

import { describeSchedule } from '@/db/describe';
import type { Repo, SessionSummary, TodayDose } from '@/db/repo';
import { addDays, dayKey, startOfDay } from '@/db/schedule';

/**
 * The doctor report. Plain and clinical on purpose: no character, no dialogue, no art.
 * Everything here is data in, text out, so the same report feeds the PDF and the CSV.
 */

export interface ReportOptions {
  days: number;
  meds: boolean;
  mood: boolean;
  prn: boolean;
  water: boolean;
  workouts: boolean;
}

export interface ReportDoseRow { date: string; scheduled: string; status: string; takenAt: string | null }

export interface ReportMed {
  name: string;
  dose: string;
  schedule: string;
  scheduled: number;
  onTime: number;
  late: number;
  skipped: number;
  missed: number;
  rows: ReportDoseRow[];
}

export interface Report {
  from: Date;
  to: Date;
  generatedAt: Date;
  options: ReportOptions;
  meds: ReportMed[];
  prn: { name: string; dose: string; times: string[] }[];
  mood: Record<string, number>;
  water: Record<string, number>;
  workouts: SessionSummary[];
  weights: { value: number; unit: string; measured_at: string }[];
  totals: { scheduled: number; onTime: number; late: number; missed: number; skipped: number; moodAvg: number | null };
}

const doseLabel = (amount: number | null, unit: string | null) =>
  amount != null ? `${amount}${unit ? ` ${unit}` : ''}` : '';

export async function buildReport(repo: Repo, options: ReportOptions, t: TFunction, language: string, now = new Date()): Promise<Report> {
  const to = startOfDay(now);
  const from = addDays(to, -(options.days - 1));
  const end = addDays(to, 1);
  const meds = await repo.listMeds();

  const medRows = new Map<string, ReportMed>();
  if (options.meds) {
    for (const m of meds) {
      if (m.config.kind === 'prn') continue;
      medRows.set(m.medication.id, {
        name: m.medication.name,
        dose: doseLabel(m.medication.dose_amount, m.medication.dose_unit),
        schedule: describeSchedule(m.config, t, m.medication.dose_unit, language),
        scheduled: 0, onTime: 0, late: 0, skipped: 0, missed: 0, rows: [],
      });
    }
    for (let d = from; d < end; d = addDays(d, 1)) {
      const doses: TodayDose[] = await repo.dosesForDay(d);
      for (const dose of doses) {
        const r = medRows.get(dose.medication.id);
        // Doses that haven't happened yet don't count for or against anyone.
        if (!r || dose.state === 'upcoming' || dose.state === 'due') continue;
        r.scheduled += 1;
        if (dose.state === 'taken') r.onTime += 1;
        else if (dose.state === 'late') r.late += 1;
        else if (dose.state === 'skipped') r.skipped += 1;
        else r.missed += 1;
        r.rows.push({ date: dayKey(d), scheduled: dose.time, status: dose.state, takenAt: dose.takenAt });
      }
    }
  }

  const prn: Report['prn'] = [];
  if (options.prn) {
    const logs = await repo.prnLogs(from, end);
    for (const m of meds.filter((x) => x.config.kind === 'prn')) {
      const times = logs.filter((l) => l.medication_id === m.medication.id).map((l) => l.taken_at).sort();
      prn.push({ name: m.medication.name, dose: doseLabel(m.medication.dose_amount, m.medication.dose_unit), times });
    }
  }

  const mood = options.mood ? await repo.moodByDay(from, to) : {};
  const water = options.water ? await repo.waterByDay(from, to) : {};
  const workouts = options.workouts ? await repo.sessionsBetween(from, end) : [];
  const weights = options.workouts
    ? (await repo.bodyMetrics('weight')).filter((w) => new Date(w.measured_at) >= from && new Date(w.measured_at) < end)
    : [];

  const list = [...medRows.values()];
  const sum = (k: 'scheduled' | 'onTime' | 'late' | 'missed' | 'skipped') => list.reduce((a, m) => a + m[k], 0);
  const moods = Object.values(mood);
  return {
    from, to, generatedAt: now, options, meds: list, prn, mood, water, workouts, weights,
    totals: {
      scheduled: sum('scheduled'), onTime: sum('onTime'), late: sum('late'), missed: sum('missed'), skipped: sum('skipped'),
      moodAvg: moods.length ? Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10 : null,
    },
  };
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtDate = (d: Date, lang: string) => d.toLocaleDateString(lang, { month: 'short', day: 'numeric', year: 'numeric' });
const fmtDay = (key: string, lang: string) => new Date(`${key}T12:00:00`).toLocaleDateString(lang, { weekday: 'short', month: 'short', day: 'numeric' });
const fmtTime = (iso: string, lang: string) => new Date(iso).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
const fmtHHMM = (hhmm: string, lang: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
};

export function reportHtml(r: Report, t: TFunction, lang: string, patient: string): string {
  const status = (s: string) => t(`report.status.${s}`);
  const on = pct(r.totals.onTime + r.totals.late, r.totals.scheduled);
  const stat = (value: string, label: string) => `<div class="stat"><div class="v">${esc(value)}</div><div class="l">${esc(label)}</div></div>`;

  const medSections = r.meds.map((m) => {
    const p = pct(m.onTime + m.late, m.scheduled);
    const rows = m.rows.map((x) => `<tr class="${x.status}"><td>${esc(fmtDay(x.date, lang))}</td><td>${esc(fmtHHMM(x.scheduled, lang))}</td><td>${esc(status(x.status))}</td><td>${x.takenAt ? esc(fmtTime(x.takenAt, lang)) : '—'}</td></tr>`).join('');
    return `<section><h2>${esc(m.name)}${m.dose ? ` <span class="sub">${esc(m.dose)}</span>` : ''}</h2>
<p class="sub">${esc(m.schedule)}</p>
<p>${esc(t('report.medLine', { taken: m.onTime + m.late, scheduled: m.scheduled, pct: p ?? '—', late: m.late, missed: m.missed, skipped: m.skipped }))}</p>
${m.rows.length ? `<table><thead><tr><th>${esc(t('report.col.date'))}</th><th>${esc(t('report.col.scheduled'))}</th><th>${esc(t('report.col.status'))}</th><th>${esc(t('report.col.takenAt'))}</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
</section>`;
  }).join('');

  const prnSection = r.options.prn && r.prn.length ? `<section><h2>${esc(t('report.prnTitle'))}</h2>${r.prn.map((p) => `<p><b>${esc(p.name)}</b>${p.dose ? ` (${esc(p.dose)})` : ''}: ${esc(t('report.prnCount', { count: p.times.length }))}</p>${p.times.length ? `<p class="sub">${p.times.map((x) => esc(`${fmtDay(dayKey(new Date(x)), lang)} ${fmtTime(x, lang)}`)).join(' · ')}</p>` : ''}`).join('')}</section>` : '';

  const dayTable = (title: string, data: Record<string, number>, fmt: (v: number) => string) => {
    const keys = Object.keys(data).sort();
    if (!keys.length) return `<section><h2>${esc(title)}</h2><p class="sub">${esc(t('report.noData'))}</p></section>`;
    return `<section><h2>${esc(title)}</h2><table><tbody>${keys.map((k) => `<tr><td>${esc(fmtDay(k, lang))}</td><td>${esc(fmt(data[k]))}</td></tr>`).join('')}</tbody></table></section>`;
  };

  const moodSection = r.options.mood ? dayTable(t('report.moodTitle'), r.mood, (v) => t('report.moodValue', { value: v })) : '';
  const waterSection = r.options.water ? dayTable(t('report.waterTitle'), r.water, (v) => `${v} ml`) : '';
  const workoutSection = r.options.workouts ? `<section><h2>${esc(t('report.workoutTitle'))}</h2>${r.workouts.length
    ? `<table><tbody>${r.workouts.map((w) => `<tr><td>${esc(fmtDay(dayKey(new Date(w.startedAt)), lang))}</td><td>${esc(w.name)}</td><td>${esc(t('report.sets', { count: w.sets }))}</td></tr>`).join('')}</tbody></table>`
    : `<p class="sub">${esc(t('report.noData'))}</p>`}${r.weights.length ? `<p><b>${esc(t('report.weightTitle'))}</b>: ${r.weights.map((w) => esc(`${fmtDay(dayKey(new Date(w.measured_at)), lang)} ${w.value} ${w.unit}`)).join(' · ')}</p>` : ''}</section>` : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(t('report.title'))}</title><style>
body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#111;margin:32px;font-size:12px;line-height:1.4}
h1{font-size:20px;margin:0}h2{font-size:15px;margin:18px 0 2px}.sub{color:#555;font-weight:normal}
.stats{display:flex;gap:12px;margin:16px 0}.stat{border:1px solid #ccc;padding:8px 12px;min-width:110px}.stat .v{font-size:20px;font-weight:bold}.stat .l{color:#555}
table{border-collapse:collapse;width:100%;margin-top:6px}th,td{text-align:left;padding:3px 6px;border-bottom:1px solid #e3e3e3}th{background:#f3f3f3}
tr.missed td{font-weight:bold}section{page-break-inside:auto}footer{margin-top:24px;color:#777;font-size:10px}
</style></head><body>
<h1>${esc(t('report.title'))}</h1>
<p class="sub">${esc(patient)} · ${esc(fmtDate(r.from, lang))} – ${esc(fmtDate(r.to, lang))}</p>
<div class="stats">${r.options.meds ? stat(on == null ? '—' : `${on}%`, t('report.dosesTaken')) + stat(String(r.totals.missed), t('report.missedDoses')) + stat(String(r.totals.late), t('report.lateDoses')) : ''}${r.options.mood ? stat(r.totals.moodAvg == null ? '—' : String(r.totals.moodAvg), t('report.avgMood')) : ''}</div>
${medSections}${prnSection}${moodSection}${waterSection}${workoutSection}
<footer>${esc(t('report.footer', { date: r.generatedAt.toLocaleString(lang) }))}</footer>
</body></html>`;
}

const csvCell = (v: string | number | null) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One flat table: every row is a dated record of some type, which spreadsheets and clinic systems both read easily. */
export function reportCsv(r: Report): string {
  const rows: (string | number | null)[][] = [['type', 'date', 'item', 'dose', 'scheduled_time', 'status', 'taken_at', 'value']];
  for (const m of r.meds) for (const x of m.rows) rows.push(['scheduled_dose', x.date, m.name, m.dose, x.scheduled, x.status, x.takenAt, null]);
  for (const p of r.prn) for (const x of p.times) rows.push(['as_needed_dose', dayKey(new Date(x)), p.name, p.dose, null, 'taken', x, null]);
  for (const [d, v] of Object.entries(r.mood).sort()) rows.push(['mood_1_to_5', d, null, null, null, null, null, v]);
  for (const [d, v] of Object.entries(r.water).sort()) rows.push(['water_ml', d, null, null, null, null, null, v]);
  for (const w of r.workouts) rows.push(['workout', dayKey(new Date(w.startedAt)), w.name, null, null, null, null, w.sets]);
  for (const w of r.weights) rows.push([`weight_${w.unit}`, dayKey(new Date(w.measured_at)), null, null, null, null, w.measured_at, w.value]);
  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}
