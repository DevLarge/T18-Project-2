import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import type { MockLink } from '@apollo/client/testing';
import { axe } from 'vitest-axe';
import { renderWithRouter } from '../../../test/render';
import { SUGGESTIONS_QUERY } from '../api/suggestionsQuery';
import { HeroSearch } from './HeroSearch';

interface Variables {
  search: string;
  first: number;
}

const wine = (id: number, name: string) => ({
  __typename: 'Wine',
  id: String(id),
  name,
  type: 'Red',
  wineryName: 'Produsent',
  country: 'France',
  countryCode: 'FR',
});

const WINES = [wine(1, 'Pinot Noir Reserve'), wine(2, 'Haven Pinot Noir'), wine(3, 'Pinot Grigio')];

/** Answers every suggestion request. «finnesikke» gives no wines. */
function suggestionsMock({ fails = false } = {}) {
  const resolver = vi.fn((variables: Variables) => {
    const wines = variables.search === 'finnesikke' ? [] : WINES.slice(0, variables.first);
    return {
      data: {
        wines: {
          __typename: 'WineConnection',
          totalCount: wines.length === 0 ? 0 : 42,
          edges: wines.map((node) => ({ __typename: 'WineEdge', node })),
        },
      },
    };
  });
  const mock: MockLink.MockedResponse = {
    request: { query: SUGGESTIONS_QUERY, variables: () => true },
    maxUsageCount: Number.POSITIVE_INFINITY,
    ...(fails
      ? { error: new Error('Nede') }
      : { result: (variables) => resolver(variables as Variables) }),
  };
  return { mock, resolver };
}

function renderSearch(mocks: MockLink.MockedResponse[] = [suggestionsMock().mock]) {
  return renderWithRouter(<HeroSearch />, { mocks });
}

const combobox = () => screen.getByRole('combobox', { name: 'Hva har du lyst til å smake?' });
const location = () => screen.getByTestId('location');

describe('HeroSearch – forslag', () => {
  it('spør ikke API-et før brukeren har skrevet to tegn', async () => {
    const { mock, resolver } = suggestionsMock();
    const { user } = renderSearch([mock]);

    await user.type(combobox(), 'p');
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(resolver).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('henter fem forslag én gang etter at brukeren har skrevet ferdig', async () => {
    const { mock, resolver } = suggestionsMock();
    const { user } = renderSearch([mock]);

    await user.type(combobox(), 'pinot');

    expect(await screen.findByRole('option', { name: /Pinot Noir Reserve/ })).toBeInTheDocument();
    expect(resolver).toHaveBeenCalledOnce();
    expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ search: 'pinot', first: 5 }));
    expect(combobox()).toHaveAttribute('aria-expanded', 'true');
  });

  it('sender ordene slik brukeren skrev dem, så «noir pinot» også gir treff', async () => {
    const { mock, resolver } = suggestionsMock();
    const { user } = renderSearch([mock]);

    await user.type(combobox(), 'noir pinot');

    await screen.findByRole('option', { name: /Haven Pinot Noir/ });
    expect(resolver).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'noir pinot' }));
  });

  it('viser type, land og produsent på norsk under navnet', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot');

    const option = await screen.findByRole('option', { name: /Pinot Grigio/ });
    expect(option).toHaveTextContent('Rødvin · Frankrike · Produsent');
  });

  it('forteller skjermlesere hvor mange forslag det er', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot');

    await screen.findByRole('option', { name: /Pinot Grigio/ });
    expect(screen.getByTestId('suggestions-status')).toHaveTextContent(
      '3 forslag. Bruk piltastene for å velge.',
    );
  });

  it('har «Se alle treff» som siste valg, med antall', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot');

    await screen.findByRole('option', { name: /Pinot Grigio/ });
    expect(screen.getAllByRole('option').at(-1)).toHaveTextContent('Se alle 42 treff for «pinot»');
  });
});

describe('HeroSearch – valg', () => {
  it('går til vinen med piltaster og Enter', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot');
    await screen.findByRole('option', { name: /Pinot Grigio/ });

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(location()).toHaveTextContent('/vin/2');
  });

  it('går til vinen ved klikk', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot');

    await user.click(await screen.findByRole('option', { name: /Pinot Grigio/ }));

    expect(location()).toHaveTextContent('/vin/3');
  });

  it('åpner alle treff på søkesiden fra det siste valget', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot');

    await user.click(await screen.findByRole('option', { name: /Se alle 42 treff/ }));

    expect(location()).toHaveTextContent('/sok?q=pinot');
  });

  it('søker som før med Enter når ingen forslag er valgt', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot noir');
    await screen.findByRole('option', { name: /Pinot Grigio/ });

    await user.keyboard('{Enter}');

    expect(location()).toHaveTextContent('/sok?q=pinot+noir');
  });

  it('søker også med knappen', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'barolo');

    await user.click(screen.getByRole('button', { name: 'Søk' }));

    expect(location()).toHaveTextContent('/sok?q=barolo');
  });

  it('lukker forslagene med Escape og beholder teksten', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'pinot');
    await screen.findByRole('option', { name: /Pinot Grigio/ });

    await user.keyboard('{Escape}');

    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(combobox()).toHaveValue('pinot');
  });
});

describe('HeroSearch – tilstander', () => {
  it('viser bare «Se alle treff» når ingen viner passer', async () => {
    const { user } = renderSearch();
    await user.type(combobox(), 'finnesikke');

    await waitFor(() =>
      expect(screen.getByTestId('suggestions-status')).toHaveTextContent('Ingen forslag.'),
    );
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Søk etter «finnesikke»');
  });

  it('stopper ikke søket når forslagene feiler', async () => {
    const { user } = renderSearch([suggestionsMock({ fails: true }).mock]);
    await user.type(combobox(), 'pinot');
    await new Promise((resolve) => setTimeout(resolve, 400));

    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(location()).toHaveTextContent('/sok?q=pinot');
  });

  it('har ingen axe-brudd med åpne forslag', async () => {
    const { user, container } = renderSearch();
    await user.type(combobox(), 'pinot');
    const listbox = await screen.findByRole('listbox');
    await within(listbox).findAllByRole('option');

    expect(await axe(container)).toHaveNoViolations();
  });
});
