import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from './namespace';

/**
 * Number and date formatters for the language currently in use. Inside the shell this is the
 * shell's language (i18next is shared), so switching it there reformats the portal too.
 */
export function useFormat() {
  const { i18n } = useTranslation(DEVELOPER_PORTAL_NS);
  const locale = i18n.resolvedLanguage ?? 'en';

  return useMemo(() => {
    const number = new Intl.NumberFormat(locale);
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
    const day = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      // Seed dates are calendar days (2026-11-27), not instants: keep them in UTC.
      timeZone: 'UTC',
    });
    return {
      number: (value: number) => number.format(value),
      date: (iso: string) => date.format(new Date(iso)),
      day: (isoDate: string) => day.format(new Date(isoDate)),
    };
  }, [locale]);
}
