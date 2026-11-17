import cn from 'classnames';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ServiceCard } from '../../components/ServiceCard';
import { serviceCategories, services, type ServiceCategory } from '../../data/services';
import { CATALOG_NS } from '../../i18n/namespace';
// Exposed module: register the catalog texts in whichever i18next instance is running.
import '../../i18n/resources';
import styles from './index.module.css';

const ALL_CATEGORIES = 'all';

type Filter = typeof ALL_CATEGORIES | ServiceCategory;
const filters: readonly Filter[] = [ALL_CATEGORIES, ...serviceCategories];

export default function CatalogPage() {
  const { t } = useTranslation(CATALOG_NS);
  const [filter, setFilter] = useState<Filter>(ALL_CATEGORIES);

  const visible =
    filter === ALL_CATEGORIES ? services : services.filter((s) => s.category === filter);

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>{t('title')}</h1>
      <p className={styles.subtitle}>{t('subtitle')}</p>

      <div className={styles.filters} role="group" aria-label={t('filter.label')}>
        {filters.map((value) => {
          const isActive = value === filter;
          return (
            <button
              key={value}
              type="button"
              className={cn(styles.chip, isActive && styles.chipActive)}
              aria-pressed={isActive}
              onClick={() => setFilter(value)}
            >
              {value === ALL_CATEGORIES ? t('filter.all') : t(`categories.${value}`)}
            </button>
          );
        })}
      </div>

      <div className={styles.grid}>
        {visible.map((service) => (
          <ServiceCard key={service.id} service={service} />
        ))}
      </div>
    </section>
  );
}
