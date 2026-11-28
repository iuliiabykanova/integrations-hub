import { useTranslation } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from '../../i18n/namespace';
import styles from './index.module.css';

export default function DeveloperPortalPage() {
  const { t } = useTranslation(DEVELOPER_PORTAL_NS);

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>{t('title')}</h1>
      <p className={styles.subtitle}>{t('subtitle')}</p>
    </section>
  );
}
