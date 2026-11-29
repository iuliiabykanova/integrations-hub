import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from '../../i18n/namespace';
import styles from './index.module.css';

interface LoadStateProps {
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** Rendered once the data is there. */
  children: ReactNode;
}

/**
 * Loading and error states of one section. A failed section offers a retry and leaves the
 * rest of the page (and the shell around it) working.
 */
export function LoadState({ isLoading, isError, onRetry, children }: LoadStateProps) {
  const { t } = useTranslation(DEVELOPER_PORTAL_NS);

  if (isLoading) {
    return (
      <p className={styles.text} role="status">
        {t('status.loading')}
      </p>
    );
  }
  if (isError) {
    return (
      <div className={styles.error} role="alert">
        <p className={styles.text}>{t('status.error')}</p>
        <button type="button" className={styles.button} onClick={onRetry}>
          {t('status.retry')}
        </button>
      </div>
    );
  }
  return children;
}
