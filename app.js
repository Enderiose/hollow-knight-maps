/* 空洞骑士 · 圣巢互动地图（汉化）
 * 数据来源：https://mapgenie.io/hollow-knight/maps/hallownest
 */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const state = {
    data: null,
    lang: 'zh',
    selected: new Set(),
    query: '',
    markers: new Map(), // locationId -> { marker, el }
    activeId: null,
    regionLayers: false,
    titlesLayer: false,
    done: new Set(), // 已完成的标记 id（本地存储）
  };

  const SPRITE_SIZE = 96; // atlas 中每个图标的像素尺寸
  const PIN_SIZE = 34;

  // 默认不勾选的分类（数量多/信息杂，按需手动开启）
  const DEFAULT_OFF = new Set([
    11866, // 吉欧矿藏 Geo Deposit
    11881, // 猎人日志 Journal Entry
    11876, // 成就 Achievement
    11862, // 护符 Charm
    11851, // 灵魂图腾 Soul Totem
    11853, // 低语之根 Whispering Root
    11873, // 其他 Miscellaneous
  ]);

  // ---------- 已完成标记（localStorage） ----------
  const DONE_KEY = 'hk-done';
  function loadDone() {
    try {
      const arr = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
      if (Array.isArray(arr)) for (const id of arr) state.done.add(Number(id));
    } catch (e) { /* ignore */ }
  }
  function saveDone() {
    try { localStorage.setItem(DONE_KEY, JSON.stringify([...state.done])); } catch (e) { /* ignore */ }
  }

  // ---------- 分类勾选状态（localStorage） ----------
  const SELECTED_KEY = 'hk-selected';
  function loadSelected() {
    try {
      const raw = localStorage.getItem(SELECTED_KEY);
      if (!raw) return null;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return null;
      return arr.map(Number).filter((n) => Number.isFinite(n));
    } catch (e) { return null; }
  }
  function saveSelected() {
    try { localStorage.setItem(SELECTED_KEY, JSON.stringify([...state.selected])); } catch (e) { /* ignore */ }
  }

  // ---------- 工具 ----------
  function pick(obj, zhField, enField) {
    if (!obj) return '';
    return state.lang === 'zh' ? (obj[zhField] || obj[enField] || '') : (obj[enField] || obj[zhField] || '');
  }
  function locTitle(loc) {
    return state.lang === 'zh' ? (loc.titleZh || loc.title) : loc.title;
  }
  function locDesc(loc) {
    return state.lang === 'zh' ? (loc.descriptionZh || loc.description) : loc.description;
  }
  function catTitle(cat) {
    return state.lang === 'zh' ? (cat.titleZh || cat.title) : cat.title;
  }
  function catInfo(cat) {
    return state.lang === 'zh' ? (cat.infoZh || cat.info) : cat.info;
  }

  function iconBg(icon, size) {
    const g = state.data.meta.glyphs['g.' + icon + '.ffffff'];
    if (!g) return null;
    const scale = size / SPRITE_SIZE;
    return {
      size: `${state.data.meta.iconAtlas.width * scale}px ${state.data.meta.iconAtlas.height * scale}px`,
      pos: `-${g.x * scale}px -${g.y * scale}px`,
    };
  }

  // 原站 marker 颜色 = 分组配色（group.color）
  function catColor(cat) {
    if (!cat) return '#ffffff';
    const g = state.data.groups.find((x) => x.id === cat.groupId);
    return (g && g.color) || '#ffffff';
  }

  function applyIcon(el, icon, size, color) {
    const bg = iconBg(icon, size);
    if (!bg) return;
    const url = `url(${state.data.meta.iconAtlas.url})`;
    el.style.webkitMaskImage = url;
    el.style.maskImage = url;
    el.style.webkitMaskSize = bg.size;
    el.style.maskSize = bg.size;
    el.style.webkitMaskPosition = bg.pos;
    el.style.maskPosition = bg.pos;
    el.style.webkitMaskRepeat = 'no-repeat';
    el.style.maskRepeat = 'no-repeat';
    el.style.backgroundColor = color || '#ffffff';
  }

  // ---------- markdown 渲染（简化） ----------
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function mdToHtml(src) {
    if (!src) return '';
    let s = escapeHtml(src);
    // 链接
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, text, url) => {
      if (url.startsWith('?')) return `<a href="${url}" data-internal="1">${text}</a>`;
      return `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^a-zA-Z0-9])_([^_]+)_/g, '$1<em>$2</em>');
    // 按行处理
    const lines = s.split('\n');
    let html = '';
    let inList = false;
    for (const raw of lines) {
      const line = raw.replace(/\s+$/, '');
      const m = line.match(/^\s*-\s+(.*)$/);
      if (m) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += `<li>${m[1]}</li>`;
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        if (line === '') html += '<div style="height:6px"></div>';
        else html += `<p>${line}</p>`;
      }
    }
    if (inList) html += '</ul>';
    return html;
  }

  // ---------- 地图 ----------
  let map = null;

  function initMap() {
    const meta = state.data.meta;
    map = new maplibregl.Map({
      container: 'map',
      style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0a0c11' } }] },
      center: [meta.startLng, meta.startLat],
      zoom: meta.initialZoom,
      minZoom: 8,
      maxZoom: 15,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    window.__hkMap = map; // 调试/扩展用

    map.on('load', () => {
      addBaseLayers();
      addRegionLayers();
      $('#loading').classList.add('hidden');
    });
  }

  function addBaseLayers() {
    const meta = state.data.meta;
    const clean = meta.tileSets.find((t) => t.name === 'Clean') || meta.tileSets[1] || meta.tileSets[0];
    const titles = meta.tileSets.find((t) => t.name === 'Titles') || meta.tileSets[0];
    const base = meta.tilesBaseUrl;
    map.addSource('clean', {
      type: 'raster',
      tiles: [`${base}${clean.pattern}`],
      tileSize: 256,
      minzoom: clean.minZoom,
      maxzoom: clean.maxZoom,
    });
    map.addLayer({ id: 'clean', type: 'raster', source: 'clean' });
    map.addSource('titles', {
      type: 'raster',
      tiles: [`${base}${titles.pattern}`],
      tileSize: 256,
      minzoom: titles.minZoom,
      maxzoom: titles.maxZoom,
    });
    map.addLayer({ id: 'titles', type: 'raster', source: 'titles', layout: { visibility: 'none' } });
  }

  function addRegionLayers() {
    const features = state.data.regions
      .filter((r) => r.geometry)
      .map((r) => ({
        type: 'Feature',
        geometry: r.geometry,
        properties: { id: r.id, title: r.titleZh || r.title },
      }));
    map.addSource('regions', { type: 'geojson', data: { type: 'FeatureCollection', features } });
    map.addLayer({
      id: 'regions-fill',
      type: 'fill',
      source: 'regions',
      layout: { visibility: 'none' },
      paint: { 'fill-color': '#7ea6d8', 'fill-opacity': 0.08 },
    });
    map.addLayer({
      id: 'regions-line',
      type: 'line',
      source: 'regions',
      layout: { visibility: 'none' },
      paint: { 'line-color': '#7ea6d8', 'line-opacity': 0.55, 'line-width': 1 },
    });
  }

  // ---------- 筛选器 ----------
  function renderFilters() {
    const data = state.data;
    const box = $('#filters');
    box.innerHTML = '';
    const counts = {};
    for (const loc of data.locations) counts[loc.categoryId] = (counts[loc.categoryId] || 0) + 1;

    for (const g of data.groups) {
      const details = document.createElement('details');
      details.className = 'group';
      details.open = true;
      const summary = document.createElement('summary');
      summary.textContent = pick(g, 'titleZh', 'title');
      details.appendChild(summary);

      const list = document.createElement('div');
      list.className = 'cat-list';
      for (const cid of g.categoryIds) {
        const cat = data.categories[cid];
        if (!cat) continue;
        const row = document.createElement('label');
        row.className = 'cat';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = state.selected.has(cid);
        cb.dataset.cid = cid;
        cb.addEventListener('change', () => {
          if (cb.checked) state.selected.add(cid);
          else state.selected.delete(cid);
          saveSelected();
          refreshMarkers();
        });
        const ico = document.createElement('span');
        ico.className = 'ico';
        applyIcon(ico, cat.icon, 22, catColor(cat));
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = catTitle(cat);
        name.title = catInfo(cat) || '';
        const num = document.createElement('span');
        num.className = 'num';
        num.textContent = counts[cid] || 0;
        row.append(cb, ico, name, num);
        list.appendChild(row);
      }
      details.appendChild(list);
      box.appendChild(details);
    }
  }

  // ---------- 标记 ----------
  function refreshMarkers() {
    const q = state.query.trim().toLowerCase();
    const data = state.data;
    const visible = [];
    for (const loc of data.locations) {
      const okCat = state.selected.has(loc.categoryId) && !state.done.has(loc.id);
      let okQuery = true;
      if (q) {
        okQuery = (loc.title || '').toLowerCase().includes(q) || (loc.titleZh || '').toLowerCase().includes(q);
      }
      if (okCat && okQuery) visible.push(loc);
    }
    const visIds = new Set(visible.map((l) => l.id));

    // 移除不可见
    for (const [id, rec] of state.markers) {
      if (!visIds.has(id)) {
        rec.marker.remove();
        state.markers.delete(id);
      }
    }
    // 添加可见
    for (const loc of visible) {
      if (state.markers.has(loc.id)) continue;
      createMarker(loc);
    }
    $('#count-info').textContent = (state.lang === 'zh'
      ? `显示 ${visible.length} / ${data.locations.length} 个标记`
      : `Showing ${visible.length} / ${data.locations.length} markers`)
      + (state.done.size ? (state.lang === 'zh' ? ` · 已完成 ${state.done.size}` : ` · Done ${state.done.size}`) : '');
  }

  function createMarker(loc) {
    const cat = state.data.categories[loc.categoryId];
    const el = document.createElement('div');
    el.className = 'pin';
    if (cat) applyIcon(el, cat.icon, PIN_SIZE, catColor(cat));
    el.title = locTitle(loc);
    const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat([loc.lng, loc.lat])
      .addTo(map);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      showDetail(loc);
    });
    state.markers.set(loc.id, { marker, el });
  }

  // ---------- 详情 ----------
  function showDetail(loc) {
    const data = state.data;
    const cat = data.categories[loc.categoryId];
    const panel = $('#detail');
    state.activeId = loc.id;

    // 高亮
    for (const [id, rec] of state.markers) {
      rec.el.classList.toggle('active', id === loc.id);
    }

    const desc = locDesc(loc);
    const media = (loc.media || []).map((m) => `<img src="${escapeHtml(m.url)}" loading="lazy" alt="" />`).join('');
    panel.innerHTML = `
      <button class="d-close" title="关闭">×</button>
      <div class="d-head">
        <span class="d-ico"></span>
        <div>
          <h2>${escapeHtml(locTitle(loc))}</h2>
          <div class="d-en">${escapeHtml(loc.title)}</div>
          ${cat ? `<span class="d-cat">${escapeHtml(catTitle(cat))}</span>` : ''}
        </div>
      </div>
      ${desc ? `<div class="d-desc">${mdToHtml(desc)}</div>` : ''}
      ${media ? `<div class="d-media">${media}</div>` : ''}
      <button class="d-done" id="btn-done">${state.lang === 'zh' ? '✓ 标记为已完成' : '✓ Mark as done'}</button>
    `;
    const ico = panel.querySelector('.d-ico');
    if (cat) applyIcon(ico, cat.icon, 36, catColor(cat));
    panel.classList.remove('hidden');
    panel.querySelector('.d-close').addEventListener('click', () => {
      panel.classList.add('hidden');
      for (const [, rec] of state.markers) rec.el.classList.remove('active');
      state.activeId = null;
    });
    // 标记已完成（隐藏该图标）
    const doneBtn = panel.querySelector('#btn-done');
    if (doneBtn) {
      doneBtn.addEventListener('click', () => {
        state.done.add(loc.id);
        saveDone();
        panel.classList.add('hidden');
        state.activeId = null;
        refreshMarkers();
      });
    }
    // 站内链接
    panel.querySelectorAll('a[data-internal]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const id = (a.getAttribute('href').match(/locationIds=(\d+)/) || [])[1];
        if (id) focusLocation(Number(id));
      });
    });

    map.easeTo({ center: [loc.lng, loc.lat], zoom: Math.max(map.getZoom(), 13), duration: 400 });
  }

  function focusLocation(id) {
    const loc = state.data.locations.find((l) => l.id === id);
    if (!loc) return;
    // 若被筛选隐藏，自动勾选其分类
    if (!state.selected.has(loc.categoryId)) {
      state.selected.add(loc.categoryId);
      saveSelected();
      renderFilters();
      refreshMarkers();
    }
    showDetail(loc);
  }

  // ---------- 语言 ----------
  function applyLang() {
    const data = state.data;
    document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
    document.querySelector('.brand h1').textContent = state.lang === 'zh' ? '空洞骑士 · 圣巢互动地图' : 'Hollow Knight · Hallownest Map';
    $('#search').placeholder = state.lang === 'zh' ? '搜索地点、物品、首领…' : 'Search locations, items, bosses…';
    $('#select-all').textContent = state.lang === 'zh' ? '全选' : 'All';
    $('#select-none').textContent = state.lang === 'zh' ? '清空' : 'None';
    $('#reset-done').textContent = state.lang === 'zh' ? '重置已完成' : 'Reset done';
    renderFilters();
    refreshMarkers();
    if (state.activeId) {
      const loc = data.locations.find((l) => l.id === state.activeId);
      if (loc) showDetail(loc);
    }
  }

  // ---------- 启动 ----------
  async function main() {
    const res = await fetch('./data/map.json');
    if (!res.ok) throw new Error('加载数据失败: ' + res.status);
    state.data = await res.json();
    loadDone();
    // 分类勾选：优先恢复本地保存的状态，否则用默认（DEFAULT_OFF 不勾选）
    const savedSelected = loadSelected();
    if (savedSelected) {
      for (const n of savedSelected) {
        if (state.data.categories[n]) state.selected.add(n);
      }
    } else {
      for (const cid of Object.keys(state.data.categories)) {
        const n = Number(cid);
        if (!DEFAULT_OFF.has(n)) state.selected.add(n);
      }
    }

    initMap();
    renderFilters();

    map.on('load', () => {
      refreshMarkers();
      // URL 参数 ?locationIds=123
      const params = new URLSearchParams(location.search);
      const ids = (params.get('locationIds') || '').split(',').filter(Boolean).map(Number);
      if (ids.length) focusLocation(ids[0]);
    });

    $('#search').addEventListener('input', (e) => {
      state.query = e.target.value;
      refreshMarkers();
    });
    $('#lang-btn').addEventListener('click', () => {
      state.lang = state.lang === 'zh' ? 'en' : 'zh';
      applyLang();
    });
    $('#select-all').addEventListener('click', () => {
      for (const cid of Object.keys(state.data.categories)) state.selected.add(Number(cid));
      saveSelected();
      renderFilters();
      refreshMarkers();
    });
    $('#select-none').addEventListener('click', () => {
      state.selected.clear();
      saveSelected();
      renderFilters();
      refreshMarkers();
    });
    // 重置已完成（带确认弹窗）
    const modal = $('#confirm-modal');
    const confirmText = $('#confirm-text');
    const confirmOk = $('#confirm-ok');
    const confirmCancel = $('#confirm-cancel');
    let pendingConfirm = null;
    function openConfirm(text, onOk) {
      confirmText.textContent = text;
      confirmOk.textContent = state.lang === 'zh' ? '确认重置' : 'Reset';
      confirmCancel.textContent = state.lang === 'zh' ? '取消' : 'Cancel';
      pendingConfirm = onOk;
      modal.classList.remove('hidden');
    }
    function closeConfirm() {
      modal.classList.add('hidden');
      pendingConfirm = null;
    }
    confirmCancel.addEventListener('click', closeConfirm);
    confirmOk.addEventListener('click', () => {
      const fn = pendingConfirm;
      closeConfirm();
      if (fn) fn();
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeConfirm();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeConfirm();
    });

    $('#reset-done').addEventListener('click', () => {
      if (!state.done.size) return;
      const msg = state.lang === 'zh'
        ? `确定要重置已完成的 ${state.done.size} 个标记吗？所有被隐藏的图标将恢复显示。`
        : `Reset ${state.done.size} completed markers? All hidden icons will be restored.`;
      openConfirm(msg, () => {
        state.done.clear();
        saveDone();
        refreshMarkers();
      });
    });
    $('#toggle-titles').addEventListener('change', (e) => {
      state.titlesLayer = e.target.checked;
      if (map.getLayer('titles')) map.setLayoutProperty('titles', 'visibility', e.target.checked ? 'visible' : 'none');
    });
    $('#toggle-regions').addEventListener('change', (e) => {
      state.regionLayers = e.target.checked;
      const v = e.target.checked ? 'visible' : 'none';
      for (const id of ['regions-fill', 'regions-line']) {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v);
      }
    });

    // 侧边栏收起 / 展开
    const app = $('#app');
    const btnCollapse = $('#btn-collapse');
    const btnExpand = $('#btn-expand');
    function setSidebarHidden(hidden) {
      app.classList.toggle('sidebar-hidden', hidden);
      btnExpand.classList.toggle('hidden', !hidden);
      try { localStorage.setItem('hk-sidebar-hidden', hidden ? '1' : '0'); } catch (e) { /* ignore */ }
      setTimeout(() => { if (map) map.resize(); }, 280);
    }
    btnCollapse.addEventListener('click', () => setSidebarHidden(true));
    btnExpand.addEventListener('click', () => setSidebarHidden(false));
    try {
      if (localStorage.getItem('hk-sidebar-hidden') === '1') setSidebarHidden(true);
    } catch (e) { /* ignore */ }
  }

  main().catch((err) => {
    console.error(err);
    const el = $('#loading');
    if (el) el.textContent = '加载失败：' + err.message;
  });
})();
