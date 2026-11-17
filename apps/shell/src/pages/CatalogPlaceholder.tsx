import { useTranslation } from 'react-i18next';

export function CatalogPlaceholder() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t('catalog.title')}</h1>
      <p>{t('catalog.placeholder')}</p>
    </section>
  );
}
