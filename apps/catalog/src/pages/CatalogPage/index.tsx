import cn from 'classnames';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ServiceCard } from '../../components/ServiceCard';
import { serviceCategories, services, type ServiceCategory } from '../../data/services';
import { CATALOG_NS } from '../../i18n/resources';
import styles from './index.module.css';

type Filter = 'all' | ServiceCategory;
const filters: readonly Filter[] = ['all', ...serviceCategories];

export default function CatalogPage() {
  const { t } = useTranslation(CATALOG_NS);
  const [filter, setFilter] = useState<Filter>('all');

  const visible = filter === 'all' ? services : services.filter((s) => s.category === filter);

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
              {value === 'all' ? t('filter.all') : t(`categories.${value}`)}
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
