import cn from 'classnames';
import { useTranslation } from 'react-i18next';
import { supportedLanguages } from '../../i18n';
import styles from './index.module.css';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage;

  return (
    <div className={styles.switcher} role="group" aria-label={t('language.label')}>
      {supportedLanguages.map((lng) => {
        const isActive = lng === current;
        return (
          <button
            key={lng}
            type="button"
            lang={lng}
            className={cn(styles.button, isActive && styles.active)}
            aria-pressed={isActive}
            title={t(`language.${lng}`)}
            onClick={() => void i18n.changeLanguage(lng)}
          >
            {lng.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
