import { on } from '@integrations-hub/event-bus';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './index.module.css';

/** How long a notification stays before it goes away on its own. */
export const NOTIFICATION_TIMEOUT_MS = 5000;

interface Notification {
  id: number;
  text: string;
}

/**
 * Notifications about what happened in the remotes, e.g. "API key created" from the developer
 * portal. The shell knows nothing about the portal or its store: it only listens to hub events
 * (packages/event-bus, ADR 0003). The texts are the shell's own, in the shell's language.
 */
export function Notifications() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setNotifications((list) => list.filter((n) => n.id !== id));
  }, []);

  useEffect(() => {
    const live = timers.current;
    const show = (text: string) => {
      const id = nextId.current++;
      setNotifications((list) => [...list, { id, text }]);
      live.set(
        id,
        setTimeout(() => dismiss(id), NOTIFICATION_TIMEOUT_MS),
      );
    };

    const unsubscribe = [
      on('apiKey:created', ({ name }) => show(t('notifications.keyCreated', { name }))),
      on('apiKey:revoked', ({ name }) => show(t('notifications.keyRevoked', { name }))),
    ];
    return () => {
      unsubscribe.forEach((off) => off());
      live.forEach((timer) => clearTimeout(timer));
      live.clear();
    };
  }, [t, dismiss]);

  return (
    // Always rendered, so screen readers announce notifications as they appear.
    <div className={styles.region} role="status" aria-live="polite">
      {notifications.map(({ id, text }) => (
        <div key={id} className={styles.notification}>
          <span>{text}</span>
          <button
            type="button"
            className={styles.dismiss}
            aria-label={t('notifications.dismiss')}
            onClick={() => dismiss(id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
