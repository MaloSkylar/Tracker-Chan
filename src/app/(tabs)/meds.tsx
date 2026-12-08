import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Card, SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { describeSchedule } from '@/db/describe';
import { useRepo, type MedWithSchedule, type PrnStatus, type SupplyInfo } from '@/db/repo';
import { useEngine } from '@/engine/EngineProvider';
import { useSettings } from '@/state/settings';
import { fonts } from '@/theme/fonts';

interface Row { med: MedWithSchedule; supply: SupplyInfo | null; prn: PrnStatus | null }

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function waitText(ms: number) {
  const m = Math.ceil(ms / 60_000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

export default function MedsScreen() {
  const repo = useRepo();
  const engine = useEngine();
  const { t, i18n } = useTranslation();
  const { theme } = useSettings();
  const c = theme.colors;
  const [rows, setRows] = useState<Row[]>([]);
  const [refilling, setRefilling] = useState<string | null>(null);
  const [refillText, setRefillText] = useState('');
  const [confirmPrn, setConfirmPrn] = useState<string | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [now, setNow] = useState(0); // when the list was loaded, for "too soon" countdowns

  const load = useCallback(async () => {
    const meds = await repo.listMeds();
    setNow(Date.now());
    setRows(await Promise.all(meds.map(async (med) => ({
      med,
      supply: repo.supply(med),
      prn: med.config.kind === 'prn' ? await repo.prnStatus(med) : null,
    }))));
  }, [repo]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const say = (event: Parameters<NonNullable<typeof engine>['say']>[0], vars: Record<string, string | number>) => {
    const beat = engine?.say(event, vars);
    setBubble(beat?.text ?? null);
  };

  async function takePrn(r: Row) {
    const now = Date.now();
    const tooSoon = !!r.prn?.nextAllowedAt && Date.parse(r.prn.nextAllowedAt) > now;
    const atMax = !!r.prn?.maxPerDay && r.prn.today >= r.prn.maxPerDay;
    if ((tooSoon || atMax) && confirmPrn !== r.med.medication.id) {
      setConfirmPrn(r.med.medication.id);
      say('prn_too_soon', { med: r.med.medication.name });
      return;
    }
    setConfirmPrn(null);
    await repo.logPrn(r.med.medication.id);
    engine?.dispatch({ type: 'dose_taken', med: r.med.medication.name, late: false, remaining: 1 });
    setBubble(null);
    await load();
  }

  async function saveRefill(r: Row) {
    const n = parseFloat(refillText);
    if (Number.isFinite(n) && n > 0) {
      await repo.refill(r.med.medication.id, n);
      say('refilled', { med: r.med.medication.name });
    }
    setRefilling(null);
    setRefillText('');
    await load();
  }

  const scheduled = rows.filter((r) => r.med.config.kind !== 'prn');
  const prn = rows.filter((r) => r.med.config.kind === 'prn');
  const dose = (r: Row) => (r.med.medication.dose_amount != null ? `${r.med.medication.dose_amount} ${r.med.medication.dose_unit ?? ''}`.trim() : '');

  const supplyBlock = (r: Row) => {
    const s = r.supply;
    if (!s) return null;
    const pct = s.daysLeft === null ? 100 : Math.min(100, (s.daysLeft / 30) * 100);
    const color = s.low ? c.warning : c.highlight;
    return (
      <View style={{ gap: 6, marginTop: 6 }}>
        <View style={{ height: 6, backgroundColor: c.border }}><View style={{ width: `${pct}%`, height: 6, backgroundColor: color }} /></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Txt weight="bold" style={{ fontSize: 12, color: s.low ? c.warning : c.muted }}>
            {t('meds.left', { count: s.remaining })}{s.daysLeft !== null ? ` · ${s.low ? t('meds.low') : t('meds.daysLeft', { count: s.daysLeft })}` : ''}
          </Txt>
          {refilling === r.med.medication.id ? null : (
            <Pressable accessibilityRole="button" onPress={() => { setRefilling(r.med.medication.id); setRefillText(''); }}
              style={{ minHeight: 36, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: c.cardAlt }}>
              <Txt weight="heavy" style={{ fontSize: 13 }}>{t('meds.refilled')}</Txt>
            </Pressable>
          )}
        </View>
        {refilling === r.med.medication.id ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput value={refillText} onChangeText={setRefillText} keyboardType="number-pad" autoFocus
              placeholder={t('meds.refillPlaceholder')} placeholderTextColor={c.muted} accessibilityLabel={t('meds.refillHow')}
              onSubmitEditing={() => void saveRefill(r)}
              style={{ flex: 1, height: 40, borderWidth: 2, borderColor: c.border, color: c.text, paddingHorizontal: 10, fontFamily: fonts.bold, fontSize: 15 }} />
            <SlantButton label={t('meds.refillSave')} onPress={() => void saveRefill(r)} />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt weight="heavy" style={{ fontSize: 24, letterSpacing: 1 }}>{t('meds.title')}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <SlantButton label={t('meds.history')} variant="quiet" onPress={() => router.push('/history')} />
          <SlantButton label="+" accessibilityLabel={t('meds.add')} onPress={() => router.push('/med/new')} />
        </View>
      </View>
      {rows.length === 0 ? <Txt muted>{t('meds.none')}</Txt> : null}

      {scheduled.length ? <Txt weight="heavy" muted style={{ fontSize: 12, letterSpacing: 1, marginTop: 4 }}>{t('meds.scheduled')}</Txt> : null}
      {scheduled.map((r) => (
        <Card key={r.med.medication.id} accentColor={r.supply?.low ? c.warning : r.med.medication.critical ? c.accent : undefined}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('meds.edit')}: ${r.med.medication.name}`}
            onPress={() => router.push({ pathname: '/med/[id]', params: { id: r.med.medication.id } })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <Txt weight="heavy" style={{ fontSize: 16, flexShrink: 1 }}>{r.med.medication.name}{dose(r) ? ` · ${dose(r)}` : ''}</Txt>
              {r.med.medication.critical ? <Txt weight="heavy" style={{ fontSize: 11, color: c.accent }}>{t('meds.critical').toUpperCase()}</Txt> : null}
            </View>
            <Txt muted style={{ fontSize: 12 }}>
              {describeSchedule(r.med.config, t, r.med.medication.dose_unit, i18n.language)}{!r.supply ? ` · ${t('meds.notCounting')}` : ''}
            </Txt>
          </Pressable>
          {supplyBlock(r)}
        </Card>
      ))}

      {prn.length ? <Txt weight="heavy" muted style={{ fontSize: 12, letterSpacing: 1, marginTop: 8 }}>{t('meds.asNeeded')}</Txt> : null}
      {prn.map((r) => {
        const p = r.prn!;
        const wait = p.nextAllowedAt ? Date.parse(p.nextAllowedAt) - now : 0;
        const atMax = !!p.maxPerDay && p.today >= p.maxPerDay;
        const confirming = confirmPrn === r.med.medication.id;
        const label = confirming ? t('meds.takeAnyway') : atMax ? t('meds.maxReached') : wait > 0 ? t('meds.tooSoon', { time: waitText(wait) }) : t('meds.takeNow');
        return (
          <Card key={r.med.medication.id} style={{ gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t('meds.edit')}: ${r.med.medication.name}`}
              onPress={() => router.push({ pathname: '/med/[id]', params: { id: r.med.medication.id } })}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <Txt weight="heavy" style={{ fontSize: 16, flexShrink: 1 }}>{r.med.medication.name}{dose(r) ? ` · ${dose(r)}` : ''}</Txt>
              <Txt weight="bold" muted style={{ fontSize: 12 }}>
                {p.maxPerDay ? t('meds.todayCount', { count: p.today, max: p.maxPerDay }) : t('meds.todayCountNoMax', { count: p.today })}
              </Txt>
            </Pressable>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Txt muted style={{ fontSize: 13 }}>{p.lastAt ? t('meds.lastTaken', { time: clock(p.lastAt) }) : t('meds.notTakenToday')}</Txt>
                {wait > 0 && p.nextAllowedAt ? <Txt weight="heavy" style={{ fontSize: 13 }}>{t('meds.nextAllowed', { time: clock(p.nextAllowedAt) })}</Txt> : null}
              </View>
              <SlantButton label={label} variant={(wait > 0 || atMax) && !confirming ? 'quiet' : 'accent'} onPress={() => void takePrn(r)} />
            </View>
            {supplyBlock(r)}
          </Card>
        );
      })}

      {bubble ? <SpeechBubble text={bubble} style={{ marginTop: 10 }} /> : null}
    </Screen>
  );
}
