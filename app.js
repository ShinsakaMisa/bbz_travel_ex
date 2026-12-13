/**
 * 多地图注册表（长页面按顺序纵向展示）
 * 后续扩展全球/其他地区地图时，只需：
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
    regionGroupSelector: '.regions',
    scoreSelector: '.svg-score',
  },
  {
    id: 'japan',
    name: '日本制霸',
    svg: 'maps/japan.svg',
    data: 'data/japan.json',
    regionGroupSelector: '.regions',
    scoreSelector: '.svg-score',
  },
  // 示例：未来扩展全球制霸地图
  // {
  //   id: 'world',
  //   name: '全球制霸',
  //   svg: 'maps/world.svg',
  //   data: 'data/world.json',
  //   regionGroupSelector: '#countrys',
  //   scoreSelector: '#分数',
  // },
];

const LEVELS = [
  { value: 5, title: '居住5', desc: '（长期，半年以上）', color: '#FF7E7E' },
  { value: 4, title: '短居4', desc: '（数周至半年，或经常性前往）', color: '#FFB57E' },
  { value: 3, title: '游玩3', desc: '（以旅游或访问为目的的到访）', color: '#FFE57E' },
  { value: 2, title: '轻游2', desc: '（日归旅行，或是出差）', color: '#A8FFBE' },
  { value: 1, title: '路过1', desc: '（这是中转站）', color: '#88AEFF' },
  { value: 0, title: '没去过', desc: '', color: '#FFFFFF' },
];

const LEVEL_MAP = Object.fromEntries(
  LEVELS.map((item) => [item.value, `${item.title}${item.desc}`])
);

const params = new URLSearchParams(window.location.search);
const isEditMode = params.get('edit') === '1';

const navEl = document.getElementById('map-nav');
const legendListEl = document.getElementById('legend-list');
const statsEl = document.getElementById('stats-badge');
const feedEl = document.getElementById('maps-feed');
const tooltipEl = document.getElementById('tooltip');
const editBarEl = document.getElementById('edit-bar');
const pickerEl = document.getElementById('level-picker');
const pickerTitleEl = document.getElementById('picker-title');
const btnExitEdit = document.getElementById('btn-exit-edit');
const blogLinkEl = document.getElementById('blog-link');

// 运行时各张地图的状态
const mapStates = new Map();
let activeEditContext = null; // { mapId, regionEl }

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

if (isEditMode) {
  document.body.classList.add('is-edit');
  editBarEl.hidden = false;
}

function renderSharedLegend() {
  legendListEl.innerHTML = '';
  LEVELS.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'legend-item';
    li.innerHTML = `
      <span class="legend-swatch" style="background:${item.color}"></span>
      <span class="legend-text">
        <span class="legend-title">${item.title}</span>
        ${item.desc ? `<span class="legend-desc">${item.desc}</span>` : ''}
      </span>
    `;
    legendListEl.appendChild(li);
  });
}

function renderNav() {
  navEl.innerHTML = '';
  MAPS.forEach((m, index) => {
    const a = document.createElement('a');
    a.className = 'map-nav-btn' + (index === 0 ? ' active' : '');
    a.href = `#section-${m.id}`;
    a.dataset.mapId = m.id;
    a.textContent = m.name;
    navEl.appendChild(a);
  });
}

function updateAllStats() {
  let grandVisited = 0;
  let grandTotal = 0;
  let grandScore = 0;

  mapStates.forEach((state) => {
    const { config, svg, statEl } = state;
    if (!svg) return;

    const group = svg.querySelector(config.regionGroupSelector);
    const regions = group ? Array.from(group.children) : [];

    let visited = 0;
    let score = 0;
    regions.forEach((el) => {
      const lv = Number(el.getAttribute('level') || 0);
      if (lv > 0) {
        visited += 1;
        score += lv;
      }
    });

    const scoreTextEl = svg.querySelector(config.scoreSelector);
    if (scoreTextEl) {
      scoreTextEl.textContent = `分数: ${score}`;
    }

    const pct = regions.length ? ((visited / regions.length) * 100).toFixed(1) : '0.0';
    statEl.textContent = `已去过 ${visited}/${regions.length}(${pct}%) · ${score}分`;

    grandVisited += visited;
    grandTotal += regions.length;
    grandScore += score;
  });

  const grandPct = grandTotal ? ((grandVisited / grandTotal) * 100).toFixed(1) : '0.0';
  statsEl.textContent = `总足迹 ${grandVisited}/${grandTotal}(${grandPct}%) · 总分 ${grandScore}`;
}

function showTooltip(e, name, level) {
  tooltipEl.textContent = `${name} · ${LEVEL_MAP[level] || '没去过'}`;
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

function openPicker(e, mapId, regionEl) {
  e.stopPropagation();
  activeEditContext = { mapId, regionEl };
  pickerTitleEl.textContent = regionEl.id;
  pickerEl.hidden = false;

  const left = Math.max(8, Math.min(e.clientX - 68, window.innerWidth - pickerEl.offsetWidth - 8));
  const top = Math.max(8, Math.min(e.clientY - 20, window.innerHeight - pickerEl.offsetHeight - 8));
  pickerEl.style.left = `${left}px`;
  pickerEl.style.top = `${top}px`;
}

function closePicker() {
  pickerEl.hidden = true;
  activeEditContext = null;
}

async function renderMapSection(config) {
  const section = document.createElement('section');
  section.className = 'map-section';
  section.id = `section-${config.id}`;

  section.innerHTML = `
    <div class="map-section-header">
      <h2 class="map-section-title">${config.name}</h2>
      <div class="map-section-meta">
        <span class="map-section-stat">加载中...</span>
        <span class="map-section-updated"></span>
        <button type="button" class="btn-copy-map" ${isEditMode ? '' : 'hidden'}>复制 JSON</button>
      </div>
    </div>
    <div class="map-canvas"><p>地图加载中...</p></div>
  `;

  feedEl.appendChild(section);

  const statEl = section.querySelector('.map-section-stat');
  const updatedEl = section.querySelector('.map-section-updated');
  const copyBtn = section.querySelector('.btn-copy-map');
  const canvasEl = section.querySelector('.map-canvas');

  try {
    const [svgRes, dataRes] = await Promise.all([
      fetch(config.svg),
      fetch(`${config.data}?t=${Date.now()}`),
    ]);

    if (!svgRes.ok) throw new Error(`无法加载地图文件: ${config.svg}`);
    if (!dataRes.ok) throw new Error(`无法加载数据文件: ${config.data}`);

    const svgText = await svgRes.text();
    const data = await dataRes.json();

    canvasEl.innerHTML = svgText;
    const svg = canvasEl.querySelector('svg');
    const group = svg.querySelector(config.regionGroupSelector);
    const levels = (data && data.levels) || {};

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
          regionEl.addEventListener('click', (e) => openPicker(e, config.id, regionEl));
        }
      });
    }

    if (data && data.updatedAt) {
      updatedEl.textContent = `更新于 ${data.updatedAt}`;
    }

    mapStates.set(config.id, { config, svg, data, statEl });

    copyBtn.addEventListener('click', async () => {
      const today = new Date().toISOString().slice(0, 10);
      const output = {
        updatedAt: today,
        levels: data.levels,
      };
      const text = JSON.stringify(output, null, 2) + '\n';
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = '已复制！';
        setTimeout(() => {
          copyBtn.textContent = '复制 JSON';
        }, 1500);
      } catch {
        window.prompt(`请手动复制 ${config.data} 的 JSON：`, text);
      }
    });
  } catch (err) {
    canvasEl.innerHTML = `<p style="font-weight:700;">加载失败：${err.message}</p>`;
    statEl.textContent = '加载失败';
  }
}

// 滚动时自动高亮顶部导航按钮
function setupScrollSpy() {
  const sections = Array.from(document.querySelectorAll('.map-section'));
  const navLinks = Array.from(document.querySelectorAll('.map-nav-btn'));
  if (!sections.length || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id.replace('section-', '');
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.dataset.mapId === id);
        });
      });
    },
    { rootMargin: '-25% 0px -55% 0px' }
  );

  sections.forEach((sec) => observer.observe(sec));
}

// 编辑模式交互
pickerEl.addEventListener('click', (e) => {
  e.stopPropagation();
  const btn = e.target.closest('button[data-level]');
  if (!btn || !activeEditContext) return;

  const { mapId, regionEl } = activeEditContext;
  const state = mapStates.get(mapId);
  if (!state) return;

  const lv = Number(btn.dataset.level);
  regionEl.setAttribute('level', String(lv));
  state.data.levels[regionEl.id] = lv;
  updateAllStats();
  closePicker();
});

document.addEventListener('click', closePicker);

btnExitEdit.addEventListener('click', () => {
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.delete('edit');
  window.location.href = nextUrl.toString();
});

// 初始化
async function init() {
  renderSharedLegend();
  renderNav();
  await Promise.all(MAPS.map((m) => renderMapSection(m)));
  updateAllStats();
  setupScrollSpy();
}

init();
