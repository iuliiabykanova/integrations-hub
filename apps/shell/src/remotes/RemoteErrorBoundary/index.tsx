import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useRouteError } from 'react-router';
import { RemoteLoadError } from '../RemoteLoadError';
import styles from './index.module.css';

/**
 * Route error boundary for a remote page. Catches both a failed load (the route's loader
 * rejected after all retries) and a crash while the remote renders. It replaces only the
 * remote's route, so the shell layout and navigation keep working.
 */
export function RemoteErrorBoundary() {
  const { t } = useTranslation();
  const error = useRouteError();
  const location = useLocation();
  const navigate = useNavigate();

  // Not a RemoteLoadError: the remote loaded but threw while rendering.
  const reason = error instanceof RemoteLoadError ? error.reason : 'crashed';
  const canRetry = reason !== 'invalid';
  const details = error instanceof Error ? error.message : String(error);

  // A new navigation to the same URL clears the route error and runs its loader again (a
  // route without loader data always reloads). The MF runtime forgets a failed download.
  const retry = () => {
    void navigate(location, { replace: true });
  };

  return (
    <section className={styles.fallback} role="alert">
      <h1 className={styles.title}>{t('remoteError.title')}</h1>
      <p className={styles.description}>{t(`remoteError.${reason}`)}</p>
      <div className={styles.actions}>
        {canRetry && (
          <button type="button" className={styles.button} onClick={retry}>
            {t('remoteError.retry')}
          </button>
        )}
        <Link to="/">{t('remoteError.backHome')}</Link>
      </div>
      <details className={styles.details}>
        <summary>{t('remoteError.details')}</summary>
        <code>{details}</code>
      </details>
    </section>
  );
}
