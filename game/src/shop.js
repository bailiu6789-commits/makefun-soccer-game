// FLOODLIGHT CUP — Skins catalog, match rewards, localStorage locker persistence, and dual-currency exchange.

const STORAGE_KEY = 'floodlight_cup_locker_v1';

export const SKIN_CATALOG = {
  ball: [
    { id: 'classic', en: 'Classic Match', zh: '经典比赛球', cost: 0, cur: 'coins', preview: '#ffffff,#0f172a', primary: '#ffffff', panel: '#0f172a', trail: 'rgba(186,230,253,', shotTrail: 'rgba(253,224,71,' },
    { id: 'solar', en: 'Solar Gold', zh: '鎏金冠军球', cost: 100, cur: 'coins', preview: '#fde047,#b45309', primary: '#fde047', panel: '#78350f', trail: 'rgba(253,224,71,', shotTrail: 'rgba(251,191,36,' },
    { id: 'plasma', en: 'Plasma Neon', zh: '赛博电光球', cost: 160, cur: 'coins', preview: '#22d3ee,#7c3aed', primary: '#67e8f9', panel: '#4c1d95', trail: 'rgba(34,211,238,', shotTrail: 'rgba(167,139,250,' },
    { id: 'comet', en: 'Crimson Comet', zh: '烈焰彗星球', cost: 1, cur: 'gems', preview: '#fb7185,#ea580c', primary: '#fdba74', panel: '#991b1b', trail: 'rgba(251,146,60,', shotTrail: 'rgba(244,63,94,' },
  ],
  kit: [
    { id: 'club', en: 'Club Classic', zh: '俱乐部经典', cost: 0, cur: 'coins', preview: '#f5b700,#c81d25', override: null },
    { id: 'midnight', en: 'Midnight Gold', zh: '暗夜黑金', cost: 120, cur: 'coins', preview: '#111827,#f5b700', override: { jersey: '#111827', sash: '#f5b700', shorts: '#090d16', socks: '#f5b700', numberColor: '#fef08a' } },
    { id: 'sakura', en: 'Sakura Strike', zh: '樱绯闪电', cost: 180, cur: 'coins', preview: '#fb7185,#be123c', override: { jersey: '#fb7185', sash: '#be123c', shorts: '#f8fafc', socks: '#fb7185', numberColor: '#ffffff' } },
    { id: 'aurora', en: 'Aurora Cyber', zh: '极光幻影', cost: 2, cur: 'gems', preview: '#14b8a6,#7c3aed', override: { jersey: '#14b8a6', sash: '#7c3aed', shorts: '#0f172a', socks: '#5eead4', numberColor: '#ffffff' } },
  ],
  stadium: [
    { id: 'night', en: 'Floodlight Night', zh: '经典夜场', cost: 0, cur: 'coins', preview: '#060b16,#177c38', skyTop: '#060c1a', skyMid: '#10203a', turfA: '#177c38', turfB: '#219647', apron: '#0d4a22', beam: 'rgba(255,244,205,' },
    { id: 'sunset', en: 'Golden Sunset', zh: '落日黄昏', cost: 150, cur: 'coins', preview: '#7c2d12,#2b7a3d', skyTop: '#240f1d', skyMid: '#6b2737', turfA: '#23783b', turfB: '#2d8f46', apron: '#1a4f2c', beam: 'rgba(254,202,120,' },
    { id: 'frost', en: 'Arctic Frost', zh: '极地雪夜', cost: 220, cur: 'coins', preview: '#0c2d48,#1b6e58', skyTop: '#061529', skyMid: '#0e3554', turfA: '#196e52', turfB: '#208563', apron: '#10473a', beam: 'rgba(186,242,255,' },
  ],
  fx: [
    { id: 'confetti', en: 'Stadium Confetti', zh: '经典彩带', cost: 0, cur: 'coins', preview: '#f5b700,#dc2626', colors: null, shock: '#fde047', doubleShock: false },
    { id: 'crown', en: 'Golden Supernova', zh: '黄金星爆', cost: 140, cur: 'coins', preview: '#fef08a,#f59e0b', colors: ['#fef08a', '#facc15', '#f59e0b', '#ffffff'], shock: '#fef08a', doubleShock: true },
    { id: 'lightning', en: 'Electric Storm', zh: '雷霆电弧', cost: 1, cur: 'gems', preview: '#38bdf8,#a855f7', colors: ['#38bdf8', '#818cf8', '#e0f2fe', '#c084fc'], shock: '#38bdf8', doubleShock: true },
  ],
};

export const UPGRADE_CATALOG = [
  { key: 'pace', en: 'Pace & Sprint', zh: '速度爆发', descEn: '+4% speed / lv', descZh: '每级 +4% 移动与冲刺速度', preview: '#22c55e,#15803d' },
  { key: 'shot', en: 'Shot & Curl', zh: '爆射弧线', descEn: '+5% shot & curl / lv', descZh: '每级 +5% 射门球速与弧线', preview: '#f59e0b,#dc2626' },
  { key: 'stamina', en: 'Stamina Core', zh: '体能续航', descEn: '-6% drain, +8% rec / lv', descZh: '每级 -6% 消耗 / +8% 回复', preview: '#38bdf8,#1d4ed8' },
  { key: 'passing', en: 'Pass & Flow', zh: '传控连击', descEn: '+5% pass speed / lv', descZh: '每级 +5% 传球球速与流畅度', preview: '#a855f7,#6d28d9' },
];

export const UPGRADE_COSTS = [60, 100, 150, 210, 280];

export const CLUB_RANKS = [
  { lv: 1, xp: 0, en: 'Rookie', zh: '新秀俱乐部' },
  { lv: 2, xp: 200, en: 'Contender', zh: '竞争劲旅' },
  { lv: 3, xp: 500, en: 'Continental', zh: '洲际豪门' },
  { lv: 4, xp: 950, en: 'Champion', zh: '冠军之师' },
  { lv: 5, xp: 1550, en: 'Legend', zh: '传奇王朝' },
];

function createDefaultLocker() {
  return {
    coins: 280,
    gems: 2,
    clubXp: 0,
    clubLevel: 1,
    upgrades: { pace: 0, shot: 0, stamina: 0, passing: 0 },
    owned: {
      ball: ['classic'],
      kit: ['club'],
      stadium: ['night'],
      fx: ['confetti'],
    },
    equipped: {
      ball: 'classic',
      kit: 'club',
      stadium: 'night',
      fx: 'confetti',
    },
    lastReward: null,
  };
}

export function loadLockerState() {
  const base = createDefaultLocker();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (typeof parsed.coins === 'number') base.coins = Math.max(0, Math.floor(parsed.coins));
    if (typeof parsed.gems === 'number') base.gems = Math.max(0, Math.floor(parsed.gems));
    if (typeof parsed.clubXp === 'number') base.clubXp = Math.max(0, Math.floor(parsed.clubXp));
    if (typeof parsed.clubLevel === 'number') base.clubLevel = Math.max(1, Math.min(5, Math.floor(parsed.clubLevel)));
    for (const k of ['pace', 'shot', 'stamina', 'passing']) {
      if (typeof parsed.upgrades?.[k] === 'number') base.upgrades[k] = Math.max(0, Math.min(5, Math.floor(parsed.upgrades[k])));
    }
    for (const cat of ['ball', 'kit', 'stadium', 'fx']) {
      if (Array.isArray(parsed.owned?.[cat])) {
        base.owned[cat] = [...new Set([...base.owned[cat], ...parsed.owned[cat]])];
      }
      if (typeof parsed.equipped?.[cat] === 'string' && base.owned[cat].includes(parsed.equipped[cat])) {
        base.equipped[cat] = parsed.equipped[cat];
      }
    }
  } catch {}
  return base;
}

export function saveLockerState(locker) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      coins: locker.coins,
      gems: locker.gems,
      clubXp: locker.clubXp,
      clubLevel: locker.clubLevel,
      upgrades: locker.upgrades,
      owned: locker.owned,
      equipped: locker.equipped,
    }));
  } catch {}
}

export function getActiveCosmetics(locker) {
  const find = (cat) =>
    SKIN_CATALOG[cat].find((item) => item.id === locker.equipped[cat]) ?? SKIN_CATALOG[cat][0];
  return {
    ball: find('ball'),
    kit: find('kit'),
    stadium: find('stadium'),
    fx: find('fx'),
  };
}

export function purchaseOrEquipSkin(locker, cat, id) {
  const item = SKIN_CATALOG[cat]?.find((s) => s.id === id);
  if (!item) return { ok: false, reason: 'invalid' };
  const ownedList = locker.owned[cat];
  if (ownedList.includes(id)) {
    locker.equipped[cat] = id;
    saveLockerState(locker);
    return { ok: true, action: 'equipped', item };
  }
  const balanceKey = item.cur === 'gems' ? 'gems' : 'coins';
  if (locker[balanceKey] < item.cost) {
    return { ok: false, reason: 'funds', item };
  }
  locker[balanceKey] -= item.cost;
  ownedList.push(id);
  locker.equipped[cat] = id;
  saveLockerState(locker);
  return { ok: true, action: 'bought', item };
}

export function exchangeGemsToCoins(locker) {
  if (locker.gems < 1) return { ok: false };
  locker.gems -= 1;
  locker.coins += 150;
  saveLockerState(locker);
  return { ok: true, coinsDelta: 150, gemsDelta: -1 };
}

export function exchangeCoinsToGems(locker) {
  if (locker.coins < 160) return { ok: false };
  locker.coins -= 160;
  locker.gems += 1;
  saveLockerState(locker);
  return { ok: true, coinsDelta: -160, gemsDelta: 1 };
}

export function getClubRankInfo(locker) {
  let cur = CLUB_RANKS[0];
  let next = CLUB_RANKS[1];
  for (let i = 0; i < CLUB_RANKS.length; i++) {
    if (locker.clubXp >= CLUB_RANKS[i].xp) {
      cur = CLUB_RANKS[i];
      next = CLUB_RANKS[i + 1] ?? null;
    }
  }
  return { cur, next };
}

export function getUpgradeBonuses(locker) {
  const u = locker?.upgrades ?? { pace: 0, shot: 0, stamina: 0, passing: 0 };
  return {
    paceMult: 1 + u.pace * 0.04,
    shotMult: 1 + u.shot * 0.05,
    staminaDrainMult: Math.max(0.65, 1 - u.stamina * 0.06),
    staminaRecMult: 1 + u.stamina * 0.08,
    passSpeedMult: 1 + u.passing * 0.05,
  };
}

export function purchaseUpgrade(locker, key) {
  const curLv = locker.upgrades[key] ?? 0;
  if (curLv >= 5) return { ok: false, reason: 'max' };
  const cost = UPGRADE_COSTS[curLv];
  if (locker.coins < cost) return { ok: false, reason: 'funds', cost };
  locker.coins -= cost;
  locker.upgrades[key] = curLv + 1;
  saveLockerState(locker);
  return { ok: true, level: curLv + 1, cost };
}

export function awardMatchRewards(locker, match) {
  const goals = match.score.home;
  const won = match.score.home > match.score.away;
  const draw = match.score.home === match.score.away;
  const flowGoals = match.stats.flowGoals ?? 0;
  const bonus = goals >= 2 ? 60 : 0;
  let coinsEarned = goals * 40 + flowGoals * 25 + (won ? 120 : draw ? 50 : 25) + bonus;
  const gemsEarned = won && match.cupMode ? (match.cupRound >= 2 ? 3 : 1) : 0;
  const xpEarned = goals * 50 + flowGoals * 25 + (won ? 90 : 0) + 40;

  const prevLevel = locker.clubLevel;
  locker.clubXp += xpEarned;
  const { cur } = getClubRankInfo(locker);
  locker.clubLevel = cur.lv;
  const leveledUp = locker.clubLevel > prevLevel;
  if (leveledUp) coinsEarned += 100;

  locker.coins += coinsEarned;
  locker.gems += gemsEarned;
  locker.lastReward = { coins: coinsEarned, gems: gemsEarned, xp: xpEarned, level: locker.clubLevel, leveledUp };
  saveLockerState(locker);
  return locker.lastReward;
}
