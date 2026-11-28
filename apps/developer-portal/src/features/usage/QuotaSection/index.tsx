import cn from 'classnames';
import { useId, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from '../../../i18n/namespace';
import { useFormat } from '../../../i18n/useFormat';
import { useAppSelector } from '../../../store/hooks';
import { selectQuota } from '../usageSlice';
import styles from './index.module.css';

export function QuotaSection() {
  const { t } = useTranslation(DEVELOPER_PORTAL_NS);
  const format = useFormat();
  const quota = useAppSelector(selectQuota);
  const titleId = useId();

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {t('quota.title')}
      </h2>
      <p className={styles.summary}>
        {t('quota.summary', { used: format.number(quota.used), limit: format.number(quota.limit) })}
      </p>
      <div
        className={styles.track}
        role="progressbar"
        aria-labelledby={titleId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={quota.percent}
        aria-valuetext={t('quota.percent', { percent: quota.percent })}
      >
        <div
          className={cn(styles.fill, styles[quota.level])}
          style={{ '--percent': `${quota.percent}%` } as CSSProperties}
        />
      </div>
      <p className={cn(styles.message, quota.level !== 'ok' && styles.messageAlert)}>
        {t(`quota.level.${quota.level}`, { remaining: format.number(quota.remaining) })}
      </p>
    </section>
  );
}
