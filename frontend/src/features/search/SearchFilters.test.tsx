import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { AuthProvider } from '../auth/AuthProvider';
import { meMock } from '../../test/authMocks';
import { LocationProbe } from '../../test/LocationProbe';
import { filterOptionsMock, searchMock } from '../../test/searchMocks';
import SearchPage from './SearchPage';

function setScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function renderPage(mocks: MockLink.MockedResponse[], route = '/sok') {
  const user = userEvent.setup();
  const result = render(
    // The wine cards have list buttons, which need to know who is logged in.
    <MockedProvider mocks={[...mocks, meMock()]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={['/', route]} initialIndex={1}>
        <AuthProvider>
          <Routes>
            <Route path="sok" element={<SearchPage />} />
            <Route path="*" element={<p>Annen side</p>} />
          </Routes>
          <LocationProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const location = () => screen.getByTestId('location');
const panel = () => screen.findByRole('complementary', { name: 'Filtre' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Filter på stor skjerm', () => {
  beforeEach(() => setScreen(true));

  it('viser filtrene med antall viner', async () => {
    renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    const filters = await panel();
    expect(await within(filters).findByRole('checkbox', { name: /Rødvin/ })).toHaveAccessibleName(
      'Rødvin, 53 viner',
    );
    expect(within(filters).getByRole('group', { name: 'Land' })).toBeInTheDocument();
    expect(within(filters).getByRole('checkbox', { name: /Storfe/ })).toBeInTheDocument();
  });

  it('legger valget i URL-en og beholder søket', async () => {
    const { user } = renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?q=pinot',
    );
    await user.click(await screen.findByRole('checkbox', { name: /Rødvin/ }));
    expect(location()).toHaveTextContent('/sok?q=pinot&type=rodvin');
  });

  it('kan velge flere verdier og sender alle til API-et', async () => {
    const { mock, resolver } = searchMock(() => 3);
    const { user } = renderPage([mock, filterOptionsMock().mock]);
    await user.click(await screen.findByRole('checkbox', { name: /Rødvin/ }));
    await user.click(await screen.findByRole('checkbox', { name: /Hvitvin/ }));

    await waitFor(() =>
      expect(resolver).toHaveBeenCalledWith(
        expect.objectContaining({ filter: { types: ['Red', 'White'] } }),
      ),
    );
    expect(location()).toHaveTextContent('type=rodvin&type=hvitvin');
  });

  it('beholder fokus i avkrysningsboksen etter et valg', async () => {
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    const box = await screen.findByRole('checkbox', { name: /Rødvin/ });
    await user.click(box);
    await waitFor(() => expect(location()).toHaveTextContent('type=rodvin'));
    expect(screen.getByRole('checkbox', { name: /Rødvin/ })).toHaveFocus();
  });

  it('fjerner valget ved nytt klikk', async () => {
    const { user } = renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?type=rodvin',
    );
    const box = await screen.findByRole('checkbox', { name: /Rødvin/ });
    expect(box).toBeChecked();
    await user.click(box);
    expect(location()).toHaveTextContent(/^\/sok$/);
  });

  it('viser filtre fra URL-en som valgt etter omlasting', async () => {
    renderPage([searchMock(() => 3).mock, filterOptionsMock().mock], '/sok?land=IT&mat=Beef');
    expect(await screen.findByRole('checkbox', { name: /Italia/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Storfe/ })).toBeChecked();
  });

  it('beholder et valg uten treff, så det kan fjernes', async () => {
    renderPage([searchMock(() => 0).mock, filterOptionsMock().mock], '/sok?drue=Ukjent');
    expect(await screen.findByRole('checkbox', { name: 'Ukjent, 0 viner' })).toBeChecked();
  });

  it('skjuler lange lister bak en knapp', async () => {
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    const grapes = await screen.findByRole('group', { name: 'Drue' });
    await within(grapes).findAllByRole('checkbox');
    expect(within(grapes).getAllByRole('checkbox')).toHaveLength(6);

    await user.click(within(grapes).getByRole('button', { name: 'Vis alle i Drue (8)' }));

    expect(within(grapes).getAllByRole('checkbox')).toHaveLength(8);
    await user.click(within(grapes).getByRole('button', { name: 'Vis færre i Drue' }));
    expect(within(grapes).getAllByRole('checkbox')).toHaveLength(6);
  });

  it('har et søkefelt i en utvidet liste som snevrer inn valgene', async () => {
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    const grapes = await screen.findByRole('group', { name: 'Drue' });
    await within(grapes).findAllByRole('checkbox');
    expect(within(grapes).queryByRole('searchbox')).not.toBeInTheDocument();

    await user.click(within(grapes).getByRole('button', { name: 'Vis alle i Drue (8)' }));
    await user.type(within(grapes).getByRole('searchbox', { name: 'Søk i Drue' }), 'drue8');

    expect(within(grapes).getAllByRole('checkbox')).toHaveLength(1);
    expect(within(grapes).getByRole('checkbox', { name: /Drue8/ })).toBeInTheDocument();
  });

  it('forklarer når søket i lista ikke gir treff', async () => {
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    const grapes = await screen.findByRole('group', { name: 'Drue' });
    await within(grapes).findAllByRole('checkbox');
    await user.click(within(grapes).getByRole('button', { name: 'Vis alle i Drue (8)' }));

    await user.type(within(grapes).getByRole('searchbox', { name: 'Søk i Drue' }), 'merlot');

    expect(within(grapes).queryAllByRole('checkbox')).toHaveLength(0);
    expect(within(grapes).getByText('Ingen treff på «merlot».')).toBeInTheDocument();
  });

  it('beholder fokus på knappen og holder den synlig når lista lukkes', async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    const grapes = await screen.findByRole('group', { name: 'Drue' });
    await within(grapes).findAllByRole('checkbox');
    await user.click(within(grapes).getByRole('button', { name: 'Vis alle i Drue (8)' }));
    await user.type(within(grapes).getByRole('searchbox', { name: 'Søk i Drue' }), 'drue8');

    await user.click(within(grapes).getByRole('button', { name: 'Vis færre i Drue' }));

    const toggle = within(grapes).getByRole('button', { name: 'Vis alle i Drue (8)' });
    expect(toggle).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(toggle);
    // The search is cleared, so the list is whole when it opens again.
    expect(within(grapes).getAllByRole('checkbox')).toHaveLength(6);
  });

  it('viser alltid et valgt filter, også når listen er kort', async () => {
    renderPage([searchMock(() => 3).mock, filterOptionsMock().mock], '/sok?drue=Drue8');
    const grapes = await screen.findByRole('group', { name: 'Drue' });
    expect(await within(grapes).findByRole('checkbox', { name: /Drue8/ })).toBeChecked();
  });

  it('filtrerer på minimumsvurdering', async () => {
    const { mock, resolver } = searchMock(() => 3);
    const { user } = renderPage([mock, filterOptionsMock().mock]);
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Vurdering' }), '4');
    expect(location()).toHaveTextContent('/sok?vurdering=4');
    await waitFor(() =>
      expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ filter: { minRating: 4 } })),
    );
  });

  it('filtrerer på alkohol og kan nullstilles', async () => {
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    const select = await screen.findByRole('combobox', { name: 'Alkohol' });
    await user.selectOptions(select, 'high');
    expect(location()).toHaveTextContent('/sok?alkohol=hoy');
    await user.selectOptions(select, '');
    expect(location()).toHaveTextContent(/^\/sok$/);
  });

  it('viser en rolig melding når filtrene ikke lastes, mens søket virker', async () => {
    renderPage([searchMock(() => 3).mock, filterOptionsMock({ fails: true }).mock]);
    expect(await screen.findByText('Vi fikk ikke hentet filtrene.')).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Søkeresultater' })).toBeInTheDocument();
  });

  it('kan hente filtrene på nytt etter en feil', async () => {
    const failOnce = { ...filterOptionsMock({ fails: true }).mock, maxUsageCount: 1 };
    const { user } = renderPage([searchMock(() => 3).mock, failOnce, filterOptionsMock().mock]);

    await user.click(await screen.findByRole('button', { name: 'Hent filtrene igjen' }));

    expect(await screen.findByRole('checkbox', { name: /Rødvin/ })).toBeInTheDocument();
    expect(screen.queryByText('Vi fikk ikke hentet filtrene.')).not.toBeInTheDocument();
  });

  it('har ingen axe-brudd', async () => {
    const { container } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    await screen.findByRole('checkbox', { name: /Rødvin/ });
    await screen.findByRole('list', { name: 'Søkeresultater' });
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Aktive filtre', () => {
  beforeEach(() => setScreen(true));

  it('viser valgene som lenker som fjerner ett filter', async () => {
    renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?q=pinot&type=rodvin&land=IT',
    );
    const active = await screen.findByRole('list', { name: 'Aktive filtre' });
    expect(within(active).getByRole('link', { name: 'Fjern filteret Rødvin' })).toHaveAttribute(
      'href',
      '/sok?q=pinot&land=IT',
    );
    expect(within(active).getByRole('link', { name: 'Fjern filteret Italia' })).toHaveAttribute(
      'href',
      '/sok?q=pinot&type=rodvin',
    );
  });

  it('viser vurdering og alkohol med forståelig tekst', async () => {
    renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?vurdering=3.5&alkohol=lav',
    );
    await screen.findByRole('list', { name: 'Søkeresultater' });
    expect(
      await screen.findByRole('link', { name: 'Fjern filteret Minst 3,5 av 5' }),
    ).toBeInTheDocument();
  });

  it('kan nullstille alle filtre, men beholder søket og sorteringen', async () => {
    renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?q=pinot&type=rodvin&mat=Beef&sort=name',
    );
    expect(await screen.findByRole('link', { name: 'Nullstill filtre' })).toHaveAttribute(
      'href',
      '/sok?q=pinot&sort=name',
    );
  });

  it('flytter fokus til neste filter når et filter fjernes', async () => {
    const { user } = renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?q=pinot&type=rodvin&land=IT',
    );
    await user.click(await screen.findByRole('link', { name: 'Fjern filteret Rødvin' }));
    await waitFor(() => expect(location()).toHaveTextContent('/sok?q=pinot&land=IT'));
    expect(screen.getByRole('link', { name: 'Fjern filteret Italia' })).toHaveFocus();
  });

  it('flytter fokus til h1 når det siste filteret fjernes', async () => {
    const { user } = renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?q=pinot&type=rodvin&land=IT',
    );
    await user.click(await screen.findByRole('link', { name: 'Nullstill filtre' }));
    await waitFor(() => expect(location()).toHaveTextContent('/sok?q=pinot'));
    expect(screen.getByRole('heading', { level: 1, name: 'Utforsk viner' })).toHaveFocus();
  });

  it('vises ikke uten filtre', async () => {
    renderPage([searchMock(() => 3).mock, filterOptionsMock().mock], '/sok?q=pinot');
    await screen.findByRole('list', { name: 'Søkeresultater' });
    expect(screen.queryByRole('list', { name: 'Aktive filtre' })).not.toBeInTheDocument();
  });
});

describe('Sortering', () => {
  beforeEach(() => setScreen(true));

  it('sorterer hele resultatet via API-et og lagrer valget i URL-en', async () => {
    const { mock, resolver } = searchMock(() => 3);
    const { user } = renderPage([mock, filterOptionsMock().mock], '/sok?q=pinot');
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Sorter etter' }), 'name');

    expect(location()).toHaveTextContent('/sok?q=pinot&sort=name');
    await waitFor(() =>
      expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ sort: 'NAME_ASC' })),
    );
  });

  it('viser valget fra URL-en', async () => {
    renderPage([searchMock(() => 3).mock, filterOptionsMock().mock], '/sok?sort=reviews');
    expect(await screen.findByRole('combobox', { name: 'Sorter etter' })).toHaveValue('reviews');
  });

  it('starter på best vurdert', async () => {
    renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    expect(await screen.findByRole('combobox', { name: 'Sorter etter' })).toHaveValue('rating');
  });

  it('starter fra første side etter ny sortering', async () => {
    const { mock, resolver } = searchMock(() => 3);
    const { user } = renderPage([mock, filterOptionsMock().mock]);
    await user.click(await screen.findByRole('button', { name: 'Last inn flere' }));
    await screen.findByRole('link', { name: 'Vin 3' });
    resolver.mockClear();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sorter etter' }), 'name');

    await waitFor(() => expect(resolver).toHaveBeenCalled());
    expect(resolver.mock.calls[0][0].after).toBeUndefined();
  });
});

describe('Filter på liten skjerm', () => {
  beforeEach(() => {
    setScreen(false);
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  it('skjuler filtrene bak en knapp som viser antall valg', async () => {
    renderPage(
      [searchMock(() => 3).mock, filterOptionsMock().mock],
      '/sok?type=rodvin&type=hvitvin',
    );
    expect(await screen.findByRole('button', { name: 'Filtrer (2 valgt)' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('åpner filtrene i en dialog og oppdaterer søket underveis', async () => {
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    await user.click(await screen.findByRole('button', { name: 'Filtrer' }));

    const dialog = screen.getByRole('dialog', { name: 'Filtrer' });
    await user.click(await within(dialog).findByRole('checkbox', { name: /Rødvin/ }));

    expect(location()).toHaveTextContent('/sok?type=rodvin');
    expect(dialog).toBeInTheDocument();
  });

  it('lukker dialogen med knappen som viser antall treff', async () => {
    const { user } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    await screen.findByRole('list', { name: 'Søkeresultater' });
    await user.click(screen.getByRole('button', { name: 'Filtrer' }));

    await user.click(screen.getByRole('button', { name: 'Vis 3 viner' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('har ingen axe-brudd med åpen dialog', async () => {
    const { user, container } = renderPage([searchMock(() => 3).mock, filterOptionsMock().mock]);
    await user.click(await screen.findByRole('button', { name: 'Filtrer' }));
    await screen.findByRole('checkbox', { name: /Rødvin/ });
    expect(await axe(container)).toHaveNoViolations();
  });
});
