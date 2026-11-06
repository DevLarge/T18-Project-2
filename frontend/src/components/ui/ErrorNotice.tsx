import styles from './ErrorNotice.module.css';

interface ErrorNoticeProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

/** Error message that is announced at once, with a way to try again. */
export function ErrorNotice({ message, onRetry, className = '' }: ErrorNoticeProps) {
  return (
    <div className={`${className} ${styles.notice}`} role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className={styles.retry} onClick={onRetry}>
          Prøv igjen
        </button>
      )}
    </div>
  );
}
