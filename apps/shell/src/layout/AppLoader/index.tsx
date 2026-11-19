import { useTranslation } from 'react-i18next';
import styles from './index.module.css';

/**
 * Shown on the first page load while a remote route (e.g. opening /catalog directly) is still
 * being fetched, before the layout can render.
 */
export function AppLoader() {
  const { t } = useTranslation();

  return (
    <div className={styles.loader} role="status" aria-live="polite">
      {t('app.loading')}
    </div>
  );
}
