import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { classifyError, ERROR_DETAILS, isRetryable, type ErrorKind } from '../../lib/errors';
import styles from './ErrorNotice.module.css';

interface ErrorNoticeProps {
  /** What failed, such as «Vi fikk ikke søkt akkurat nå.» */
  message: string;
  /** The error itself. With it, the notice also says why it failed and what to do. */
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}

/** Decorative icon for each kind of error. The text says the same thing. */
function ErrorIcon({ kind }: { kind: ErrorKind }) {
  const common = {
    viewBox: '0 0 24 24',
    'aria-hidden': true,
    focusable: false,
    className: styles.icon,
  } as const;

  switch (kind) {
    case 'offline':
    case 'network':
      // A cloud with a line through it.
      return (
        <svg {...common}>
          <path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z" />
          <path d="M4 4l16 16" />
        </svg>
      );
    case 'server':
      // A server rack with a warning dot.
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="6" rx="1.5" />
          <rect x="4" y="14" width="16" height="6" rx="1.5" />
          <path d="M8 7h.01M8 17h.01" />
        </svg>
      );
    case 'rateLimited':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      );
    case 'unauthenticated':
      return (
        <svg {...common}>
          <rect x="5" y="11" width="14" height="9" rx="1.5" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      );
    case 'notFound':
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="M15 15l5 5M8.5 8.5l4 4M12.5 8.5l-4 4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5v5.5M12 16.5h.01" />
        </svg>
      );
  }
}

/**
 * Error message that is announced at once (role="alert"). With `error`, it shows
 * the kind of problem (offline, server down, too many requests, …) with its own icon
 * and advice, and leaves out «Prøv igjen» where trying again cannot help.
 */
export function ErrorNotice({ message, error, onRetry, className = '' }: ErrorNoticeProps) {
  const online = useOnlineStatus();
  const kind = classifyError(error, online);
  const detail = error === undefined && online ? undefined : ERROR_DETAILS[kind];
  const canRetry = onRetry !== undefined && isRetryable(kind);

  return (
    <div className={`${className} ${styles.notice}`} role="alert" data-kind={kind}>
      <ErrorIcon kind={kind} />
      <div className={styles.text}>
        <p className={styles.title}>{message}</p>
        {detail && <p className={styles.detail}>{detail}</p>}
      </div>
      {canRetry && (
        <button type="button" className={styles.retry} onClick={onRetry}>
          Prøv igjen
        </button>
      )}
    </div>
  );
}
