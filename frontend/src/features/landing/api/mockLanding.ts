import type { LandingData } from '../../../lib/types';

/*
 * EKSEMPELDATA for frontend-utvikling før backend finnes.
 * Formen er identisk med svaret fra LANDING_QUERY. Tallene i `stats`
 * og `categories` tilsvarer omtrent X-Wines Full; vinene og dommene
 * er oppdiktet. Slettes når useLandingData kobles til Apollo.
 */
const now = Date.now();
const minutesAgo = (m: number) => new Date(now - m * 60_000).toISOString();

export const mockLandingData: LandingData = {
  stats: {
    wineCount: 100_646,
    communityRatingCount: 21_013_536,
    studentReviewCount: 1_284,
  },
  categories: [
    { type: 'RED', count: 54_014 },
    { type: 'WHITE', count: 30_187 },
    { type: 'SPARKLING', count: 8_011 },
    { type: 'ROSE', count: 4_872 },
    { type: 'DESSERT', count: 2_098 },
    { type: 'FORTIFIED', count: 1_464 },
  ],
  topRated: [
    {
      id: '111427',
      name: 'Chianti Classico Riserva',
      winery: 'Fattoria di Prova',
      country: 'Italia',
      type: 'RED',
      grapes: ['Sangiovese'],
      community: { average: 4.12, count: 8_412 },
      students: { average: 4.6, count: 23 },
    },
    {
      id: '100062',
      name: 'Mosel Riesling Kabinett',
      winery: 'Weingut Beispiel',
      country: 'Tyskland',
      type: 'WHITE',
      grapes: ['Riesling'],
      community: { average: 3.94, count: 12_345 },
      students: { average: 4.5, count: 41 },
    },
    {
      id: '135980',
      name: 'Cava Brut Nature',
      winery: 'Bodegas Ejemplo',
      country: 'Spania',
      type: 'SPARKLING',
      grapes: ['Macabeo', 'Xarel-lo', 'Parellada'],
      community: { average: 3.71, count: 5_203 },
      students: { average: 4.4, count: 17 },
    },
    {
      id: '128004',
      name: 'Côtes de Provence Rosé',
      winery: 'Domaine Exemple',
      country: 'Frankrike',
      type: 'ROSE',
      grapes: ['Grenache', 'Cinsault'],
      community: { average: 3.82, count: 3_990 },
      students: { average: 4.3, count: 12 },
    },
    {
      id: '119551',
      name: 'Malbec Reserva',
      winery: 'Bodega Muestra',
      country: 'Argentina',
      type: 'RED',
      grapes: ['Malbec'],
      community: { average: 3.88, count: 15_771 },
      students: { average: 4.3, count: 35 },
    },
    {
      id: '142310',
      name: 'Tawny Port 10 anos',
      winery: 'Quinta do Teste',
      country: 'Portugal',
      type: 'FORTIFIED',
      grapes: ['Touriga Nacional', 'Tinta Roriz'],
      community: { average: 4.21, count: 2_644 },
      students: { average: 4.2, count: 9 },
    },
  ],
  recentReviews: [
    {
      id: 'r-9012',
      rating: 5,
      comment: 'Overraskende god til pizza på hybelen. Frisk og lett, ikke for tung.',
      author: 'Student #4821',
      createdAt: minutesAgo(12),
      wine: { id: '111427', name: 'Chianti Classico Riserva', type: 'RED' },
    },
    {
      id: 'r-9011',
      rating: 4,
      comment: 'Litt søt, men passet perfekt til thaimat.',
      author: 'Student #1307',
      createdAt: minutesAgo(95),
      wine: { id: '100062', name: 'Mosel Riesling Kabinett', type: 'WHITE' },
    },
    {
      id: 'r-9010',
      rating: 3,
      comment: null,
      author: 'Student #0552',
      createdAt: minutesAgo(60 * 5),
      wine: { id: '119551', name: 'Malbec Reserva', type: 'RED' },
    },
    {
      id: 'r-9009',
      rating: 4,
      comment: 'Fine bobler for pengene. Kjøpt til bursdagsfeiring.',
      author: 'Student #3390',
      createdAt: minutesAgo(60 * 26),
      wine: { id: '135980', name: 'Cava Brut Nature', type: 'SPARKLING' },
    },
    {
      id: 'r-9008',
      rating: 2,
      comment: 'For tørr for min smak, men vennene mine likte den.',
      author: 'Student #2718',
      createdAt: minutesAgo(60 * 50),
      wine: { id: '128004', name: 'Côtes de Provence Rosé', type: 'ROSE' },
    },
  ],
};
