import { useId, useMemo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useGetUsageQuery } from '../../../api/portalApi';
import { LoadState } from '../../../components/LoadState';
import { DEVELOPER_PORTAL_NS } from '../../../i18n/namespace';
import { useFormat } from '../../../i18n/useFormat';
import { dailyChartOf } from '../quota';
import styles from './index.module.css';

export function UsageSection() {
  const { t } = useTranslation(DEVELOPER_PORTAL_NS);
  const format = useFormat();
  // The same cache entry as QuotaSection: one request for both.
  const { data: usage, isLoading, isError, refetch } = useGetUsageQuery();
  const days = useMemo(() => (usage ? dailyChartOf(usage) : []), [usage]);
  const titleId = useId();

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {t('usage.title')}
      </h2>
      <LoadState isLoading={isLoading} isError={isError} onRetry={() => void refetch()}>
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
      </LoadState>
    </section>
  );
}
