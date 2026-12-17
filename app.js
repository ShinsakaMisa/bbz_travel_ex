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
    bgRgb: [216, 90, 90], // 加深中国红 #D85A5A
    motif: 'china-flag',
  },
  {
    id: 'japan',
    name: '日本制霸',
    svg: 'maps/japan.svg',
    data: 'data/japan.json',
    regionGroupSelector: '.regions',
    scoreSelector: '.svg-score',
    bgRgb: [255, 255, 255], // 日本白 #FFFFFF
    motif: 'japan-flag',
  },
  {
    id: 'world',
    name: '全球制霸',
    svg: 'maps/world.svg',
    data: 'data/world.json',
    regionGroupSelector: '.regions',
    scoreSelector: '.svg-score',
    bgRgb: [186, 228, 255], // 世界蓝 #BAE4FF
    zoomable: true,
    motif: 'world-globe',
  },
];

const LEVELS = [
  { value: 5, title: '居住5', desc: '（长期，半年以上）', color: '#FF7E7E' },
  { value: 4, title: '短居4', desc: '（数周至半年，或经常性前往）', color: '#FFB57E' },
  { value: 3, title: '游玩3', desc: '（以旅游或访问为目的的到访）', color: '#FFE57E' },
  { value: 2, title: '轻游2', desc: '（日归旅行，或是出差）', color: '#A8FFBE' },
  { value: 1, title: '路过1', desc: '（这是中转站）', color: '#88AEFF' },
  { value: 0, title: '没去过', desc: '', color: '#FFFFFF' },
];

// 省/地区子页面注册表（后续给其他省份/都道府县加子页面时在此扩展）
const PROVINCE_SUBPAGES = {
  china: {
    浙江: {
      id: 'zhejiang',
      title: '浙江制霸',
      svg: 'maps/zhejiang.svg',
      data: 'data/zhejiang.json',
      regionGroupSelector: '.regions',
      scoreSelector: '.svg-score',
    },
    云南: {
      id: 'yunnan',
      title: '云南制霸',
      svg: 'maps/yunnan.svg',
      data: 'data/yunnan.json',
      regionGroupSelector: '.regions',
      scoreSelector: '.svg-score',
    },
  },
  japan: {
    东京: {
      id: 'tokyo',
      title: '东京制霸',
      svg: 'maps/tokyo.svg',
      data: 'data/tokyo.json',
      regionGroupSelector: '.regions',
      scoreSelector: '.svg-score',
    },
  },
};

const LEVEL_MAP = Object.fromEntries(
  LEVELS.map((item) => [item.value, `${item.title}${item.desc}`])
);

const params = new URLSearchParams(window.location.search);
const isEditMode = params.get('edit') === '1';

const navEl = document.getElementById('map-nav');
const legendListEl = document.getElementById('legend-list');
const statsEl = document.getElementById('stats-badge');
const feedEl = document.getElementById('maps-feed');
const bgMotifsEl = document.getElementById('page-bg-motifs');
const tooltipEl = document.getElementById('tooltip');
const editBarEl = document.getElementById('edit-bar');
const pickerEl = document.getElementById('level-picker');
const pickerTitleEl = document.getElementById('picker-title');
const btnExitEdit = document.getElementById('btn-exit-edit');
const subpageBackdropEl = document.getElementById('subpage-backdrop');
const subpageModalEl = document.getElementById('subpage-modal');
const subpageTitleEl = document.getElementById('subpage-title');
const subpageStatEl = document.getElementById('subpage-stat');
const subpageUpdatedEl = document.getElementById('subpage-updated');
const subpageCopyBtn = document.getElementById('subpage-copy-json');
const subpageBodyEl = document.getElementById('subpage-body');
const subpageCloseEl = document.getElementById('subpage-close');
const btnOpenSubpage = document.getElementById('btn-open-subpage');
const legendCardEl = document.querySelector('.legend-card');
const subpageLegendSlotEl = document.querySelector('.subpage-legend-slot');

let activeSubpageOriginEl = null;
let activeSubpageState = null; // { config, svg, data }
let subpageCloseTimer = null;
let legendPlaceholderEl = null;

// 运行时各张地图的状态
const mapStates = new Map();
let activeEditContext = null; // { mapId, regionEl }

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

function setActiveNav(activeId) {
  const navLinks = navEl.querySelectorAll('.map-nav-btn');
  navLinks.forEach((link) => {
    link.classList.toggle('active', link.dataset.mapId === activeId);
  });
}

let navClickLockId = null;
let navClickLockTimer = null;
let smoothScrollRafId = null;

function cancelSmoothScroll() {
  if (smoothScrollRafId !== null) {
    window.cancelAnimationFrame(smoothScrollRafId);
    smoothScrollRafId = null;
  }
}

function smoothScrollTo(targetY, onComplete) {
  cancelSmoothScroll();
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const endY = Math.max(0, Math.min(targetY, maxScroll));
  const startY = window.scrollY;
  const delta = endY - startY;

  if (Math.abs(delta) < 2) {
    window.scrollTo(0, endY);
    if (onComplete) onComplete();
    return;
  }

  const duration = Math.min(820, Math.max(460, Math.abs(delta) * 0.42));
  const startTime = performance.now();

  const easeInOutCubic = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const step = (now) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const eased = easeInOutCubic(progress);
    window.scrollTo(0, startY + delta * eased);

    if (progress < 1) {
      smoothScrollRafId = window.requestAnimationFrame(step);
    } else {
      smoothScrollRafId = null;
      if (onComplete) onComplete();
    }
  };

  smoothScrollRafId = window.requestAnimationFrame(step);
}

window.addEventListener('wheel', cancelSmoothScroll, { passive: true });
window.addEventListener('touchstart', cancelSmoothScroll, { passive: true });

function renderNav() {
  navEl.innerHTML = '';
  MAPS.forEach((m, index) => {
    const a = document.createElement('a');
    a.className = 'map-nav-btn' + (index === 0 ? ' active' : '');
    a.href = `#section-${m.id}`;
    a.dataset.mapId = m.id;
    a.textContent = m.name;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById(`section-${m.id}`);
      if (!target) return;

      // 点击后立即高亮，并在丝滑滚动动画期间锁定，避免途经其他地图时误切
      setActiveNav(m.id);
      navClickLockId = m.id;
      if (navClickLockTimer) clearTimeout(navClickLockTimer);

      const topbarEl = document.querySelector('.topbar');
      const topbarHeight = topbarEl ? topbarEl.getBoundingClientRect().height : 0;
      const cssMarginTop = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      const offset = Math.max(cssMarginTop, topbarHeight + 14);
      const top = target.getBoundingClientRect().top + window.scrollY - offset;

      smoothScrollTo(top, () => {
        navClickLockTimer = setTimeout(() => {
          navClickLockId = null;
        }, 80);
      });
    });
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

  statsEl.textContent = `总足迹 ${grandVisited}/${grandTotal} · 总分 ${grandScore}`;
}

function showTooltip(e, name, level, hasSubpage = false) {
  const suffix = hasSubpage && !isEditMode ? ' · 点击查看详情' : '';
  tooltipEl.textContent = `${name} · ${LEVEL_MAP[level] || '没去过'}${suffix}`;
  tooltipEl.hidden = false;
  moveTooltip(e);
}

function getFlipTransform(originEl) {
  if (!originEl) return 'scale(0.85)';
  const originRect = originEl.getBoundingClientRect();
  const modalRect = subpageModalEl.getBoundingClientRect();
  const dx = originRect.left + originRect.width / 2 - (modalRect.left + modalRect.width / 2);
  const dy = originRect.top + originRect.height / 2 - (modalRect.top + modalRect.height / 2);
  const sx = Math.max(0.06, Math.min(1, originRect.width / (modalRect.width || 1)));
  const sy = Math.max(0.06, Math.min(1, originRect.height / (modalRect.height || 1)));
  return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
}

function cleanupFloatingLegend() {
  if (!legendCardEl) return;
  legendCardEl.classList.remove('is-floating');
  legendCardEl.style.position = '';
  legendCardEl.style.left = '';
  legendCardEl.style.top = '';
  legendCardEl.style.width = '';
  legendCardEl.style.margin = '';
  legendCardEl.style.zIndex = '';
  legendCardEl.style.transform = '';
  legendCardEl.style.transition = '';
  if (legendPlaceholderEl && legendPlaceholderEl.parentNode) {
    legendPlaceholderEl.parentNode.removeChild(legendPlaceholderEl);
  }
  legendPlaceholderEl = null;
}

function getRegionElements(svg, selector) {
  if (!svg) return [];
  const groups = Array.from(svg.querySelectorAll(selector));
  return groups.flatMap((g) => Array.from(g.children));
}

function applyResponsiveSvgLayout(svg) {
  if (!svg || !svg.dataset.portraitViewbox) return;
  // 仅在真正窄屏竖屏（手机宽度 <= 560px 且高 > 宽）时拆成上下两半，中屏保持完整横版
  const isPortrait = window.innerWidth <= 560 && window.innerHeight > window.innerWidth;
  svg.setAttribute(
    'viewBox',
    isPortrait ? svg.dataset.portraitViewbox : svg.dataset.landscapeViewbox
  );
  svg.querySelectorAll('[data-portrait-transform]').forEach((el) => {
    if (isPortrait) {
      el.setAttribute('transform', el.dataset.portraitTransform);
    } else {
      el.removeAttribute('transform');
    }
  });
}

function updateSubpageStats() {
  if (!activeSubpageState || !activeSubpageState.svg) return;
  const { config, svg } = activeSubpageState;
  const regions = getRegionElements(svg, config.regionGroupSelector);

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
  subpageStatEl.textContent = `已去过 ${visited}/${regions.length}(${pct}%) · ${score}分`;
}

async function loadSubpageMap(subpageConfig) {
  subpageStatEl.textContent = '加载中...';
  subpageUpdatedEl.textContent = '';
  subpageCopyBtn.hidden = !isEditMode;
  subpageBodyEl.innerHTML = '<p style="font-weight:700;">地图加载中...</p>';

  try {
    const [svgRes, dataRes] = await Promise.all([
      fetch(subpageConfig.svg),
      fetch(`${subpageConfig.data}?t=${Date.now()}`),
    ]);

    if (!svgRes.ok) throw new Error(`无法加载地图文件: ${subpageConfig.svg}`);
    if (!dataRes.ok) throw new Error(`无法加载数据文件: ${subpageConfig.data}`);

    const svgText = await svgRes.text();
    const data = await dataRes.json();

    subpageBodyEl.innerHTML = svgText;
    const svg = subpageBodyEl.querySelector('svg');
    applyResponsiveSvgLayout(svg);
    const regions = getRegionElements(svg, subpageConfig.regionGroupSelector);
    const levels = (data && data.levels) || {};

    regions.forEach((regionEl) => {
      const name = regionEl.id;
      const lv = Number(levels[name] || 0);
      regionEl.setAttribute('level', String(lv));

      regionEl.addEventListener('mouseenter', (e) => {
        showTooltip(e, name, Number(regionEl.getAttribute('level') || 0));
      });
      regionEl.addEventListener('mousemove', moveTooltip);
      regionEl.addEventListener('mouseleave', hideTooltip);

      if (isEditMode) {
        regionEl.addEventListener('click', (e) => openPicker(e, '__subpage__', regionEl));
      }
    });

    if (data && data.updatedAt) {
      subpageUpdatedEl.textContent = `更新于 ${data.updatedAt}`;
    }

    activeSubpageState = { config: subpageConfig, svg, data };
    updateSubpageStats();
  } catch (err) {
    subpageBodyEl.innerHTML = `<p style="font-weight:700;">加载失败：${err.message}</p>`;
    subpageStatEl.textContent = '加载失败';
  }
}

function openSubpage(subpageConfig, originEl) {
  if (subpageCloseTimer) {
    clearTimeout(subpageCloseTimer);
    subpageCloseTimer = null;
    cleanupFloatingLegend();
  }

  hideTooltip();
  closePicker();
  activeSubpageOriginEl = originEl;
  activeSubpageState = null;
  subpageTitleEl.textContent = subpageConfig.title || originEl.id;

  // 先记录右侧等级说明栏当前在视口中的位置（宽屏下跟随弹窗滑到侧边）
  const shouldFloatLegend = legendCardEl && subpageLegendSlotEl && window.innerWidth > 960;
  let legendBeforeRect = null;
  if (shouldFloatLegend) {
    legendBeforeRect = legendCardEl.getBoundingClientRect();
    legendPlaceholderEl = document.createElement('div');
    legendPlaceholderEl.style.flex = '0 0 264px';
    legendPlaceholderEl.style.width = `${legendBeforeRect.width}px`;
    legendPlaceholderEl.style.height = `${legendBeforeRect.height}px`;
    legendCardEl.parentNode.insertBefore(legendPlaceholderEl, legendCardEl);

    legendCardEl.style.transition = 'none';
    legendCardEl.style.position = 'fixed';
    legendCardEl.style.left = `${legendBeforeRect.left}px`;
    legendCardEl.style.top = `${legendBeforeRect.top}px`;
    legendCardEl.style.width = `${legendBeforeRect.width}px`;
    legendCardEl.style.margin = '0';
    legendCardEl.style.zIndex = '60';
    legendCardEl.style.transform = 'translate(0px, 0px)';
  }

  // 先无过渡放置到弹窗目标尺寸，测量后再应用从点击省份出发的初始变换
  subpageModalEl.style.transition = 'none';
  subpageModalEl.style.transform = 'none';
  subpageModalEl.style.opacity = '0';
  subpageBackdropEl.classList.remove('is-open');
  subpageBackdropEl.hidden = false;

  const startTransform = getFlipTransform(originEl);
  const slotRect = shouldFloatLegend ? subpageLegendSlotEl.getBoundingClientRect() : null;

  subpageModalEl.style.transform = startTransform;
  subpageModalEl.style.opacity = '0.35';

  // 强制回流后同步开启动画：弹窗展开 + 等级说明栏平滑滑到弹窗侧边
  void subpageModalEl.offsetWidth;
  subpageModalEl.style.transition = '';
  subpageBackdropEl.classList.add('is-open');
  subpageModalEl.style.transform = 'translate(0px, 0px) scale(1, 1)';
  subpageModalEl.style.opacity = '1';

  if (shouldFloatLegend && legendBeforeRect && slotRect) {
    legendCardEl.style.transition = '';
    legendCardEl.classList.add('is-floating');
    const ldx = slotRect.left - legendBeforeRect.left;
    const ldy = slotRect.top - legendBeforeRect.top;
    legendCardEl.style.transform = `translate(${ldx}px, ${ldy}px)`;
  }

  if (subpageConfig.svg && subpageConfig.data) {
    loadSubpageMap(subpageConfig);
  }
}

function closeSubpage() {
  if (subpageBackdropEl.hidden) return;
  closePicker();
  hideTooltip();
  subpageBackdropEl.classList.remove('is-open');
  subpageModalEl.style.transform = getFlipTransform(activeSubpageOriginEl);
  subpageModalEl.style.opacity = '0';

  // 等级说明栏同步滑回原本的页面右侧位置
  if (legendCardEl && legendCardEl.classList.contains('is-floating')) {
    legendCardEl.style.transform = 'translate(0px, 0px)';
  }

  if (subpageCloseTimer) clearTimeout(subpageCloseTimer);
  subpageCloseTimer = setTimeout(() => {
    subpageBackdropEl.hidden = true;
    subpageModalEl.style.transform = '';
    subpageModalEl.style.opacity = '';
    cleanupFloatingLegend();
    activeSubpageOriginEl = null;
    activeSubpageState = null;
    subpageCloseTimer = null;
  }, 360);
}

subpageCopyBtn.addEventListener('click', async () => {
  if (!activeSubpageState || !activeSubpageState.data) return;
  const today = new Date().toISOString().slice(0, 10);
  const output = {
    updatedAt: today,
    levels: activeSubpageState.data.levels,
  };
  const text = JSON.stringify(output, null, 2) + '\n';
  try {
    await navigator.clipboard.writeText(text);
    subpageCopyBtn.textContent = '已复制！';
    setTimeout(() => {
      subpageCopyBtn.textContent = '复制 JSON';
    }, 1500);
  } catch {
    window.prompt(`请手动复制 ${activeSubpageState.config.data} 的 JSON：`, text);
  }
});

subpageCloseEl.addEventListener('click', closeSubpage);
subpageBackdropEl.addEventListener('click', (e) => {
  if (e.target === subpageBackdropEl || e.target.classList.contains('subpage-stage')) {
    closeSubpage();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSubpage();
});
window.addEventListener('resize', () => {
  if (activeSubpageState && activeSubpageState.svg) {
    applyResponsiveSvgLayout(activeSubpageState.svg);
  }
});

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

  const subpageConfig =
    mapId !== '__subpage__' && PROVINCE_SUBPAGES[mapId] && PROVINCE_SUBPAGES[mapId][regionEl.id];
  btnOpenSubpage.hidden = !subpageConfig;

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

function getMotifSvg(motif) {
  if (motif === 'china-flag') {
    // 按国旗标准 30x20 网格坐标：大星(5,5) R=3，四颗小星分别位于(10,2)(12,4)(12,7)(10,9) R=1，
    // 每颗小星精确旋转使其一个角正对大星中心(5,5)
    const starPath =
      'M 0,-1 L 0.2245,-0.3090 L 0.9511,-0.3090 L 0.3633,0.1180 L 0.5878,0.8090 L 0,0.3820 L -0.5878,0.8090 L -0.3633,0.1180 L -0.9511,-0.3090 L -0.2245,-0.3090 Z';
    return `
      <svg class="motif-svg motif-china" viewBox="0 0 30 20" preserveAspectRatio="xMinYMin slice" aria-hidden="true">
        <g fill="#FFDE00" opacity="0.52">
          <path d="${starPath}" transform="translate(4.6, 5.2) scale(2.7)"/>
          <path d="${starPath}" transform="translate(9.6, 2.2) rotate(-120.96) scale(0.95)"/>
          <path d="${starPath}" transform="translate(11.6, 4.2) rotate(-98.13) scale(0.95)"/>
          <path d="${starPath}" transform="translate(11.6, 7.2) rotate(-74.05) scale(0.95)"/>
          <path d="${starPath}" transform="translate(9.6, 9.2) rotate(-51.34) scale(0.95)"/>
        </g>
      </svg>
    `;
  }

  if (motif === 'japan-flag') {
    // 日之丸：白底中央红色正圆
    return `
      <svg class="motif-svg motif-japan" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <circle cx="150" cy="100" r="64" fill="#BC002D" opacity="0.26"/>
      </svg>
    `;
  }

  if (motif === 'world-globe') {
    // 铺满全屏的经纬网与大洲大洋扁平底纹
    return `
      <svg class="motif-svg motif-world" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <!-- 全屏经纬线 -->
        <g fill="none" stroke="#FFFFFF" stroke-width="1.6" opacity="0.52">
          <!-- 经线 -->
          <line x1="160" y1="0" x2="160" y2="900"/>
          <line x1="320" y1="0" x2="320" y2="900"/>
          <line x1="480" y1="0" x2="480" y2="900"/>
          <line x1="640" y1="0" x2="640" y2="900"/>
          <line x1="800" y1="0" x2="800" y2="900"/>
          <line x1="960" y1="0" x2="960" y2="900"/>
          <line x1="1120" y1="0" x2="1120" y2="900"/>
          <line x1="1280" y1="0" x2="1280" y2="900"/>
          <line x1="1440" y1="0" x2="1440" y2="900"/>
          <!-- 纬线 -->
          <line x1="0" y1="150" x2="1600" y2="150"/>
          <line x1="0" y1="300" x2="1600" y2="300"/>
          <line x1="0" y1="600" x2="1600" y2="600"/>
          <line x1="0" y1="750" x2="1600" y2="750"/>
        </g>
        <!-- 赤道与南北回归线虚线 -->
        <g fill="none" stroke="#3A8BD1" stroke-width="2" stroke-dasharray="10 8" opacity="0.32">
          <line x1="0" y1="335" x2="1600" y2="335"/>
          <line x1="0" y1="450" x2="1600" y2="450" stroke-width="2.6" stroke-dasharray="none" opacity="0.38"/>
          <line x1="0" y1="565" x2="1600" y2="565"/>
        </g>
        <!-- 简化大洲轮廓（太平洋居中，与 world-ex 视角一致） -->
        <g fill="#5EC47E" opacity="0.24">
          <!-- 欧洲与亚洲 -->
          <path d="M120,120 L540,105 L780,125 L865,175 L825,270 L740,355 L650,390 L570,350 L495,425 L430,365 L340,380 L250,330 L185,360 L110,295 L135,210 Z"/>
          <!-- 非洲 -->
          <path d="M135,380 L300,375 L380,455 L365,580 L285,705 L215,695 L175,560 L110,485 Z"/>
          <!-- 大洋洲 -->
          <path d="M685,555 L845,545 L885,645 L825,725 L695,705 L660,625 Z"/>
          <!-- 北美洲 -->
          <path d="M1050,115 L1420,110 L1490,210 L1390,340 L1275,385 L1210,445 L1155,415 L1120,315 L1030,225 Z"/>
          <!-- 南美洲 -->
          <path d="M1240,465 L1395,485 L1460,595 L1385,745 L1305,830 L1255,755 L1265,615 L1215,535 Z"/>
          <!-- 格陵兰 -->
          <path d="M1445,45 L1565,45 L1545,145 L1455,155 Z"/>
          <!-- 南极洲 -->
          <path d="M180,865 L1420,865 L1460,900 L140,900 Z"/>
        </g>
      </svg>
    `;
  }

  return '';
}

function renderPageMotifs() {
  if (!bgMotifsEl) return;
  bgMotifsEl.innerHTML = '';
  MAPS.forEach((m) => {
    if (!m.motif) return;
    const layer = document.createElement('div');
    layer.className = `page-motif page-motif-${m.id}`;
    layer.dataset.mapId = m.id;
    layer.innerHTML = getMotifSvg(m.motif);
    bgMotifsEl.appendChild(layer);
  });
}

async function renderMapSection(config) {
  const section = document.createElement('section');
  section.className = `map-section map-section-${config.id}`;
  section.id = `section-${config.id}`;

  const zoomHtml = config.zoomable
    ? `
      <div class="zoom-control" aria-label="地图缩放">
        <span class="zoom-label">缩放</span>
        <input type="range" class="zoom-slider" min="100" max="350" step="10" value="100">
        <span class="zoom-value">100%</span>
        <button type="button" class="btn-zoom-locate" title="将中国居中显示">CN</button>
        <button type="button" class="btn-zoom-reset" title="重置缩放">重置</button>
      </div>
    `
    : '';

  section.innerHTML = `
    <div class="map-section-header">
      <h2 class="map-section-title">${config.name}</h2>
      <div class="map-section-meta">
        ${zoomHtml}
        <span class="map-section-stat">加载中...</span>
        <span class="map-section-updated"></span>
        <button type="button" class="btn-copy-map" ${isEditMode ? '' : 'hidden'}>复制 JSON</button>
      </div>
    </div>
    <div class="map-canvas${config.zoomable ? ' is-zoomable' : ''}"><p>地图加载中...</p></div>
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
      const subpages = PROVINCE_SUBPAGES[config.id] || {};
      Array.from(group.children).forEach((regionEl) => {
        const name = regionEl.id;
        const lv = Number(levels[name] || 0);
        const subpageConfig = subpages[name];
        regionEl.setAttribute('level', String(lv));

        if (subpageConfig && !isEditMode) {
          regionEl.dataset.hasSubpage = 'true';
        }

        regionEl.addEventListener('mouseenter', (e) => {
          showTooltip(e, name, Number(regionEl.getAttribute('level') || 0), Boolean(subpageConfig));
        });
        regionEl.addEventListener('mousemove', moveTooltip);
        regionEl.addEventListener('mouseleave', hideTooltip);

        if (isEditMode) {
          regionEl.addEventListener('click', (e) => openPicker(e, config.id, regionEl));
        } else if (subpageConfig) {
          regionEl.addEventListener('click', () => openSubpage(subpageConfig, regionEl));
        }
      });
    }

    if (data && data.updatedAt) {
      updatedEl.textContent = `更新于 ${data.updatedAt}`;
    }

    mapStates.set(config.id, { config, svg, data, statEl });

    if (config.zoomable) {
      setupMapZoom(section, canvasEl, svg);
    }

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

// 地图缩放滑块 + 放大后拖拽平移
function setupMapZoom(section, canvasEl, svg) {
  const slider = section.querySelector('.zoom-slider');
  const valueEl = section.querySelector('.zoom-value');
  const locateBtn = section.querySelector('.btn-zoom-locate');
  const resetBtn = section.querySelector('.btn-zoom-reset');
  if (!slider || !valueEl || !resetBtn) return;

  let currentScale = 100;

  const applyZoom = (nextScale, focusClientX = null, focusClientY = null) => {
    const clamped = Math.max(100, Math.min(350, nextScale));
    const canvasRect = canvasEl.getBoundingClientRect();
    const prevWidth = svg.getBoundingClientRect().width || canvasEl.clientWidth;
    const prevHeight = svg.getBoundingClientRect().height || canvasEl.clientHeight;

    const offsetX = focusClientX !== null ? focusClientX - canvasRect.left : canvasEl.clientWidth / 2;
    const offsetY = focusClientY !== null ? focusClientY - canvasRect.top : canvasEl.clientHeight / 2;
    const ratioX = prevWidth ? (canvasEl.scrollLeft + offsetX) / prevWidth : 0.5;
    const ratioY = prevHeight ? (canvasEl.scrollTop + offsetY) / prevHeight : 0.5;

    currentScale = clamped;
    slider.value = String(clamped);
    valueEl.textContent = `${clamped}%`;

    if (clamped <= 100) {
      svg.style.width = '100%';
      svg.style.maxHeight = '';
      canvasEl.classList.remove('is-zoomed');
      canvasEl.scrollLeft = 0;
      canvasEl.scrollTop = 0;
    } else {
      svg.style.width = `${clamped}%`;
      svg.style.maxHeight = 'none';
      canvasEl.classList.add('is-zoomed');
      const newWidth = svg.getBoundingClientRect().width;
      const newHeight = svg.getBoundingClientRect().height;
      canvasEl.scrollLeft = Math.max(0, newWidth * ratioX - offsetX);
      canvasEl.scrollTop = Math.max(0, newHeight * ratioY - offsetY);
    }
  };

  slider.addEventListener('input', () => applyZoom(Number(slider.value)));
  resetBtn.addEventListener('click', () => applyZoom(100));

  // 鼠标滚轮直接用于以指针为中心缩放，不触发滑动
  canvasEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const step = e.deltaY < 0 ? 20 : -20;
      applyZoom(currentScale + step, e.clientX, e.clientY);
    },
    { passive: false }
  );

  if (locateBtn) {
    locateBtn.addEventListener('click', () => {
      const targetEl = svg.querySelector('#中国');
      if (!targetEl) return;

      // 若当前未放大，先自动放大到 200% 再居中，确保能明显看到居中效果
      if (currentScale <= 100) {
        applyZoom(200);
      }

      const svgRect = svg.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const targetCenterX = targetRect.left - svgRect.left + targetRect.width / 2;
      const targetCenterY = targetRect.top - svgRect.top + targetRect.height / 2;

      canvasEl.scrollTo({
        left: Math.max(0, targetCenterX - canvasEl.clientWidth / 2),
        top: Math.max(0, targetCenterY - canvasEl.clientHeight / 2),
        behavior: 'smooth',
      });
    });
  }

  // 放大后支持鼠标按住拖拽平移
  let isPointerDown = false;
  let hasDragged = false;
  let startX = 0;
  let startY = 0;
  let startScrollLeft = 0;
  let startScrollTop = 0;

  canvasEl.addEventListener('mousedown', (e) => {
    if (currentScale <= 100 || e.button !== 0) return;
    isPointerDown = true;
    hasDragged = false;
    startX = e.clientX;
    startY = e.clientY;
    startScrollLeft = canvasEl.scrollLeft;
    startScrollTop = canvasEl.scrollTop;
    canvasEl.classList.add('is-dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isPointerDown) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      hasDragged = true;
    }
    canvasEl.scrollLeft = startScrollLeft - dx;
    canvasEl.scrollTop = startScrollTop - dy;
  });

  window.addEventListener('mouseup', () => {
    if (!isPointerDown) return;
    isPointerDown = false;
    canvasEl.classList.remove('is-dragging');
  });

  // 防止拖拽松手时误触编辑弹窗
  canvasEl.addEventListener(
    'click',
    (e) => {
      if (hasDragged) {
        e.stopPropagation();
        hasDragged = false;
      }
    },
    true
  );
}

// 滚动时根据视口位置准确高亮顶部导航按钮（含页面触底兜底）
function setupScrollSpy() {
  const sections = MAPS.map((m) => ({
    id: m.id,
    el: document.getElementById(`section-${m.id}`),
  })).filter((s) => s.el);

  if (!sections.length) return;

  let ticking = false;

  const updateActive = () => {
    ticking = false;
    if (navClickLockId) return;

    // 滚动到页面底部时，直接高亮最后一张地图（避免底部地图较短无法触发）
    const atBottom =
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    if (atBottom) {
      setActiveNav(sections[sections.length - 1].id);
      return;
    }

    // 以顶部导航栏下方约 30% 视口处作为判定线，选出最后一个顶部越过该线的地图
    const probeY = Math.max(120, window.innerHeight * 0.3);
    let activeId = sections[0].id;

    for (const s of sections) {
      const rect = s.el.getBoundingClientRect();
      if (rect.top <= probeY) {
        activeId = s.id;
      }
    }

    setActiveNav(activeId);
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateActive);
    }
  };

  // 用户主动用滚轮或触摸滚动时，立即解除点击锁定
  const releaseLock = () => {
    if (navClickLockId) {
      navClickLockId = null;
      if (navClickLockTimer) clearTimeout(navClickLockTimer);
    }
  };

  window.addEventListener('wheel', releaseLock, { passive: true });
  window.addEventListener('touchstart', releaseLock, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateActive();
}

// 编辑模式交互
btnOpenSubpage.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!activeEditContext) return;
  const { mapId, regionEl } = activeEditContext;
  const subpageConfig = PROVINCE_SUBPAGES[mapId] && PROVINCE_SUBPAGES[mapId][regionEl.id];
  if (subpageConfig) {
    openSubpage(subpageConfig, regionEl);
  }
});

pickerEl.addEventListener('click', (e) => {
  e.stopPropagation();
  const btn = e.target.closest('button[data-level]');
  if (!btn || !activeEditContext) return;

  const { mapId, regionEl } = activeEditContext;
  const lv = Number(btn.dataset.level);

  if (mapId === '__subpage__') {
    if (!activeSubpageState) return;
    regionEl.setAttribute('level', String(lv));
    activeSubpageState.data.levels[regionEl.id] = lv;
    updateSubpageStats();
    closePicker();
    return;
  }

  const state = mapStates.get(mapId);
  if (!state) return;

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

// 随滚动在相邻地图主题背景色与全屏国旗/地球底纹之间平滑渐变
function setupScrollBackground() {
  const sections = MAPS.map((m) => ({
    id: m.id,
    el: document.getElementById(`section-${m.id}`),
    motifEl: bgMotifsEl ? bgMotifsEl.querySelector(`.page-motif[data-map-id="${m.id}"]`) : null,
    rgb: m.bgRgb || [216, 90, 90],
  })).filter((item) => item.el);

  if (!sections.length) return;

  let ticking = false;

  const updateBg = () => {
    ticking = false;
    const isNarrow = window.innerWidth <= 860;
    const probeOffset = isNarrow
      ? Math.min(window.innerHeight * 0.36, 300)
      : window.innerHeight * 0.5;
    const viewProbe = window.scrollY + probeOffset;

    const anchors = sections.map((s) => {
      const rect = s.el.getBoundingClientRect();
      return {
        id: s.id,
        center: window.scrollY + rect.top + rect.height * 0.5,
        rgb: s.rgb,
        motifEl: s.motifEl,
      };
    });

    const weights = new Map(anchors.map((a) => [a.id, 0]));
    let rgb = anchors[0].rgb;

    const atTop = window.scrollY <= 8;
    const atBottom =
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8;

    if (atTop || viewProbe <= anchors[0].center) {
      rgb = anchors[0].rgb;
      weights.set(anchors[0].id, 1);
    } else if (atBottom || viewProbe >= anchors[anchors.length - 1].center) {
      rgb = anchors[anchors.length - 1].rgb;
      weights.set(anchors[anchors.length - 1].id, 1);
    } else {
      for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i];
        const b = anchors[i + 1];
        if (viewProbe >= a.center && viewProbe <= b.center) {
          const span = b.center - a.center || 1;
          const rawT = Math.max(0, Math.min(1, (viewProbe - a.center) / span));
          // 每个地图中心附近保留纯色稳定区间（前 25% 和后 25%），仅在跨越两图交界时平滑渐变
          let t;
          if (rawT <= 0.25) {
            t = 0;
          } else if (rawT >= 0.75) {
            t = 1;
          } else {
            const u = (rawT - 0.25) / 0.5;
            t = u * u * (3 - 2 * u);
          }
          rgb = [
            Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t),
            Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t),
            Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t),
          ];
          weights.set(a.id, 1 - t);
          weights.set(b.id, t);
          break;
        }
      }
    }

    anchors.forEach((a) => {
      if (a.motifEl) {
        a.motifEl.style.opacity = String(weights.get(a.id) || 0);
      }
    });

    document.documentElement.style.setProperty('--bg-color', `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    document.documentElement.style.setProperty('--topbar-bg', `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.9)`);
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateBg);
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateBg();
}

// 初始化
async function init() {
  renderSharedLegend();
  renderNav();
  renderPageMotifs();
  await Promise.all(MAPS.map((m) => renderMapSection(m)));
  updateAllStats();
  setupScrollSpy();
  setupScrollBackground();
}

init();
