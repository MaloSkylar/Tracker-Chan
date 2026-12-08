import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Chips, Label, Panel, ToggleRow } from '@/components/form';
import { SlantButton, Txt } from '@/components/ui';
import { useRepo } from '@/db/repo';
import { dayKey } from '@/db/schedule';
import { buildReport, pct, reportCsv, reportHtml, type Report, type ReportOptions } from '@/services/report';
import { shareCsv, sharePdf } from '@/services/share';
import { useSettings } from '@/state/settings';

type Days = '7' | '30' | '90';

export default function ExportScreen() {
  const repo = useRepo();
  const { t, i18n } = useTranslation();
  const { settings } = useSettings();
  const [days, setDays] = useState<Days>('30');
  // Mood and as-needed doses are on by default; water and workouts are opt-in.
  const [inc, setInc] = useState({ meds: true, mood: true, prn: true, water: false, workouts: false });
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState<'pdf' | 'csv' | null>(null);
  const [error, setError] = useState(false);

  const options: ReportOptions = { days: Number(days), ...inc };

  useEffect(() => {
    let live = true;
    buildReport(repo, { days: Number(days), ...inc }, t, i18n.language)
      .then((r) => { if (live) setReport(r); })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [repo, days, inc, t, i18n.language]);

  const fileName = (ext: string) => `tracker-chan-report-${dayKey(new Date())}.${ext}`;

  async function share(kind: 'pdf' | 'csv') {
    setBusy(kind);
    setError(false);
    try {
      const r = await buildReport(repo, options, t, i18n.language);
      if (kind === 'pdf') await sharePdf(reportHtml(r, t, i18n.language, settings.userName), fileName('pdf'));
      else await shareCsv(reportCsv(r), fileName('csv'));
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  const toggle = (k: keyof typeof inc) => (v: boolean) => setInc((p) => ({ ...p, [k]: v }));
  const on = report ? pct(report.totals.onTime + report.totals.late, report.totals.scheduled) : null;
  const range = report
    ? `${report.from.toLocaleDateString(i18n.language, { month: 'short', day: 'numeric' })} – ${report.to.toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', year: 'numeric' })}`
    : '';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <SlantButton label={t('meds.back')} variant="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace('/progress'))} />
        <Txt weight="heavy" style={{ fontSize: 18, flexShrink: 1, textAlign: 'center' }}>{t('report.screenTitle')}</Txt>
        <View style={{ width: 64 }} />
      </View>

      <Panel>
        <Chips label={t('report.range')} value={days} onChange={setDays}
          options={[{ value: '7', label: t('report.d7') }, { value: '30', label: t('report.d30') }, { value: '90', label: t('report.d90') }]} />
      </Panel>

      <Panel>
        <Label>{t('report.include')}</Label>
        <ToggleRow title={t('report.incMeds')} value={inc.meds} onChange={toggle('meds')} />
        <ToggleRow title={t('report.incMood')} value={inc.mood} onChange={toggle('mood')} />
        <ToggleRow title={t('report.incPrn')} value={inc.prn} onChange={toggle('prn')} />
        <ToggleRow title={t('report.incWater')} value={inc.water} onChange={toggle('water')} />
        <ToggleRow title={t('report.incWorkouts')} value={inc.workouts} onChange={toggle('workouts')} />
      </Panel>

      <Label>{t('report.preview')}</Label>
      <View style={{ backgroundColor: '#FFFFFF', padding: 16, gap: 10 }}>
        <Txt weight="heavy" style={{ color: '#111', fontSize: 16 }}>{t('report.title')}</Txt>
        <Txt style={{ color: '#555', fontSize: 12 }}>{settings.userName} · {range}</Txt>
        {report ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {inc.meds ? <PreviewStat value={on == null ? '—' : `${on}%`} label={t('report.dosesTaken')} /> : null}
            {inc.meds ? <PreviewStat value={String(report.totals.missed)} label={t('report.missedDoses')} /> : null}
            {inc.mood ? <PreviewStat value={report.totals.moodAvg == null ? '—' : String(report.totals.moodAvg)} label={t('report.avgMood')} /> : null}
          </View>
        ) : <ActivityIndicator color="#555" />}
        {report && inc.meds ? report.meds.map((m) => (
          <Txt key={m.name} style={{ color: '#333', fontSize: 12 }}>
            {m.name}{m.dose ? ` ${m.dose}` : ''}: {m.onTime + m.late}/{m.scheduled}
          </Txt>
        )) : null}
        {inc.meds ? <Txt style={{ color: '#555', fontSize: 12 }}>{t('report.previewMeds')}</Txt> : null}
      </View>

      {error ? <Txt style={{ color: '#FF6B6B' }}>{t('report.failed')}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <SlantButton style={{ flex: 2 }} label={busy === 'pdf' ? t('report.building') : t('report.sharePdf')} onPress={() => void share('pdf')} />
        <SlantButton style={{ flex: 1 }} variant="quiet" label={busy === 'csv' ? '…' : t('report.csv')} onPress={() => void share('csv')} />
      </View>
      <Txt muted style={{ fontSize: 12, textAlign: 'center' }}>{t('report.clinical')}</Txt>
    </Screen>
  );
}

function PreviewStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, padding: 8, borderWidth: 1, borderColor: '#CCC', gap: 2 }}>
      <Txt weight="heavy" style={{ color: '#111', fontSize: 20 }}>{value}</Txt>
      <Txt style={{ color: '#555', fontSize: 11 }}>{label}</Txt>
    </View>
  );
}
