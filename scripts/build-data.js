// 构建脚本：合并原始数据（data/raw）与汉化文本（data/i18n），产出 site/data/map.json
// 用法：node scripts/build-data.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const rawMap = read('data/raw/map725.json');
const rawMeta = read('data/raw/mapData.json');
const iconManifest = read('data/raw/iconManifest.json');
const i18nStatic = read('data/i18n/static.json');
const i18nTitles = read('data/i18n/titles.json');
const i18nLinkTexts = read('data/i18n/linktexts.json');
const i18nDescs = read('data/i18n/descriptions.json'); // { english: chinese }（占位符形式）

const zhTitle = (en) => i18nTitles[en] || en;
const zhLink = (en) => i18nTitles[en] || i18nLinkTexts[en] || en;

// 把占位符 §n§ 还原成站内链接 [中文](?locationIds=NNN)
function restoreLinks(zhText, links) {
  return zhText.replace(/§(\d+)§/g, (m, n) => {
    const link = links[Number(n) - 1];
    if (!link) return m;
    const id = (link.url.match(/locationIds=(\d+)/) || [])[1];
    const text = zhLink(link.text);
    return id ? `[${text}](?locationIds=${id})` : text;
  });
}

// 描述索引：key 为占位符化后的英文原文（链接被替换为 §n§）
const descZhByPh = i18nDescs;

function placeholderize(en) {
  const links = [];
  const text = en.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, (m, t, u) => {
    links.push({ text: t, url: u });
    return '§' + links.length + '§';
  });
  return { text, links };
}

function translateDescription(en) {
  if (!en) return null;
  const { text, links } = placeholderize(en);
  const zh = descZhByPh[text];
  if (!zh) return null;
  return restoreLinks(zh, links);
}

// ---- groups / categories ----
// groupColors 可在 data/i18n/static.json 中覆盖源站分组色（例如深色底图上过暗的颜色）
const groupColors = i18nStatic.groupColors || {};
const groups = rawMeta.groups.map((g) => ({
  id: g.id,
  title: g.title,
  titleZh: i18nStatic.groups[g.id] || g.title,
  order: g.order,
  color: groupColors[g.id] || (g.color ? '#' + g.color : '#ffffff'),
  categoryIds: g.categories.map((c) => c.id),
}));

const categories = {};
for (const g of rawMeta.groups) {
  for (const c of g.categories) {
    const t = i18nStatic.categories[c.id] || {};
    categories[c.id] = {
      id: c.id,
      groupId: g.id,
      title: c.title,
      titleZh: t.title || c.title,
      icon: c.icon,
      info: c.info,
      infoZh: t.info || null,
      order: c.order,
    };
  }
}

// ---- regions ----
const regions = rawMap.regions.map((r) => ({
  id: r.id,
  parentId: r.parent_region_id,
  title: r.title,
  titleZh: i18nStatic.regions[r.id] || r.title,
  geometry: r.features && r.features[0] ? r.features[0].geometry : null,
}));

// ---- locations ----
const locations = rawMap.locations.map((l) => ({
  id: l.id,
  title: l.title,
  titleZh: zhTitle(l.title),
  description: l.description,
  descriptionZh: translateDescription(l.description),
  lat: Number(l.latitude),
  lng: Number(l.longitude),
  categoryId: l.category_id,
  regionId: l.region_id,
  media: (l.media || []).map((m) => ({ url: m.url, type: m.type })),
}));

// ---- meta ----
const tileSets = rawMeta.mapConfig.tile_sets.map((t) => ({
  id: t.id,
  name: t.name,
  nameZh: t.name === 'Clean' ? '干净版' : t.name === 'Titles' ? '带标题' : t.name,
  pattern: t.pattern,
  minZoom: t.min_zoom,
  maxZoom: t.max_zoom,
  order: t.order,
}));

const meta = {
  source: 'MapGenie',
  sourceUrl: 'https://mapgenie.io/hollow-knight/maps/hallownest',
  game: 'Hollow Knight',
  gameZh: '空洞骑士',
  title: 'Hallownest',
  titleZh: '圣巢',
  tilesBaseUrl: 'https://tiles.mapgenie.io/games/',
  tileSets,
  initialZoom: rawMeta.mapConfig.initial_zoom,
  startLat: rawMeta.mapConfig.start_lat,
  startLng: rawMeta.mapConfig.start_lng,
  iconAtlas: {
    url: iconManifest.atlas.url,
    width: iconManifest.atlas.width,
    height: iconManifest.atlas.height,
  },
  glyphs: iconManifest.glyphs,
};

const out = { meta, groups, categories, regions, locations };
const outDir = path.join(ROOT, 'data');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'map.json'), JSON.stringify(out));

// 统计
const totalLoc = locations.length;
const zhTitleCount = locations.filter((l) => l.titleZh !== l.title).length;
const zhDescCount = locations.filter((l) => l.descriptionZh).length;
console.log(`built data/map.json`);
console.log(`locations: ${totalLoc}, translated titles: ${zhTitleCount}, translated descriptions: ${zhDescCount}`);
