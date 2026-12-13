/**
 * 多地图注册表
 * 后续扩展日本/全球地图时，只需：
 * 1. 把对应 SVG 放到 maps/ 目录
 * 2. 把对应个人足迹数据放到 data/ 目录
 * 3. 在下方 MAPS 数组新增一项即可
 */
const MAPS = [
  {
    id: 'china',
    name: '中国制霸',
    svg: 'maps/china.svg',
    data: 'data/china.json',
    regionGroupSelector: '#地区',
    scoreSelector: '#分数',
    bgColor: '#efb4b4',
  },
  // 示例：未来扩展日本制霸地图
  // {
  //   id: 'japan',
  //   name: '日本制霸',
  //   svg: 'maps/japan.svg',
  //   data: 'data/japan.json',
  //   regionGroupSelector: '#地区',
  //   scoreSelector: '#分数',
  //   bgColor: '#b4d4ef',
  // },
  // 示例：未来扩展全球制霸地图
  // {
  //   id: 'world',
  //   name: '全球制霸',
  //   svg: 'maps/world.svg',
  //   data: 'data/world.json',
  //   regionGroupSelector: '#countrys',
  //   scoreSelector: '#分数',
  //   bgColor: '#c5e1a5',
  // },
];

const LEVEL_LABELS = {
  5: '居住5（长期，半年以上）',
  4: '短居4（数周至半年，或经常性前往）',
  3: '游玩3（以旅游或访问为目的的到访）',
  2: '轻游2（日归旅行，或是出差）',
  1: '路过1（这是中转站）',
  0: '没去过',
};

const params = new URLSearchParams(window.location.search);
const isEditMode = params.get('edit') === '1';

const tabsEl = document.getElementById('map-tabs');
const statsEl = document.getElementById('stats-badge');
const containerEl = document.getElementById('map-container');
const tooltipEl = document.getElementById('tooltip');
const updatedAtEl = document.getElementById('updated-at');
const editBarEl = document.getElementById('edit-bar');
const pickerEl = document.getElementById('level-picker');
const pickerTitleEl = document.getElementById('picker-title');
const btnCopyJson = document.getElementById('btn-copy-json');
const btnExitEdit = document.getElementById('btn-exit-edit');
const blogLinkEl = document.getElementById('blog-link');

function isEmbedded() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

if (blogLinkEl && !isEmbedded()) {
  blogLinkEl.hidden = false;
}

let currentMap = null;
let currentData = null;
let activeRegionEl = null;

if (isEditMode) {
  document.body.classList.add('is-edit');
  editBarEl.hidden = false;
}

function renderTabs(activeId) {
  tabsEl.innerHTML = '';
  MAPS.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-tab' + (m.id === activeId ? ' active' : '');
    btn.textContent = m.name;
    btn.addEventListener('click', () => {
      if (currentMap && currentMap.id === m.id) return;
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('map', m.id);
      window.history.replaceState({}, '', nextUrl);
      loadMap(m);
    });
    tabsEl.appendChild(btn);
  });
}

function updateScoreAndStats() {
  const svg = containerEl.querySelector('svg');
  if (!svg || !currentMap) return;

  const group = svg.querySelector(currentMap.regionGroupSelector);
  const regions = group ? Array.from(group.children) : [];

  let totalScore = 0;
  let visitedCount = 0;

  regions.forEach((el) => {
    const level = Number(el.getAttribute('level') || 0);
    if (level > 0) {
      totalScore += level;
      visitedCount += 1;
    }
  });

  const scoreTextEl = svg.querySelector(currentMap.scoreSelector);
  if (scoreTextEl) {
    scoreTextEl.textContent = `分数: ${totalScore}`;
  }

  statsEl.textContent = `已去过 ${visitedCount} / ${regions.length} · 总分 ${totalScore}`;
}

function showTooltip(e, name, level) {
  tooltipEl.textContent = `${name} · ${LEVEL_LABELS[level] || '没去过'}`;
  tooltipEl.hidden = false;
  moveTooltip(e);
}

function moveTooltip(e) {
  const offset = 14;
  const x = Math.min(e.clientX + offset, window.innerWidth - tooltipEl.offsetWidth - 10);
  const y = Math.min(e.clientY + offset, window.innerHeight - tooltipEl.offsetHeight - 10);
  tooltipEl.style.left = `${x}px`;
  tooltipEl.style.top = `${y}px`;
}

function hideTooltip() {
  tooltipEl.hidden = true;
}

function openPicker(e, regionEl) {
  e.stopPropagation();
  activeRegionEl = regionEl;
  pickerTitleEl.textContent = regionEl.id;
  pickerEl.hidden = false;

  const left = Math.max(8, Math.min(e.clientX - 68, window.innerWidth - pickerEl.offsetWidth - 8));
  const top = Math.max(8, Math.min(e.clientY - 20, window.innerHeight - pickerEl.offsetHeight - 8));
  pickerEl.style.left = `${left}px`;
  pickerEl.style.top = `${top}px`;
}

function closePicker() {
  pickerEl.hidden = true;
  activeRegionEl = null;
}

async function loadMap(mapConfig) {
  currentMap = mapConfig;
  renderTabs(mapConfig.id);
  document.documentElement.style.setProperty('--bg-color', mapConfig.bgColor || '#efb4b4');
  containerEl.innerHTML = '<p>地图加载中...</p>';
  closePicker();

  try {
    const [svgRes, dataRes] = await Promise.all([
      fetch(mapConfig.svg),
      fetch(`${mapConfig.data}?t=${Date.now()}`),
    ]);

    if (!svgRes.ok) throw new Error(`无法加载地图文件: ${mapConfig.svg}`);
    if (!dataRes.ok) throw new Error(`无法加载数据文件: ${mapConfig.data}`);

    const svgText = await svgRes.text();
    currentData = await dataRes.json();

    containerEl.innerHTML = svgText;
    const svg = containerEl.querySelector('svg');
    const group = svg.querySelector(mapConfig.regionGroupSelector);
    const levels = (currentData && currentData.levels) || {};

    if (group) {
      Array.from(group.children).forEach((regionEl) => {
        const name = regionEl.id;
        const lv = Number(levels[name] || 0);
        regionEl.setAttribute('level', String(lv));

        regionEl.addEventListener('mouseenter', (e) => {
          showTooltip(e, name, Number(regionEl.getAttribute('level') || 0));
        });
        regionEl.addEventListener('mousemove', moveTooltip);
        regionEl.addEventListener('mouseleave', hideTooltip);

        if (isEditMode) {
          regionEl.addEventListener('click', (e) => openPicker(e, regionEl));
        }
      });
    }

    updatedAtEl.textContent = currentData.updatedAt
      ? `更新于 ${currentData.updatedAt}`
      : '个人足迹展示（只读）';

    updateScoreAndStats();
  } catch (err) {
    containerEl.innerHTML = `<p style="font-weight:700;">加载失败：${err.message}</p>`;
    statsEl.textContent = '加载失败';
  }
}

// 编辑模式交互
pickerEl.addEventListener('click', (e) => {
  e.stopPropagation();
  const btn = e.target.closest('button[data-level]');
  if (!btn || !activeRegionEl || !currentData) return;

  const lv = Number(btn.dataset.level);
  activeRegionEl.setAttribute('level', String(lv));
  currentData.levels[activeRegionEl.id] = lv;
  updateScoreAndStats();
  closePicker();
});

document.addEventListener('click', closePicker);

btnCopyJson.addEventListener('click', async () => {
  if (!currentData) return;
  const today = new Date().toISOString().slice(0, 10);
  const output = {
    updatedAt: today,
    levels: currentData.levels,
  };
  const text = JSON.stringify(output, null, 2) + '\n';
  try {
    await navigator.clipboard.writeText(text);
    btnCopyJson.textContent = '已复制！';
    setTimeout(() => {
      btnCopyJson.textContent = '复制 JSON';
    }, 1500);
  } catch {
    window.prompt('请手动复制以下 JSON：', text);
  }
});

btnExitEdit.addEventListener('click', () => {
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.delete('edit');
  window.location.href = nextUrl.toString();
});

// 初始化：根据 URL ?map=xxx 选择地图，默认加载第一张
const initialId = params.get('map');
const initialMap = MAPS.find((m) => m.id === initialId) || MAPS[0];
loadMap(initialMap);
