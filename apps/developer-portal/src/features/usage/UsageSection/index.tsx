import { useId, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from '../../../i18n/namespace';
import { useFormat } from '../../../i18n/useFormat';
import { useAppSelector } from '../../../store/hooks';
import { selectDailyChart } from '../usageSlice';
import styles from './index.module.css';

export function UsageSection() {
  const { t } = useTranslation(DEVELOPER_PORTAL_NS);
  const format = useFormat();
  const days = useAppSelector(selectDailyChart);
  const titleId = useId();

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {t('usage.title')}
      </h2>
      {/* A plain list of numbers, not a canvas: screen readers read every day's value. */}
      <ol className={styles.chart}>
        {days.map(({ date, requests, share }) => (
          <li key={date} className={styles.day}>
            <span className={styles.value}>{format.number(requests)}</span>
            <span
              className={styles.bar}
              style={{ '--share': share } as CSSProperties}
              aria-hidden="true"
            />
            <span className={styles.label}>{format.day(date)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
