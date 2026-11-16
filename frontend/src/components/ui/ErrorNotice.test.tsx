import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { ErrorNotice } from './ErrorNotice';

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

const serverDown = new ServerError('Service Unavailable', {
  response: new Response('', { status: 503 }),
  bodyText: 'Service Unavailable',
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ErrorNotice', () => {
  it('shows only the message when it gets no error', () => {
    render(<ErrorNotice message="Vi fikk ikke søkt akkurat nå." />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Vi fikk ikke søkt akkurat nå.');
    expect(alert.querySelectorAll('p')).toHaveLength(1);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('explains a network failure and offers a retry', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(
      <ErrorNotice
        message="Vi fikk ikke søkt akkurat nå."
        error={new TypeError('Failed to fetch')}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveAttribute('data-kind', 'network');
    expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke kontakt med serveren');
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says the problem is on our side when the server fails', () => {
    render(<ErrorNotice message="Vi fikk ikke hentet vinen." error={serverDown} />);
    expect(screen.getByRole('alert')).toHaveAttribute('data-kind', 'server');
    expect(screen.getByRole('alert')).toHaveTextContent('Feilen er hos oss, ikke hos deg.');
  });

  it('asks the user to wait after too many requests', () => {
    const error = new CombinedGraphQLErrors({
      errors: [{ message: 'Slow down', extensions: { code: 'TOO_MANY_ATTEMPTS' } }],
    });
    render(<ErrorNotice message="Vi fikk ikke logget deg inn." error={error} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Vent litt og prøv igjen.');
  });

  it('leaves out the retry button when trying again cannot help', () => {
    const error = new CombinedGraphQLErrors({
      errors: [{ message: 'Invalid cursor.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    render(
      <ErrorNotice message="Vi fikk ikke hentet flere viner." error={error} onRetry={vi.fn()} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Last inn siden på nytt');
    expect(screen.queryByRole('button', { name: 'Prøv igjen' })).not.toBeInTheDocument();
  });

  it('switches to the offline text when the connection goes, and back when it returns', () => {
    render(<ErrorNotice message="Vi fikk ikke søkt akkurat nå." error={serverDown} />);
    expect(screen.getByRole('alert')).toHaveAttribute('data-kind', 'server');

    setOnline(false);
    expect(screen.getByRole('alert')).toHaveAttribute('data-kind', 'offline');
    expect(screen.getByRole('alert')).toHaveTextContent('Du er ikke koblet til internett.');

    setOnline(true);
    expect(screen.getByRole('alert')).toHaveAttribute('data-kind', 'server');
  });

  it('says offline even without an error object', () => {
    setOnline(false);
    render(<ErrorNotice message="Vi fikk ikke søkt akkurat nå." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Du er ikke koblet til internett.');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <ErrorNotice message="Vi fikk ikke søkt akkurat nå." error={serverDown} onRetry={vi.fn()} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
