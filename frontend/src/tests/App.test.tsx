import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('App', () => {
  it('shows a loading status while waiting for the database greeting', () => {
    const html = renderToString(<App />);

    expect(html).toContain('role="status"');
    expect(html).toContain('Loading PostgreSQL greeting…');
  });
});
