window.Clacca = window.Clacca || {};

(function (C) {
  'use strict';

  function round(n, dp) {
    const f = Math.pow(10, dp == null ? 2 : dp);
    return Math.round(n * f) / f;
  }

  function trimNum(n) {
    return String(round(n, 2));
  }

  /**
   * Accepts fractional ("4/6", "11-10"), "evens"/"evs", or decimal ("1.67") odds.
   * Returns { text, decimal } or null if it can't be read.
   */
  function parseOdds(input) {
    if (input == null) return null;
    const s = String(input).trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (['evens', 'evs', 'even', 'ev', '1/1'].includes(s)) {
      return { text: 'Evens', decimal: 2 };
    }
    let m = s.match(/^(\d+(?:\.\d+)?)[/-](\d+(?:\.\d+)?)$/);
    if (m) {
      const num = Number(m[1]);
      const den = Number(m[2]);
      if (!(num > 0) || !(den > 0)) return null;
      return { text: trimNum(num) + '/' + trimNum(den), decimal: round(num / den + 1, 4) };
    }
    m = s.match(/^\d+(?:\.\d+)?$/);
    if (m) {
      const dec = Number(s);
      if (!(dec > 1)) return null;
      return { text: dec.toFixed(2), decimal: round(dec, 4) };
    }
    return null;
  }

  function meetsMinimum(decimal, minDecimal) {
    return decimal >= minDecimal - 1e-9;
  }

  function formatDecimal(d) {
    return d == null ? '–' : Number(d).toFixed(2);
  }

  function formatMoney(n) {
    if (n == null || isNaN(n)) return '–';
    const sign = n < 0 ? '-' : '';
    const abs = Math.abs(n);
    return sign + '£' + abs.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  C.odds = { parseOdds, meetsMinimum, formatDecimal, formatMoney, round };
})(window.Clacca);
