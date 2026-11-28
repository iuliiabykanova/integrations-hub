import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from '../../../i18n/namespace';
import styles from './index.module.css';

type CopyState = 'idle' | 'copied' | 'failed';

interface NewKeySecretProps {
  secret: string;
  onDismiss: () => void;
}

/**
 * The one-time view of a key just created. Render it with `key={secret}`, so a new key starts
 * from a fresh copy state.
 */
export function NewKeySecret({ secret, onDismiss }: NewKeySecretProps) {
  const { t } = useTranslation(DEVELOPER_PORTAL_NS);
  const [copyState, setCopyState] = useState<CopyState>('idle');

  const copy = async () => {
    try {
      // Missing outside secure contexts (plain http on a non-localhost host) and may be
      // refused by the browser; then the user selects the key by hand.
      await navigator.clipboard.writeText(secret);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    // role="status": the banner and the copy result are announced to screen readers.
    <div className={styles.secret} role="status">
      <strong>{t('apiKeys.secret.title')}</strong>
      <p className={styles.text}>{t('apiKeys.secret.description')}</p>
      <div className={styles.valueRow}>
        <code className={styles.value}>{secret}</code>
        <button type="button" className={styles.button} onClick={() => void copy()}>
          {copyState === 'copied' ? t('apiKeys.secret.copied') : t('apiKeys.secret.copy')}
        </button>
      </div>
      {copyState === 'failed' && <p className={styles.error}>{t('apiKeys.secret.copyFailed')}</p>}
      <button type="button" className={styles.button} onClick={onDismiss}>
        {t('apiKeys.secret.dismiss')}
      </button>
    </div>
  );
}
