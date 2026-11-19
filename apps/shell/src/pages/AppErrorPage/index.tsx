import { useTranslation } from 'react-i18next';
import { useRouteError } from 'react-router';
import styles from './index.module.css';

/**
 * Last line of defence: an error in the shell itself (layout, a shell page). Remote failures
 * never get here, their own route boundary catches them. It replaces the whole layout, so it
 * depends on nothing but i18n, and offers a full reload: after a shell error the app state
 * cannot be trusted.
 */
export function AppErrorPage() {
  const { t } = useTranslation();
  const error = useRouteError();
  const details = error instanceof Error ? error.message : String(error);

  return (
    <section className={styles.page} role="alert">
      <h1>{t('appError.title')}</h1>
      <p>{t('appError.description')}</p>
      <button type="button" className={styles.button} onClick={() => window.location.reload()}>
        {t('appError.reload')}
      </button>
      <details className={styles.details}>
        <summary>{t('appError.details')}</summary>
        <code>{details}</code>
      </details>
    </section>
  );
}
