import cn from 'classnames';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from '../../../i18n/namespace';
import { useFormat } from '../../../i18n/useFormat';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { createApiKey, keyRevoked, selectAllApiKeys } from '../apiKeysSlice';
import styles from './index.module.css';

const NAME_MAX_LENGTH = 40;

export function ApiKeysSection() {
  const { t } = useTranslation(DEVELOPER_PORTAL_NS);
  const format = useFormat();
  const dispatch = useAppDispatch();
  const keys = useAppSelector(selectAllApiKeys);
  const [name, setName] = useState('');
  // The secret of the key just created. Component state only: it disappears once dismissed
  // or when the page is left, and it never reaches the store.
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const titleId = useId();
  const inputId = useId();

  const trimmedName = name.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedName) return;
    setNewSecret(dispatch(createApiKey(trimmedName)));
    setName('');
  };

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {t('apiKeys.title')}
      </h2>
      <p className={styles.description}>{t('apiKeys.description')}</p>

      <form className={styles.form} onSubmit={handleSubmit}>
        <label htmlFor={inputId} className={styles.label}>
          {t('apiKeys.form.label')}
        </label>
        <input
          id={inputId}
          className={styles.input}
          value={name}
          maxLength={NAME_MAX_LENGTH}
          placeholder={t('apiKeys.form.placeholder')}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className={styles.primaryButton} disabled={!trimmedName}>
          {t('apiKeys.form.submit')}
        </button>
      </form>

      {newSecret && (
        <div className={styles.secret} role="status">
          <strong>{t('apiKeys.secret.title')}</strong>
          <p className={styles.secretText}>{t('apiKeys.secret.description')}</p>
          <code className={styles.secretValue}>{newSecret}</code>
          <button type="button" className={styles.button} onClick={() => setNewSecret(null)}>
            {t('apiKeys.secret.dismiss')}
          </button>
        </div>
      )}

      {keys.length === 0 ? (
        <p className={styles.description}>{t('apiKeys.empty')}</p>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{t('apiKeys.table.name')}</th>
                <th scope="col">{t('apiKeys.table.key')}</th>
                <th scope="col">{t('apiKeys.table.created')}</th>
                <th scope="col">{t('apiKeys.table.lastUsed')}</th>
                <th scope="col">{t('apiKeys.table.status')}</th>
                <th scope="col">
                  <span className={styles.visuallyHidden}>{t('apiKeys.table.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => {
                const isActive = key.status === 'active';
                return (
                  <tr key={key.id} className={cn(!isActive && styles.revokedRow)}>
                    <td>{key.name}</td>
                    <td>
                      <code>{t('apiKeys.masked', { hint: key.hint })}</code>
                    </td>
                    <td>{format.date(key.createdAt)}</td>
                    <td>{key.lastUsedAt ? format.date(key.lastUsedAt) : t('apiKeys.neverUsed')}</td>
                    <td>
                      <span className={cn(styles.badge, isActive ? styles.active : styles.revoked)}>
                        {t(`apiKeys.status.${key.status}`)}
                      </span>
                    </td>
                    <td>
                      {isActive && (
                        <button
                          type="button"
                          className={styles.dangerButton}
                          aria-label={t('apiKeys.revokeLabel', { name: key.name })}
                          onClick={() => dispatch(keyRevoked(key.id))}
                        >
                          {t('apiKeys.revoke')}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
