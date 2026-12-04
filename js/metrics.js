// Focus metrics. Reads data/metrics.json (same pattern as
// protocol.json: one file, edit it and push to add a day) and renders the
// three metric cards. To change what's tracked, edit CARDS below — the
// rendering is generic per block.

import { renderMetricChart } from './chart.js';

const DATA_URL = 'data/metrics.json';

// The chart/day-count ages up in 15-day steps (30 -> 45 -> 60 -> 75 -> 90
// -> 105 -> ...) as the days actually run past each threshold, with no
// ceiling: it kept going past the original 90 days, per request.
// Starting the floor at 30 (not 15) keeps an early, mostly-empty chart
// from looking tiny on day 1 — same visual starting point as before.
const STEP_DAYS = 15;
const MIN_TOTAL_DAYS = 30;

// direction: 'up-is-good' or 'down-is-good' — drives the Higher/Lower is
// better tag.
// colorVar: next unused slot in the app's fixed categorical order
// (css/style.css --series-1..4) — never reassign/cycle these. --series-3
// is currently unused (freed when PVT lapses was dropped) — leave it open
// for the next metric rather than reusing it by renumbering the others.
const CARDS = [
  {
    title: 'Digit Span',
    link: 'https://humanbenchmark.now/tests/digit-span',
    subtitle: 'Average over 3 trials',
    status: 'Stopped after Day 90',
    // No longer measured: this chart's x-axis stays framed at Day 1..endDay
    // instead of growing with the day counter like Minutes of Focus does.
    endDay: 90,
    blocks: [{ key: 'digitSpan', label: 'Digit Span', unit: '', direction: 'up-is-good', colorVar: '--series-1' }],
  },
  {
    title: 'PVT',
    link: 'https://pvt.gonzaga.edu/',
    subtitle: 'Average over three 3-minute trials',
    status: 'Stopped after Day 90',
    // No longer measured: this chart's x-axis stays framed at Day 1..endDay
    // instead of growing with the day counter like Minutes of Focus does.
    endDay: 90,
    blocks: [{ key: 'pvtRt', label: 'Reaction Time', unit: 'ms', direction: 'down-is-good', colorVar: '--series-2' }],
  },
  {
    title: 'Minutes of Focus',
    subtitle: 'Per day',
    // zeroBase: y-axis starts at 0 so bar height is proportional — 90 min
    // sits exactly twice as high as 45 min.
    blocks: [{ key: 'focusMinutes', label: 'Minutes of Focus', unit: 'min', direction: 'up-is-good', colorVar: '--series-4', zeroBase: true }],
  },
];

async function loadMetrics() {
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error('Failed to load metrics.json');
  return res.json();
}

function fmtDate(iso) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// N itself grows in 15-day steps as the days run on (30 -> 45 -> ... -> 90
// -> 105 -> ...), with no ceiling — see the constants above.
function adaptiveTotalDays(rawDay) {
  return Math.max(MIN_TOTAL_DAYS, Math.ceil(rawDay / STEP_DAYS) * STEP_DAYS);
}

// Day X of N, from today vs. the start date (Day 1). Before the start date
// it's Day 0. Returns `total` alongside the label text so the chart's x-axis
// (see renderMetricChart's maxDay) can stay in lockstep with this same N,
// rather than each metric card picking its own independently.
function computeDayInfo(startDate) {
  const start = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return { text: '', total: MIN_TOTAL_DAYS };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((today - start) / 86400000);
  const rawDay = diffDays + 1;
  const total = adaptiveTotalDays(rawDay);
  const day = Math.max(0, rawDay);
  return { text: `Day ${day} of ${total}`, total };
}

// Full Day 1..totalDays series for one metric key (or further, if an entry
// is ever dated past it), filling in null for any day with no entry (not
// reached yet, or the field was missed or no longer measured that day);
// renderMetricChart's maxDay decides how much of this is actually shown.
function seriesFor(entries, key, totalDays) {
  const byDay = new Map(entries.map((e) => [e.day, e]));
  const lastDay = Math.max(totalDays, ...entries.map((e) => e.day));
  const points = [];
  for (let day = 1; day <= lastDay; day++) {
    const entry = byDay.get(day);
    points.push({
      day,
      date: entry ? entry.date : null,
      value: entry && entry[key] != null ? entry[key] : null,
      note: entry && entry.notes ? entry.notes[key] : null,
    });
  }
  return points;
}

function renderBlock(block, points, { showLabel, totalDays }) {
  const wrap = document.createElement('div');
  wrap.className = 'metric-block';

  if (showLabel) {
    const label = document.createElement('h4');
    label.className = 'metric-block-label';
    label.textContent = block.unit ? `${block.label} (${block.unit})` : block.label;
    wrap.appendChild(label);
  }

  const head = document.createElement('div');
  head.className = 'metric-block-head';

  const current = document.createElement('div');
  current.className = 'metric-current';

  const known = points.filter((p) => p.value != null);
  const latest = known.length ? known[known.length - 1] : null;

  const valueEl = document.createElement('span');
  valueEl.className = 'metric-current-value';
  valueEl.textContent = !latest ? '—' : block.unit ? `${latest.value} ${block.unit}` : `${latest.value}`;

  current.appendChild(valueEl);
  head.appendChild(current);

  const tag = document.createElement('span');
  tag.className = 'metric-direction-tag';
  tag.textContent = block.direction === 'up-is-good' ? 'Higher is better' : 'Lower is better';
  head.appendChild(tag);

  wrap.appendChild(head);

  const chartWrap = document.createElement('div');
  chartWrap.className = 'metric-chart-wrap';
  chartWrap.innerHTML = `
    <div class="chart-empty">No entries yet.</div>
    <svg class="chart-svg" viewBox="0 0 560 180" preserveAspectRatio="none"></svg>
    <div class="chart-tooltip"></div>
  `;
  wrap.appendChild(chartWrap);

  const svg = chartWrap.querySelector('.chart-svg');
  const empty = chartWrap.querySelector('.chart-empty');
  const hasChart = renderMetricChart(svg, points, { colorVar: block.colorVar, unit: block.unit, maxDay: totalDays, zeroBase: block.zeroBase });
  svg.style.display = hasChart ? '' : 'none';
  empty.style.display = hasChart ? 'none' : '';

  return wrap;
}

function renderCard(card, entries, totalDays) {
  const section = document.createElement('section');
  section.className = 'metric-card';

  const title = document.createElement('h3');
  title.className = 'metric-card-title';
  title.textContent = card.title;
  if (card.link) {
    const link = document.createElement('a');
    link.className = 'metric-card-link';
    link.href = card.link;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Take test ↗';
    title.appendChild(link);
  }
  section.appendChild(title);

  // A metric that is no longer measured says so right under its title.
  if (card.status) {
    const status = document.createElement('div');
    status.className = 'metric-card-status';
    status.textContent = card.status;
    section.appendChild(status);
  }

  if (card.subtitle) {
    const subtitle = document.createElement('div');
    subtitle.className = 'metric-card-subtitle';
    subtitle.textContent = card.subtitle;
    section.appendChild(subtitle);
  }

  const showLabel = card.blocks.length > 1;
  const cardDays = card.endDay || totalDays;
  card.blocks.forEach((block) => {
    section.appendChild(renderBlock(block, seriesFor(entries, block.key, cardDays), { showLabel, totalDays: cardDays }));
  });

  return section;
}

async function renderMetrics() {
  const dayIndicator = document.getElementById('day-indicator');
  const updatedEl = document.getElementById('metrics-updated');
  const cardsRoot = document.getElementById('metric-cards');

  try {
    const data = await loadMetrics();
    const { text: dayText, total: totalDays } = computeDayInfo(data.startDate);
    dayIndicator.textContent = dayText;
    updatedEl.textContent = data.lastUpdated ? `Data last updated: ${fmtDate(data.lastUpdated)}` : '';
    cardsRoot.innerHTML = '';
    const entries = data.entries || [];
    CARDS.forEach((card) => cardsRoot.appendChild(renderCard(card, entries, totalDays)));
  } catch (err) {
    console.error(err);
    dayIndicator.textContent = '';
    updatedEl.textContent = '';
    cardsRoot.innerHTML = '<p class="protocol-error">Couldn’t load the metrics.</p>';
  }
}

renderMetrics();
