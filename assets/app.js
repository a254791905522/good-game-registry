export function toSummaryItems(index) {
  return [
    ['Games', String(index.gameCount)],
    ['Generated', index.generatedAt]
  ];
}

export function toTableColumns() {
  return ['Bundle ID', 'GitHub', 'Vercel'];
}

export function toBundleIdCell(game) {
  const text = game.bundleId ?? 'Unresolved Bundle ID';
  return { text, title: text };
}

export function toLinkCell(url, label) {
  if (!url) {
    return { text: '—', href: null, title: '' };
  }

  try {
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return { text: '—', href: null, title: '' };
    }
  } catch {
    return { text: '—', href: null, title: '' };
  }

  return { text: label, href: url, title: url };
}

export function toTableRow(game) {
  return [
    toBundleIdCell(game),
    toLinkCell(game.githubUrl, 'GitHub'),
    toLinkCell(game.vercelUrl, 'Vercel')
  ];
}

function parseGroupDate(title) {
  if (!/^\d{2}\/\d{2}\/\d{2}$/.test(title)) {
    return null;
  }

  const [year, month, day] = title.split('/').map(Number);
  return new Date(Date.UTC(2000 + year, month - 1, day));
}

export function compareGameGroups(left, right) {
  if (left.title === 'Existing' && right.title === 'Existing') {
    return 0;
  }

  if (left.title === 'Existing') {
    return -1;
  }

  if (right.title === 'Existing') {
    return 1;
  }

  const leftDate = parseGroupDate(left.title);
  const rightDate = parseGroupDate(right.title);

  if (leftDate && rightDate) {
    return rightDate - leftDate;
  }

  return left.title.localeCompare(right.title);
}

export function toGameGroups(games) {
  const groups = new Map();

  for (const game of games) {
    const title = game.addedDate || 'Existing';
    const existingGames = groups.get(title) ?? [];
    existingGames.push(game);
    groups.set(title, existingGames);
  }

  return [...groups.entries()]
    .map(([title, groupedGames]) => ({ title, games: groupedGames }))
    .sort(compareGameGroups);
}

function renderSummary(index, target) {
  const section = document.createElement('section');
  section.className = 'summary-strip';

  for (const [label, value] of toSummaryItems(index)) {
    const item = document.createElement('div');
    item.className = 'summary-item';

    const term = document.createElement('span');
    term.className = 'summary-label';
    term.textContent = label;

    const data = document.createElement('strong');
    data.className = 'summary-value';
    data.textContent = value;

    item.append(term, data);
    section.append(item);
  }

  target.replaceChildren(section);
}

function buildTableHead() {
  const thead = document.createElement('thead');
  const row = document.createElement('tr');

  for (const column of toTableColumns()) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = column;
    row.append(cell);
  }

  thead.append(row);
  return thead;
}

function buildTableBody(games) {
  const tbody = document.createElement('tbody');

  for (const game of games) {
    const tr = document.createElement('tr');

    for (const [index, cell] of toTableRow(game).entries()) {
      const td = document.createElement('td');

      if (index === 0) {
        td.className = 'bundle-cell';
        td.textContent = cell.text;
        td.title = cell.title;
      } else if (cell.href) {
        const link = document.createElement('a');
        link.className = 'table-link';
        link.href = cell.href;
        link.target = '_blank';
        link.rel = 'noreferrer';
        link.textContent = cell.text;
        link.title = cell.title;
        td.append(link);
      } else {
        td.className = 'empty-cell';
        td.textContent = cell.text;
      }

      tr.append(td);
    }

    tbody.append(tr);
  }

  return tbody;
}

function renderGames(index, target) {
  const sections = toGameGroups(index.games).map((group) => {
    const section = document.createElement('section');
    section.className = 'game-group';

    const heading = document.createElement('h2');
    heading.className = 'game-group-title';
    heading.textContent = group.title;

    const wrapper = document.createElement('div');
    wrapper.className = 'table-panel';

    const table = document.createElement('table');
    table.className = 'game-table';
    table.append(buildTableHead(), buildTableBody(group.games));

    wrapper.append(table);
    section.append(heading, wrapper);
    return section;
  });

  target.replaceChildren(...sections);
}

async function bootstrap() {
  const summaryRoot = document.querySelector('[data-summary]');
  const listRoot = document.querySelector('[data-game-list]');
  const stateRoot = document.querySelector('[data-state]');

  try {
    const response = await fetch('./data/games.json');
    if (!response.ok) {
      throw new Error('Unable to load games.json. Run the local indexing task first.');
    }

    const index = await response.json();
    stateRoot.textContent = '';
    renderSummary(index, summaryRoot);

    if (!index.games.length) {
      listRoot.replaceChildren();
      stateRoot.textContent = 'No game projects were detected.';
      return;
    }

    renderGames(index, listRoot);
  } catch (error) {
    stateRoot.textContent = error.message;
  }
}

if (typeof document !== 'undefined') {
  bootstrap();
}
