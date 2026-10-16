import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('App', () => {
	it('shows the app content', () => {
		const html = renderToString(<App />);

		expect(html).toContain('Get started');
	});
});
