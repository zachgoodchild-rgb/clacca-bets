window.Clacca = window.Clacca || {};

// 2026/27 results for GW1-20, as recorded before the app existed. Placers weren't recorded.
(function (C) {
  'use strict';

  const ORDER = ['Alex', 'James', 'Oli', 'Sam', 'Tom', 'Will', 'Zach'];
  const W = 'won';
  const L = 'lost';

  const rows = [
    ['2026-08-15', 'weekend', [['Norwich', 2.00, L], ['Arsenal-Man City BTTS', 1.66, L], ['Bradford', 1.65, W], ['Middlesbrough', 1.48, W], ['Southampton', 2.05, L], ['Huddersfield', 1.60, W], ['Leyton Orient-Sheff Wed BTTS', 1.70, W]]],
    ['2026-08-22', 'weekend', [['Crystal Palace-Everton BTTS', 1.65, L], ['Southampton', 1.57, W], ['Wrexham-Watford BTTS', 1.65, W], ['Man City', 1.44, W], ['Middlesbrough', 2.00, L], ['Stockport', 1.53, L], ['Leicester', 1.53, L]]],
    ['2026-08-29', 'weekend', [['Tottenham-Newcastle BTTS', 1.53, L], ['Watford-Wrexham BTTS', 1.53, W], ['Charlton', 2.10, W], ['Man United-Ipswich BTTS', 1.80, W], ['York', 1.61, W], ['Lyon', 1.48, L], ['Chelsea-Brighton BTTS', 1.66, W]]],
    ['2026-09-05', 'weekend', [['Bristol Rovers', 1.66, W], ['Brighton-Leeds BTTS', 1.66, W], ['RB Leipzig', 1.75, L], ['Cherki score/assist', 1.44, L], ['Middlesbrough', 2.15, W], ['Huddersfield', 1.48, L], ['Brentford over 1 goal', 1.72, L]]],
    ['2026-09-12', 'weekend', [['Walsall', 1.72, L], ['Southampton-Bristol City BTTS', 1.61, W], ['Arsenal', 1.60, W], ['Chelsea -1 handicap', 1.61, L], ['Sheffield Wednesday', 1.61, L], ['Liverpool', 1.50, L], ['Man United-Man City BTTS', 1.44, L]]],
    ['2026-09-19', 'weekend', [['Norwich', 1.44, L], ['Sheffield Wed-Stockport BTTS', 1.44, L], ['Arsenal', 1.67, L], ['Celta Vigo', 1.75, W], ['Huddersfield', 1.50, L], ['Nottingham Forest', 1.60, L], ['Wrexham-Southampton BTTS', 1.53, W]]],
    ['2026-09-26', 'weekend', [['France', 1.36, W], ['Glenavon', 1.70, W], ['Germany', 1.40, L], ['England-Spain BTTS', 1.61, W], ['Plymouth', 1.60, L], ['Sweden', 1.48, W], ['Morocco -1 handicap', 1.40, W]]],
    ['2026-10-03', 'weekend', [['France', 1.45, L], ['Norway', 1.40, L], ['Montenegro', 1.72, W], ['Hungary', 2.05, W], ['Poland', 1.53, W], ['Belgium', 1.53, W], ['Ireland', 1.85, L]]],
    ['2026-10-10', 'weekend', [['Bradford', 1.53, L], ['Chelsea-Bournemouth BTTS', 1.50, W], ['Lazio', 1.60, W], ['Utrecht', 1.40, W], ['Stevenage', 2.00, W], ['Fulham-Bournemouth BTTS', 1.50, W], ['Celtic', 1.50, W]]],
    ['2026-10-17', 'weekend', [['Roma', 1.57, W], ['Wrexham', 1.53, W], ['Man City (-1)', 1.66, L], ['Southampton', 1.44, L], ['Arsenal', 1.61, W], ['Swansea-West Ham BTTS', 1.61, L], ['Brighton over 1 goal', 1.50, W]]],
    ['2026-10-20', 'midweek', [['Wolves', 1.55, L], ['Liverpool', 1.57, W], ['Huddersfield', 1.50, W], ['Napoli', 1.72, W], ['Porto', 1.50, L], ['Real Betis', 1.53, W], ['Bayer Leverkusen (-1)', 1.57, W]]],
    ['2026-10-24', 'weekend', [['Lazio', 1.48, W], ['Reading', 1.55, W], ['Celtic', 1.61, W], ['Arsenal', 1.44, W], ['Barnet', 1.66, L], ['Chelsea', 1.90, L], ['Blackburn-Wrexham BTTS', 1.83, L]]],
    ['2026-10-31', 'weekend', [['Roma', 1.53, W], ['Bournemouth', 2.05, W], ['Man City', 1.67, L], ['Lazio', 1.40, W], ['Aston Villa', 2.05, L], ['Celtic', 1.40, L], ['Isak shot on target', 1.40, L]]],
    ['2026-11-07', 'weekend', [['Hoffenheim', 1.60, W], ['RB Leipzig', 1.42, W], ['PSG (-1)', 1.50, L], ['Freiburg', 1.48, W], ['West Ham', 1.61, L], ['Brighton', 1.90, W], ['Southampton', 1.57, L]]],
    ['2026-11-14', 'weekend', [['Almeria', 1.66, W], ['Salford', 1.57, L], ['Spain-England BTTS', 1.61, W], ['Sweden', 1.50, W], ['Hungary', 2.50, W], ['Austria', 1.60, W], ['Portugal', 1.50, L]]],
    ['2026-11-21', 'weekend', [['Atletico', 1.55, W], ['Chelsea-Leeds BTTS', 1.75, W], ['Tottenham', 1.48, W], ['Middlesbrough', 1.38, W], ['Brighton', 1.50, L], ['Bournemouth', 1.90, W], ['Real Madrid (-1)', 1.50, L]]],
    ['2026-11-25', 'midweek', [['Boca Juniors', 1.44, W], ['Inter Milan', 1.33, W], ['Liverpool', 1.67, W], ['PSG', 1.44, L], ['Besiktas (-1)', 1.50, L], ['Bayern', 1.62, L], ['Sporting-Man United BTTS', 1.36, W]]],
    ['2026-11-28', 'weekend', [['Madgeburg', 1.55, W], ['Stockport', 1.30, L], ['Birmingham', 1.48, L], ['Frosinone', 1.42, W], ['Salford', 1.45, L], ['Leeds', 1.45, W], ['Man United-Brentford BTTS', 1.50, L]]],
    ['2026-12-05', 'weekend', [['RB Leipzig', 1.55, L], ['Aston Villa', 1.66, L], ['Newcastle', 1.80, L], ['Lille', 1.40, L], ['Leeds', 1.42, W], ['Bournemouth', 1.36, L], ['Luton', 1.55, W]]],
    ['2026-12-12', 'weekend', [['Real Betis', 1.45, L], ['Luton', 1.45, L], ['Oxford United', 1.55, W], ['Brighton', 1.70, L], ['Huddersfield', 1.50, W], ['Wolves', 1.45, L], ['Liverpool + Wirtz SOT', 2.62, L]]]
  ];

  const gameweeks = rows.map(([date, type, legs], i) => {
    const picks = {};
    legs.forEach(([selection, decimal, result], j) => {
      picks[ORDER[j]] = { selection, match: '', oddsText: decimal.toFixed(2), decimal, result };
    });
    return { id: 'seed-2627-gw' + (i + 1), number: i + 1, date, type, placer: '', picks };
  });

  C.store.registerSeed({ season: '2026/27', gameweeks });
})(window.Clacca);
