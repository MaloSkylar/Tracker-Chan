import type { TFunction } from 'i18next';

import { formatHHMM } from '@/components/form';

import { taperStep } from './schedule';
import type { ScheduleConfig } from './types';

/** One short line describing a schedule, like "8:00 AM, 9:00 PM daily". */
export function describeSchedule(config: ScheduleConfig, t: TFunction, unit: string | null, language: string): string {
  const times = 'times' in config ? config.times.map((x) => formatHHMM(x.time)).join(', ') : '';
  switch (config.kind) {
    case 'fixed_times': return t('meds.sum_fixed', { times });
    case 'weekdays': {
      const days = config.days.map((i) => new Date(2026, 0, 4 + i).toLocaleDateString(language, { weekday: 'short' })).join(' ');
      return t('meds.sum_weekdays', { days, times });
    }
    case 'interval_hours': return t('meds.sum_interval', { count: config.every, time: formatHHMM(config.firstDose) });
    case 'every_n_days': return t('meds.sum_everyN', { count: config.every, times });
    case 'cycle': return t('meds.sum_cycle', { on: config.onDays, off: config.offDays, times });
    case 'taper': {
      const step = taperStep(config, new Date());
      return step ? t('meds.sum_taper', { amount: step.amount, unit: unit ?? '' }) : t('meds.sum_taperDone');
    }
    case 'prn': return t('meds.sum_prn');
  }
}
