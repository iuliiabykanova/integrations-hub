import cn from 'classnames';
import { useTranslation } from 'react-i18next';
import type { CatalogService } from '../../data/services';
import { CATALOG_NS } from '../../i18n/namespace';
import styles from './index.module.css';

interface ServiceCardProps {
  service: CatalogService;
}

export function ServiceCard({ service }: ServiceCardProps) {
  const { t } = useTranslation(CATALOG_NS);

  return (
    <article className={styles.card}>
      <span className={cn(styles.category, styles[service.category])}>
        {t(`categories.${service.category}`)}
      </span>
      <h2 className={styles.name}>{t(`services.${service.id}.name`)}</h2>
      <p className={styles.description}>{t(`services.${service.id}.description`)}</p>
    </article>
  );
}
