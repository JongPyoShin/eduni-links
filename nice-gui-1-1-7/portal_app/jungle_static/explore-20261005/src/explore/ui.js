// Landmarks and footprints show what already happened, never the answer route.
export const DIRECTION_CLUES = Object.freeze({
  'clue-exp-coach-space-easy': {
    description:'지도 위가 북쪽. 가운데 줄 왼쪽에 캠프, 그 오른쪽에 우물, 우물 바로 위에 텐트.',
    cells:['','⛺ 텐트','','🚩 캠프','💧 우물','','','',''],
  },
  'clue-exp-coach-space-easy-retry': {
    description:'지도 위가 북쪽. 가운데 줄에 왼쪽부터 표지판과 나무. 표지판 아래에 바위.',
    cells:['','','','🪧 표지판','🌳 나무','','🪨 바위','',''],
  },
  'clue-exp-coach-space-challenge': {
    description:'지도 위가 북쪽. 가운데 줄에 출발점. 그 바로 오른쪽에 발자국이 있는 지금 위치.',
    cells:['','','','🚩 출발','👣 지금','','','',''],
  },
  'clue-exp-coach-space-challenge-retry': {
    description:'지도 위가 북쪽. 가운데 세로줄의 위에서부터 출발점, 지나온 칸, 지금 위치.',
    cells:['','🚩 출발','','','👣 지나옴','','','👣 지금',''],
  },
});


export const TRACK_CLUES = Object.freeze({
  riverTracks: {
    label:'큰 발자국의 테두리가 작은 발자국 아래에서 끊겨요.',
    legend:'왼쪽: 큰 발자국 · 오른쪽: 작은 발자국',
    art:'<g fill="#ad7954" stroke="#633e26" stroke-width="2.4"><ellipse cx="94" cy="50" rx="48" ry="20" transform="rotate(-8 94 50)"/><ellipse cx="56" cy="28" rx="9" ry="6"/><ellipse cx="75" cy="23" rx="8" ry="6"/><ellipse cx="93" cy="22" rx="7" ry="6"/></g><g fill="#634536" stroke="#f8e5be" stroke-width="2.8"><ellipse cx="136" cy="53" rx="25" ry="12" transform="rotate(18 136 53)"/><circle cx="121" cy="36" r="4"/><circle cx="133" cy="34" r="4"/><circle cx="145" cy="37" r="4"/></g>',
  },
  'riverTracks-retry': {
    label:'수레바퀴의 두 줄과 빗금이 장화 자국 안에서 끊기고 반대편에 다시 보여요.',
    legend:'가로 줄무늬: 수레바퀴 · 비스듬한 모양: 장화',
    art:'<g fill="none" stroke="#835537" stroke-width="3" stroke-linecap="round"><path d="M22 32h169M22 61h169M37 34l9 24m10-24 9 24m10-24 9 24m10-24 9 24m10-24 9 24m10-24 9 24m10-24 9 24m10-24 9 24"/></g><g transform="rotate(18 111 44)" stroke="#f8e5be" stroke-width="2.8" fill="#60493d"><rect x="96" y="12" rx="10" width="31" height="48"/><rect x="99" y="61" rx="5" width="24" height="18"/></g>',
  },
});

export function createUI(onAction) {
  const portrait = name => /^\d+\.webp$/.test(name || '') ? `../assets/pokemon-dex/${name}`
    : /^(?:\d+|[a-z]+(?:-[a-z]+)*-front-hd)\.png$/.test(name || '') ? `../assets/pokemon/${name}` : null;
  const panel = document.querySelector('#panel');
  const closeButton = document.querySelector('#panel-close');
  const prompt = document.querySelector('#panel-body');
  prompt.tabIndex = -1;
  const reveal = document.createElement('div');
  reveal.className = 'evolution-reveal';
  reveal.hidden = true;
  prompt.before(reveal);
  const growth = document.createElement('p');
  growth.className = 'care-growth';
  growth.hidden = true;
  prompt.after(growth);
  const tabs = document.querySelector('#panel-tabs');
  const search = document.querySelector('#panel-search');
  const cards = document.querySelector('#panel-cards');
  const guide = document.createElement('details');
  guide.id = 'panel-guide';
  const guideTitle = document.createElement('summary');
  guideTitle.textContent = '미션 진행 방법';
  const guideText = document.createElement('p');
  guide.append(guideTitle, guideText);
  guide.hidden = true;
  panel.querySelector('.card').append(guide);
  const background = [...document.querySelectorAll('#world, .hud, .controls, .hint')].map(element => [element, element.inert]);
  const setModal = open => { for (const [element, previous] of background) element.inert = open || previous; };
  let previousFocus = null;
  let companionOpen = false;
  const close = () => onAction({ type: 'CLOSE' });
  closeButton.addEventListener('click', close);
  const keydown = (event) => {
    if (companionOpen || event.target?.closest?.('#eduni-companion-layer')) return;
    if (panel.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab') return;
    const buttons = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), summary')]
      .filter(element => element.getClientRects().length);
    if (!buttons.length) return;
    const first = buttons[0], last = buttons.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  const onCompanionVisibility = event => { companionOpen = !!event.detail?.open; };
  document.addEventListener('keydown', keydown);
  window.addEventListener('eduni-companion-visibility', onCompanionVisibility);
  return {
    render(view) {
      const wasHidden = panel.hidden;
      panel.hidden = !view;
      const card = panel.querySelector('.card');
      if (card) card.scrollTop = 0;
      panel.dataset.layout = view?.layout || '';
      panel.dataset.question = String(!!view?.question);
      panel.dataset.quizFeedback = String(!!view?.quizFeedback);
      panel.dataset.cards = String(!!(view?.cards?.length));
      guide.hidden = !view?.guide;
      guide.open = false;
      guideText.textContent = view?.guide || '';
      setModal(!!view);
      if (!view) { if (!wasHidden) previousFocus?.focus?.(); return; }
      if (wasHidden) previousFocus = document.activeElement;
      for (const [id, value] of Object.entries({ 'panel-title': view.title, 'panel-body': view.body, 'panel-icon': view.icon || '🐦', 'panel-kicker': view.kicker || '' })) {
        document.getElementById(id).textContent = value || '';
      }
      growth.textContent = view.growth || '';
      growth.hidden = !view.growth;
      reveal.replaceChildren();
      reveal.hidden = !view.evolutionReveal;
      reveal.classList.remove('is-revealing');
      if (view.evolutionReveal) {
        const stages = document.createElement('div');
        stages.className = 'evolution-stages';
        for (const entry of view.evolutionReveal) {
          const stage = document.createElement('figure');
          const src = portrait(entry.portrait);
          if (src) {
            const image = document.createElement('img');
            image.src = src;
            image.alt = '';
            image.width = image.height = 88;
            stage.append(image);
          }
          const caption = document.createElement('figcaption');
          caption.textContent = entry.name;
          stage.append(caption);
          stages.append(stage);
        }
        const controls = document.createElement('div');
        controls.className = 'evolution-animation-controls';
        const finish = () => reveal.classList.remove('is-revealing');
        const play = () => {
          finish();
          void stages.offsetWidth;
          reveal.classList.add('is-revealing');
        };
        for (const [label, action] of [['다시 보기', play], ['건너뛰기', finish]]) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = label;
          button.addEventListener('click', action);
          controls.append(button);
        }
        stages.addEventListener('animationend', event => {
          if (event.animationName === 'evolution-appear') finish();
        });
        reveal.append(stages, controls);
        play();
      }
      if (view.observation) {
        const notes = document.createElement('span');
        notes.className = 'observation-notes';
        for (const [label, clue] of view.observation) {
          const row = document.createElement('span');
          const heading = document.createElement('strong');
          heading.textContent = label;
          row.append(heading, clue);
          notes.append(row);
        }
        prompt.prepend(notes);
      }
      const tracks = TRACK_CLUES[view.trackClue];
      if (tracks) {
        const clue = document.createElement('span');
        clue.className = 'track-clue';
        const sketch = document.createElementNS('http://www.w3.org/2000/svg','svg');
        sketch.setAttribute('viewBox','0 0 212 88');
        sketch.setAttribute('role','img');
        sketch.setAttribute('aria-label',tracks.label);
        sketch.innerHTML = tracks.art;
        const legend = document.createElement('small');
        legend.textContent = tracks.legend;
        clue.append(sketch,legend);
        prompt.prepend(clue);
      }
      const directionClue = DIRECTION_CLUES[view.questionId];
      if (directionClue) {
        const map = document.createElement('span');
        map.className = 'direction-clue';
        map.setAttribute('role','img');
        map.setAttribute('aria-label',directionClue.description);
        const north = document.createElement('strong');
        north.textContent = '↑ 북쪽';
        const grid = document.createElement('span');
        grid.className = 'direction-grid';
        for (const label of directionClue.cells) {
          const cell = document.createElement('span');
          if (label) cell.className = 'is-place';
          cell.textContent = label;
          grid.append(cell);
        }
        map.append(north,grid);
        prompt.prepend(map);
      }
      if (view.pattern) {
        const example = document.createElement('span');
        example.className = 'firefly-pattern';
        const blank = [...view.pattern.slice(0,-1),'?'];
        for (const [label, lights] of [['먼저',view.pattern],['다시',blank]]) {
          const row = document.createElement('span');
          row.setAttribute('role','img');
          row.setAttribute('aria-label', label + ': ' + lights.map(light => light === '?' ? '물음표' : light).join(', '));
          row.textContent = label + '  ' + lights.map(light => ({짧게:'●',길게:'━'})[light] || light).join('   ');
          example.append(row);
        }
        prompt.prepend(example);
      }
      if (portrait(view.image)) {
        const image = document.createElement('img'); image.src = portrait(view.image); image.alt = '';
        image.width = image.height = view.layout === 'dex-detail' ? 200 : view.layout === 'pokemon-question' ? 44
          : view.layout === 'mission-detail' ? 52 : 72;
        image.style.cssText = `width:${image.width}px;height:${image.height}px;max-width:100%;object-fit:contain`;
        document.querySelector('#panel-icon').replaceChildren(image);
      }
      const types = document.querySelector('#panel-types');
      types.replaceChildren(); types.hidden = !view.dexTypes;
      for (const type of view.dexTypes || []) {
        const chip = document.createElement('span'); chip.textContent = type; types.append(chip);
      }
      tabs.replaceChildren();
      tabs.hidden = !view.tabs?.length;
      for (const item of view.tabs || []) {
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = item.label; button.setAttribute('aria-pressed', String(!!item.selected));
        button.addEventListener('click', () => onAction(item.action)); tabs.append(button);
      }
      const searchFocused = document.activeElement?.closest?.('#panel-search');
      const searchPosition = searchFocused?.selectionStart;
      search.replaceChildren(); search.hidden = !view.search;
      if (view.search) {
        const input = document.createElement('input'); input.type = 'search';
        input.setAttribute('aria-label', view.search.placeholder);
        input.placeholder = view.search.placeholder; input.value = view.search.value || '';
        input.addEventListener('input', () => onAction({ type: view.search.actionType, query: input.value }));
        search.append(input);
      }
      cards.replaceChildren();
      cards.hidden = !view.cards?.length;
      for (const item of view.cards || []) {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'panel-card';
        button.disabled = !item.action;
        button.style.setProperty('--card-tint', item.tint || '#f0f4e5');
        button.dataset.silhouette = String(!!item.silhouette);
        if (item.statusKind) button.dataset.status = item.statusKind;
        if (item.selected !== undefined) button.setAttribute('aria-pressed', String(!!item.selected));
        const icon = document.createElement(portrait(item.image) ? 'img' : 'span'); icon.className = 'panel-card-icon';
        if (icon.tagName === 'IMG') {
          icon.src = portrait(item.image); icon.alt = ''; icon.width = icon.height = item.number ? 72 : 36; icon.loading = 'lazy';
          icon.style.cssText = `width:100%;height:${icon.height}px;object-fit:contain`;
        } else if (item.ballStyle) {
          icon.classList.add('ball-icon');
          icon.dataset.ballStyle = item.ballStyle;
          icon.style.setProperty('--ball-color', item.ballColor);
          icon.setAttribute('aria-hidden', 'true');
        } else icon.textContent = item.icon || '🌿';
        const number = document.createElement('span'); number.className = 'panel-card-number'; number.textContent = `No.${String(item.number).padStart(4, '0')}`;
        const title = document.createElement('span'); title.className = 'panel-card-title'; title.textContent = item.title;
        const detail = document.createElement('span'); detail.className = 'panel-card-detail'; detail.textContent = item.detail || '';
        const status = document.createElement('span'); status.className = 'panel-card-status'; status.textContent = item.status || '';
        button.append(...(item.number ? [number] : []), icon, title, detail, ...(item.status ? [status] : []));
        button.addEventListener('click', () => onAction(item.action)); cards.append(button);
      }
      const evolution = document.querySelector('#panel-evolutions');
      evolution.replaceChildren(); evolution.hidden = !view.evolutionPaths;
      if (view.evolutionPaths) {
        const heading = document.createElement('h3'); heading.textContent = '진화 경로'; evolution.append(heading);
        const makeForm = form => {
          const item = document.createElement('button'); item.type = 'button'; item.className = 'dex-evolution-form'; item.textContent = form.name;
          const image = /^\d+-\d+\.webp$/.test(form.formImage || '')
            ? `../assets/pokemon-forms/${form.formImage}` : portrait(form.image);
          if (image) {
            const img = document.createElement('img'); img.src = image; img.alt = ''; img.loading = 'lazy'; img.width = img.height = 52; item.prepend(img);
          }
          item.disabled = !form.id;
          item.addEventListener('click', () => onAction({ type:'POKEMON_DEX_SELECT', id:form.id }));
          return item;
        };
        const paths = view.evolutionPaths;
        let shared = 0;
        while (paths.every(path => path[shared]?.id && path[shared].id === paths[0][shared]?.id)) shared++;
        const common = document.createElement('div'); common.className = 'dex-evolution-route';
        paths[0].slice(0, shared).forEach((form, index) => {
          if (index) { const arrow = document.createElement('span'); arrow.textContent = '→'; common.append(arrow); }
          common.append(makeForm(form));
        });
        evolution.append(common);
        if (paths.some(path => path.length > shared)) {
          const branches = document.createElement('div'); branches.className = 'dex-evolution-branches';
          for (const path of paths) {
            const route = document.createElement('div'); route.className = 'dex-evolution-route';
            path.slice(shared).forEach((form, index) => {
              if (index) { const arrow = document.createElement('span'); arrow.textContent = '→'; route.append(arrow); }
              route.append(makeForm(form));
            });
            branches.append(route);
          }
          evolution.append(branches);
        }
      }
      const stats = document.querySelector('#panel-stats');
      stats.replaceChildren(); stats.hidden = !view.dexStats;
      if (view.dexStats) for (const [key, label] of Object.entries({ hp: 'HP', attack: '공격', defense: '방어', specialAttack: '특수공격', specialDefense: '특수방어', speed: '스피드' })) {
        const value = Number(view.dexStats[key]) || 0;
        const row = document.createElement('div'); row.className = 'dex-stat';
        const name = document.createElement('span'); name.textContent = label;
        const bar = document.createElement('span'); bar.className = 'dex-stat-bar';
        bar.style.setProperty('--stat-width', `${Math.min(100, value / 255 * 100)}%`);
        const score = document.createElement('strong'); score.textContent = String(value);
        row.append(name, bar, score); stats.append(row);
      }
      const notes = document.querySelector('#panel-notes');
      notes.replaceChildren(); notes.hidden = !view.dexNotes;
      if (view.dexNotes) {
        const heading = document.createElement('h3'); heading.textContent = '탐험 단서'; notes.append(heading);
        if (view.dexNotes.moves?.length) {
          const moveHeading = document.createElement('h4'); moveHeading.textContent = '배울 수 있는 기술'; notes.append(moveHeading);
          for (const move of view.dexNotes.moves) {
            const line = document.createElement('p'); line.textContent = `${move.name} · ${move.type} · ${move.category}${move.power ? ` · 위력 ${move.power}` : ''}`; notes.append(line);
          }
        }
        for (const [label, value] of [['찾을 곳', view.dexNotes.habitat], ['포획 도움말', view.dexNotes.captureHint], ['관찰 노트', view.dexNotes.observation]]) {
          const line = document.createElement('p'); line.textContent = `${label} · ${value}`; notes.append(line);
        }
      }
      const actions = document.querySelector('#panel-actions'); actions.replaceChildren();
      for (const item of view.actions || []) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = item.label;
        button.disabled = !!item.disabled;
        if (item.detail) {
          const detail = document.createElement('small'); detail.textContent = item.detail; button.append(detail);
        }
        button.classList.toggle('primary', !!item.primary);
        button.addEventListener('click', () => onAction(item.action)); actions.append(button);
      }
      // Do not leave focus on a removed answer button after a state transition.
      const focusTarget = view.cards?.length ? (tabs.querySelector('button') || cards.querySelector('button') || closeButton)
        : (actions.querySelector('button:not(:disabled)') || closeButton);
      if (searchFocused && view.search) {
        const input = search.querySelector('input'); input.focus({ preventScroll: true });
        input.setSelectionRange(searchPosition, searchPosition);
      } else (view.question || view.quizFeedback ? prompt : focusTarget).focus({ preventScroll: true });
      if (card && view.restoreScrollTop) card.scrollTop = view.restoreScrollTop;
    },
    dispose() { setModal(false); closeButton.removeEventListener('click', close); document.removeEventListener('keydown', keydown); window.removeEventListener('eduni-companion-visibility', onCompanionVisibility); },
  };
}
