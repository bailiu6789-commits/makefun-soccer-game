// FLOODLIGHT CUP — Broadcast HUD, zero-thrash squad stamina DOM, bilingual 中文/EN toggle, Shot Map & Cup progression.
import { MENTALITIES, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './match.js';
import { exchangeCoinsToGems, exchangeGemsToCoins, getClubRankInfo, purchaseOrEquipSkin, purchaseUpgrade, SKIN_CATALOG, UPGRADE_CATALOG, UPGRADE_COSTS } from './shop.js';

const MENTALITY_ORDER = ['press', 'balanced', 'counter'];
const CLUB_ZH = { solaris: '索拉里斯 FC', ironport: '铁港竞技', valecrest: '瓦莱克雷斯特', harborline: '海港联' };
const ROUND_ZH = { QUARTERFINAL: '杯赛八强', SEMIFINAL: '杯赛半决赛', 'CUP FINAL': '杯赛决赛' };
const MENT_ZH = { press: '高压逼抢 · 体能×1.2', balanced: '平衡阵型', counter: '防守反击 · 省体能' };

export class MatchHud {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.lang = 'en';
    this.lastMatch = null;
    this.squadNodes = new Map();
    this.el = {
      competition: document.getElementById('hud-competition'),
      modeLabel: document.getElementById('hud-mode-label'),
      xgLabel: document.getElementById('hud-xg-label'),
      flowBadge: document.getElementById('hud-flow-badge'),
      btnMentality: document.getElementById('btn-mentality'),
      shotSpeed: document.getElementById('hud-shot-speed'),
      homeCode: document.getElementById('hud-home-code'),
      homeName: document.getElementById('hud-home-name'),
      awayCode: document.getElementById('hud-away-code'),
      awayName: document.getElementById('hud-away-name'),
      homeSwatch: document.getElementById('hud-home-swatch'),
      awaySwatch: document.getElementById('hud-away-swatch'),
      homeScore: document.getElementById('hud-home-score'),
      awayScore: document.getElementById('hud-away-score'),
      clock: document.getElementById('hud-clock'),
      half: document.getElementById('hud-half'),
      playerNum: document.getElementById('hud-player-num'),
      playerName: document.getElementById('hud-player-name'),
      playerRole: document.getElementById('hud-player-role'),
      staminaFill: document.getElementById('hud-stamina-fill'),
      squadStamina: document.getElementById('squad-stamina'),
      roarPct: document.getElementById('hud-roar-pct'),
      roarFill: document.getElementById('hud-roar-fill'),
      possHome: document.getElementById('hud-poss-home'),
      possAway: document.getElementById('hud-poss-away'),
      possBar: document.getElementById('hud-poss-bar'),
      goalBanner: document.getElementById('goal-banner'),
      goalCamPill: document.getElementById('goal-cam-pill'),
      goalTeam: document.getElementById('goal-team-label'),
      goalScorer: document.getElementById('goal-scorer-label'),
      titleOverlay: document.getElementById('title-overlay'),
      fulltimeOverlay: document.getElementById('fulltime-overlay'),
      ftTitle: document.getElementById('ft-result-title'),
      ftBracket: document.getElementById('ft-bracket-pill'),
      ftHomeName: document.getElementById('ft-home-name'),
      ftAwayName: document.getElementById('ft-away-name'),
      ftHomeScore: document.getElementById('ft-home-score'),
      ftAwayScore: document.getElementById('ft-away-score'),
      statPossHome: document.getElementById('stat-poss-home'),
      statPossAway: document.getElementById('stat-poss-away'),
      statShotsHome: document.getElementById('stat-shots-home'),
      statShotsAway: document.getElementById('stat-shots-away'),
      statPassHome: document.getElementById('stat-pass-home'),
      statPassAway: document.getElementById('stat-pass-away'),
      statXgHome: document.getElementById('stat-xg-home'),
      statXgAway: document.getElementById('stat-xg-away'),
      statTacklesHome: document.getElementById('stat-tackles-home'),
      statTacklesAway: document.getElementById('stat-tackles-away'),
      shotMapCanvas: document.getElementById('shotmap-canvas'),
      ftMvp: document.getElementById('ft-mvp-line'),
      btnLang: document.getElementById('btn-lang'),
      btnLangTitle: document.getElementById('btn-lang-title'),
      btnMute: document.getElementById('btn-mute'),
      btnMenu: document.getElementById('btn-menu'),
      btnKickoff: document.getElementById('btn-kickoff'),
      btnSpectate: document.getElementById('btn-spectate'),
      btnRematch: document.getElementById('btn-rematch'),
      btnBackMenu: document.getElementById('btn-back-menu'),
      btnShopTitle: document.getElementById('btn-shop-title'),
      btnShopFt: document.getElementById('btn-shop-ft'),
      ftRewardPill: document.getElementById('ft-reward-pill'),
      shopOverlay: document.getElementById('shop-overlay'),
      shopCoins: document.getElementById('shop-coins'),
      shopGems: document.getElementById('shop-gems'),
      shopToast: document.getElementById('shop-toast'),
      shopGrid: document.getElementById('shop-grid'),
      btnShopClose: document.getElementById('btn-shop-close'),
      btnExG2C: document.getElementById('btn-ex-g2c'),
      btnExC2G: document.getElementById('btn-ex-c2g'),
    };

    this.selectedClub = 'solaris';
    this.selectedFormation = 'diamond';
    this.selectedCup = true;
    this.selectedFormat = '5v5';
    this.selectedDiff = 'continental';
    this.currentMentality = 'press';
    this.muted = false;
    this.shopCat = 'ball';
    this.locker = callbacks.locker;

    this.bindControls();
  }

  bindControls() {
    this.bindSegmented('club-selector', 'club', (val) => {
      this.selectedClub = val;
      this.callbacks.onConfigChange({ homeClubKey: val });
    });
    this.bindSegmented('formation-selector', 'form', (val) => {
      this.selectedFormation = val;
      this.callbacks.onConfigChange({ formationKey: val });
    });
    this.bindSegmented('cup-selector', 'cup', (val) => {
      this.selectedCup = val === 'cup';
      this.selectedFormat = val === 'quick3' ? '3v3' : '5v5';
      this.callbacks.onConfigChange({ cupMode: this.selectedCup, format: this.selectedFormat, cupRound: 0 });
    });
    this.bindSegmented('difficulty-selector', 'diff', (val) => {
      this.selectedDiff = val;
      this.callbacks.onConfigChange({ difficultyKey: val });
    });

    this.el.btnMentality.addEventListener('click', () => {
      const idx = (MENTALITY_ORDER.indexOf(this.currentMentality) + 1) % MENTALITY_ORDER.length;
      this.callbacks.onConfigChange({ mentalityKey: MENTALITY_ORDER[idx] });
    });

    const toggleLang = () => {
      this.lang = this.lang === 'en' ? 'zh' : 'en';
      this.applyStaticLanguage();
      if (this.lastMatch) this.sync(this.lastMatch);
    };
    this.el.btnLang?.addEventListener('click', toggleLang);
    this.el.btnLangTitle?.addEventListener('click', toggleLang);

    this.el.btnKickoff.addEventListener('click', () => {
      this.callbacks.onStartMatch({
        homeClubKey: this.selectedClub,
        formationKey: this.selectedFormation,
        cupMode: this.selectedCup,
        cupRound: 0,
        format: this.selectedFormat,
        difficultyKey: this.selectedDiff,
        durationSeconds: 90,
        demoMode: false,
      });
    });

    this.el.btnSpectate.addEventListener('click', () => {
      this.callbacks.onStartMatch({
        homeClubKey: this.selectedClub,
        formationKey: this.selectedFormation,
        cupMode: this.selectedCup,
        cupRound: 0,
        format: this.selectedFormat,
        difficultyKey: this.selectedDiff,
        durationSeconds: 90,
        demoMode: true,
      });
    });

    this.el.btnRematch.addEventListener('click', () => this.callbacks.onNextMatch());
    this.el.btnBackMenu.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.el.btnMenu.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.el.btnMute.addEventListener('click', () => {
      this.muted = this.callbacks.onToggleMute();
      this.el.btnMute.textContent = this.lang === 'zh' ? (this.muted ? '静音' : '音效') : (this.muted ? 'MUTE' : 'SFX');
    });

    const openShop = () => {
      this.el.shopOverlay?.classList.remove('hidden');
      this.renderShop();
    };
    this.el.btnShopTitle?.addEventListener('click', openShop);
    this.el.btnShopFt?.addEventListener('click', openShop);
    this.el.btnShopClose?.addEventListener('click', () => {
      this.el.shopOverlay?.classList.add('hidden');
    });

    this.bindSegmented('shop-tabs', 'cat', (cat) => {
      this.shopCat = cat;
      this.renderShop();
    });

    this.el.btnExG2C?.addEventListener('click', () => {
      const res = exchangeGemsToCoins(this.locker);
      this.showShopToast(res.ok ? (this.lang === 'zh' ? '兑换成功：+150 金币' : 'Exchanged: +150 Coins!') : (this.lang === 'zh' ? '奖杯币不足' : 'Need 1 💎'));
      this.renderShop();
      this.syncShopButtons();
    });

    this.el.btnExC2G?.addEventListener('click', () => {
      const res = exchangeCoinsToGems(this.locker);
      this.showShopToast(res.ok ? (this.lang === 'zh' ? '兑换成功：+1 奖杯币' : 'Exchanged: +1 Gem!') : (this.lang === 'zh' ? '金币不足 (需160)' : 'Need 160 🪙'));
      this.renderShop();
      this.syncShopButtons();
    });
  }

  showShopToast(msg) {
    if (this.el.shopToast) this.el.shopToast.textContent = msg;
  }

  syncShopButtons() {
    if (!this.locker) return;
    const zh = this.lang === 'zh';
    if (this.el.btnShopTitle) this.el.btnShopTitle.textContent = `🪙 ${this.locker.coins} · 💎 ${this.locker.gems} · ${zh ? '皮肤商店' : 'SHOP'}`;
    if (this.el.btnShopFt) this.el.btnShopFt.textContent = `🪙 ${this.locker.coins} · ${zh ? '皮肤商店' : 'SHOP'}`;
    if (this.el.shopCoins) this.el.shopCoins.textContent = `🪙 ${this.locker.coins}`;
    if (this.el.shopGems) this.el.shopGems.textContent = `💎 ${this.locker.gems}`;
  }

  renderShop() {
    if (!this.el.shopGrid || !this.locker) return;
    const zh = this.lang === 'zh';
    this.syncShopButtons();
    const set = (id, t) => { const n = document.getElementById(id); if (n) n.textContent = t; };
    const { cur, next } = getClubRankInfo(this.locker);
    const rankStr = zh ? `LV.${cur.lv} ${cur.zh} (${this.locker.clubXp}${next ? `/${next.xp}` : ''} XP)` : `LV.${cur.lv} ${cur.en} (${this.locker.clubXp}${next ? `/${next.xp}` : ''} XP)`;
    set('lbl-shop-kicker', rankStr);
    set('lbl-shop-title', zh ? '皮肤商店 · 成长训练 · 货币兑换' : 'SKINS · TRAINING · EXCHANGE');
    set('lbl-exchange', zh ? '双向货币兑换' : 'CURRENCY EXCHANGE');
    const tabLabels = zh ? ['足球皮肤', '主场球衣', '球场主题', '进球特效', '成长训练'] : ['BALLS', 'KITS', 'STADIUMS', 'GOAL FX', 'TRAINING'];
    document.querySelectorAll('#shop-tabs .seg-btn').forEach((b, i) => { if (tabLabels[i]) b.textContent = tabLabels[i]; });

    this.el.shopGrid.textContent = '';
    if (this.shopCat === 'training') {
      for (const up of UPGRADE_CATALOG) {
        const lv = this.locker.upgrades[up.key] ?? 0;
        const max = lv >= 5;
        const cost = max ? 0 : UPGRADE_COSTS[lv];
        const card = document.createElement('div');
        card.className = max ? 'skin-item equipped' : 'skin-item';
        const left = document.createElement('div');
        left.className = 'skin-left';
        const sw = document.createElement('span');
        sw.className = 'skin-swatch';
        const [c1, c2] = up.preview.split(',');
        sw.style.background = `linear-gradient(135deg, ${c1} 52%, ${c2} 52%)`;
        const info = document.createElement('div');
        const nm = document.createElement('div');
        nm.className = 'skin-name';
        nm.textContent = `${zh ? up.zh : up.en} · ${'■'.repeat(lv)}${'□'.repeat(5 - lv)} LV.${lv}/5`;
        const pr = document.createElement('div');
        pr.className = 'skin-price';
        pr.textContent = zh ? up.descZh : up.descEn;
        info.append(nm, pr);
        left.append(sw, info);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = max ? 'skin-act active' : 'skin-act';
        btn.textContent = max ? (zh ? '已满级' : 'MAX') : `${zh ? '升级' : 'UPGRADE'} ${cost} 🪙`;
        btn.addEventListener('click', () => {
          const res = purchaseUpgrade(this.locker, up.key);
          if (!res.ok) {
            this.showShopToast(res.reason === 'max' ? (zh ? '该属性已满级' : 'Already MAX level') : (zh ? '金币不足，可用上方货币兑换！' : 'Need more Coins — use Exchange above!'));
            return;
          }
          this.showShopToast(zh ? `${up.zh} 升至 LV.${res.level}！` : `${up.en} upgraded to LV.${res.level}!`);
          this.callbacks.onCosmeticsChange?.();
          this.renderShop();
        });
        card.append(left, btn);
        this.el.shopGrid.appendChild(card);
      }
      return;
    }

    const items = SKIN_CATALOG[this.shopCat] ?? [];
    for (const item of items) {
      const owned = this.locker.owned[this.shopCat].includes(item.id);
      const equipped = this.locker.equipped[this.shopCat] === item.id;
      const card = document.createElement('div');
      card.className = equipped ? 'skin-item equipped' : 'skin-item';

      const left = document.createElement('div');
      left.className = 'skin-left';
      const sw = document.createElement('span');
      sw.className = 'skin-swatch';
      const [c1, c2] = item.preview.split(',');
      sw.style.background = `linear-gradient(135deg, ${c1} 52%, ${c2} 52%)`;

      const info = document.createElement('div');
      const nm = document.createElement('div');
      nm.className = 'skin-name';
      nm.textContent = zh ? item.zh : item.en;
      const pr = document.createElement('div');
      pr.className = 'skin-price';
      pr.textContent = item.cost === 0 ? (zh ? '免费默认' : 'FREE') : `${item.cost} ${item.cur === 'gems' ? '💎' : '🪙'}`;
      info.append(nm, pr);
      left.append(sw, info);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = equipped ? 'skin-act active' : owned ? 'skin-act owned' : 'skin-act';
      btn.textContent = equipped ? (zh ? '已装备' : 'EQUIPPED') : owned ? (zh ? '装备' : 'EQUIP') : (zh ? '购买' : 'BUY');
      btn.addEventListener('click', () => {
        const res = purchaseOrEquipSkin(this.locker, this.shopCat, item.id);
        if (!res.ok) {
          this.showShopToast(zh ? '余额不足，可用上方货币兑换！' : 'Not enough balance — use Exchange above!');
          return;
        }
        this.showShopToast(res.action === 'bought' ? (zh ? `已解锁并装备：${item.zh}` : `Unlocked & equipped ${item.en}!`) : (zh ? `已装备：${item.zh}` : `Equipped ${item.en}`));
        this.callbacks.onCosmeticsChange?.();
        this.renderShop();
      });

      card.append(left, btn);
      this.el.shopGrid.appendChild(card);
    }
  }

  bindSegmented(containerId, attr, onSelect) {
    const root = document.getElementById(containerId);
    if (!root) return;
    root.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        onSelect(btn.dataset[attr]);
      });
    });
  }

  clubName(team) {
    return this.lang === 'zh' ? (CLUB_ZH[team.key] ?? team.name) : team.name;
  }

  applyStaticLanguage() {
    const zh = this.lang === 'zh';
    const set = (id, text) => { const n = document.getElementById(id); if (n) n.textContent = text; };
    const setHtml = (id, html) => { const n = document.getElementById(id); if (n) n.innerHTML = html; };

    this.el.btnLang.textContent = zh ? 'EN' : '中文';
    this.el.btnMute.textContent = zh ? (this.muted ? '静音' : '音效') : (this.muted ? 'MUTE' : 'SFX');
    this.el.btnMenu.textContent = zh ? '菜单' : 'MENU';
    set('lbl-possession', zh ? '控球率' : 'POSSESSION');
    set('lbl-roar', zh ? '看台声浪' : 'CROWD ROAR');
    setHtml('hud-controls', zh
      ? '<span class="key-hint"><kbd>WASD</kbd> 移动</span><span class="key-hint"><kbd>SPACE</kbd> 传球</span><span class="key-hint"><kbd>X</kbd> 射门</span><span class="key-hint"><kbd>C</kbd> 冲刺</span><span class="key-hint"><kbd>1-3</kbd> 战术</span>'
      : '<span class="key-hint"><kbd>WASD</kbd> Move</span><span class="key-hint"><kbd>SPACE</kbd> Pass</span><span class="key-hint"><kbd>X</kbd> Shot</span><span class="key-hint"><kbd>C</kbd> Sprint</span><span class="key-hint"><kbd>1-3</kbd> Tactics</span>');

    set('lbl-title-badge', zh ? '2.5D 转播视角夜场足球' : '2.5D BROADCAST STADIUM SOCCER');
    set('lbl-title-bracket', zh ? '杯赛签表：八强 → 半决赛 → 决赛' : 'CUP BRACKET: QF → SF → FINAL');
    setHtml('lbl-game-title', zh ? '泛光灯 <span>杯赛</span>' : 'FLOODLIGHT <span>CUP</span>');
    set('lbl-game-sub', zh ? '连续短传触发连传加成，实时切换高压逼抢阵线，起脚轰出弧线电梯球洞穿 3D 球网。' : 'Chain passing triangles for Flow Boosts, switch pressing lines on the fly, and bend rising strikes into billowing 3D nets.');
    set('lbl-club', zh ? '选择俱乐部（4 支原创球队）' : 'SELECT YOUR CLUB (4 ORIGINAL SIDES)');
    set('lbl-formation', zh ? '阵型选择' : 'FORMATION');
    set('lbl-mode', zh ? '模式与赛制' : 'MODE & FORMAT');
    set('lbl-diff', zh ? '难度' : 'DIFFICULTY');

    document.querySelectorAll('#club-selector .seg-btn').forEach((b) => {
      const k = b.dataset.club;
      b.textContent = zh ? CLUB_ZH[k] : (k === 'solaris' ? 'SOLARIS FC' : k === 'ironport' ? 'IRONPORT SC' : k.toUpperCase());
    });
    const cupBtns = document.querySelectorAll('#cup-selector .seg-btn');
    if (cupBtns[0]) cupBtns[0].textContent = zh ? '杯赛 5v5' : 'CUP 5v5';
    if (cupBtns[1]) cupBtns[1].textContent = zh ? '极速 3v3' : 'TURBO 3v3';
    const diffBtns = document.querySelectorAll('#difficulty-selector .seg-btn');
    if (diffBtns[0]) diffBtns[0].textContent = zh ? '俱乐部' : 'CLUB';
    if (diffBtns[1]) diffBtns[1].textContent = zh ? '职业' : 'PRO';
    if (diffBtns[2]) diffBtns[2].textContent = zh ? '杯赛级' : 'CUP';

    setHtml('title-controls', zh
      ? '<div><strong>WASD / 方向键 / 鼠标</strong> — 盘带与瞄准</div><div><strong>空格 / Z / 左键</strong> — 传球（3连传加成）/ 切换球员</div><div><strong>长按 X / Shift / 右键</strong> — 蓄力弧线电梯球射门</div><div><strong>C</strong> 冲刺·铲球 • <strong>1 / 2 / 3</strong> 高压 / 平衡 / 反击</div>'
      : '<div><strong>WASD / Arrows / Mouse</strong> — Dribble &amp; Aim</div><div><strong>Space / Z / LMB</strong> — Pass (3+ = Flow Boost) / Switch</div><div><strong>Hold X / Shift / RMB</strong> — Charge Rising Curl Shot</div><div><strong>C</strong> Sprint·Tackle • <strong>1 / 2 / 3</strong> Press / Balanced / Counter</div>');

    this.el.btnKickoff.textContent = zh ? '开始比赛' : 'KICK OFF MATCH';
    this.el.btnSpectate.textContent = zh ? '观看 AI 演示' : 'WATCH AI DEMO';
    set('lbl-ft-pill', zh ? '全场结束 • 90:00' : 'FULL TIME • 90:00');
    set('lbl-stat-poss', zh ? '控球率' : 'POSSESSION');
    set('lbl-stat-shots', zh ? '射门 (射正)' : 'SHOTS (ON TARGET)');
    set('lbl-stat-pass', zh ? '传球成功率' : 'PASS ACCURACY');
    set('lbl-stat-xg', zh ? '预期进球 (xG)' : 'EXPECTED GOALS (xG)');
    set('lbl-stat-tackles', zh ? '成功抢断' : 'TACKLES WON');
    set('lbl-shotmap', zh ? '射门分布图 (★ = 进球)' : 'MATCH SHOT MAP (★ = GOAL)');
    this.el.btnBackMenu.textContent = zh ? '返回设置' : 'CHANGE MATCH SETUP';
    this.syncShopButtons();
    if (!this.el.shopOverlay?.classList.contains('hidden')) this.renderShop();
  }

  syncSquadStamina(match) {
    const container = this.el.squadStamina;
    if (!container) return;
    const homeSquad = match.players.filter((p) => p.team === 'home');

    // Rebuild DOM nodes ONLY when roster count/IDs change (zero per-frame DOM thrashing!)
    if (this.squadNodes.size !== homeSquad.length || homeSquad.some((p) => !this.squadNodes.has(p.id))) {
      container.textContent = '';
      this.squadNodes.clear();
      for (const p of homeSquad) {
        const item = document.createElement('div');
        item.className = 'sq-item';
        const num = document.createElement('span');
        num.className = 'sq-num';
        num.textContent = `#${p.num}`;
        const bar = document.createElement('div');
        bar.className = 'sq-bar';
        const fill = document.createElement('div');
        fill.className = 'sq-fill';
        bar.appendChild(fill);
        item.append(num, bar);
        container.appendChild(item);
        this.squadNodes.set(p.id, { item, num, fill });
      }
    }

    for (const p of homeSquad) {
      const node = this.squadNodes.get(p.id);
      if (!node) continue;
      const pct = Math.round(p.stamina);
      const col = pct > 50 ? '#22c55e' : pct > 25 ? '#f59e0b' : '#ef4444';
      node.item.classList.toggle('active', p.id === match.controlledId);
      node.fill.style.width = `${pct}%`;
      node.fill.style.background = col;
    }
  }

  sync(match) {
    this.lastMatch = match;
    const zh = this.lang === 'zh';
    this.currentMentality = match.mentalityKey;
    const ment = MENTALITIES[match.mentalityKey] ?? MENTALITIES.balanced;
    const roundLbl = match.getCupRoundInfo().label;

    this.el.competition.textContent = match.cupMode
      ? (zh ? (ROUND_ZH[roundLbl] ?? roundLbl) : `CUP ${roundLbl}`)
      : (zh ? '泛光灯杯赛' : 'FLOODLIGHT CUP');
    this.el.modeLabel.textContent = match.format.toUpperCase();
    this.el.xgLabel.textContent = `xG ${match.stats.xg.home.toFixed(2)} - ${match.stats.xg.away.toFixed(2)}`;

    const flowCount = match.passChain?.team === 'home' ? Math.min(3, match.passChain.count) : 0;
    const dots = '●'.repeat(flowCount) + '○'.repeat(3 - flowCount);
    this.el.flowBadge.textContent = `${zh ? '连传' : 'FLOW'} ${dots}`;
    this.el.flowBadge.classList.toggle('active', flowCount >= 3);

    const stamTag = ment.staminaCost > 1.05 ? ' · STAM ×1.2' : ment.staminaCost < 0.95 ? ' · SAVE STAM' : '';
    this.el.btnMentality.textContent = zh
      ? `${ment.hotkey} ${MENT_ZH[ment.key]}`
      : `${ment.hotkey} ${ment.label}${stamTag}`;
    this.el.btnMentality.style.borderColor = ment.color;

    if (match.lastShotKmh > 0) {
      this.el.shotSpeed.textContent = `${match.lastShotKmh} KM/H`;
      this.el.shotSpeed.classList.remove('hidden');
    } else {
      this.el.shotSpeed.classList.add('hidden');
    }

    this.el.homeCode.textContent = TEAMS.home.code;
    this.el.homeName.textContent = this.clubName(TEAMS.home);
    this.el.awayCode.textContent = TEAMS.away.code;
    this.el.awayName.textContent = this.clubName(TEAMS.away);
    this.el.homeSwatch.style.background = `linear-gradient(135deg, ${TEAMS.home.jersey} 55%, ${TEAMS.home.sash} 55%)`;
    this.el.awaySwatch.style.background = `linear-gradient(135deg, ${TEAMS.away.jersey} 55%, ${TEAMS.away.sash} 55%)`;

    this.el.homeScore.textContent = String(match.score.home);
    this.el.awayScore.textContent = String(match.score.away);
    this.el.clock.textContent = match.getFormattedClock();

    const ratio = match.matchClock / (match.durationSeconds || 1);
    this.el.half.textContent = match.phase === PHASE_FULLTIME
      ? (zh ? '完场' : 'FT')
      : ratio >= 0.5 ? (zh ? '下半场' : '2ND') : (zh ? '上半场' : '1ST');

    const active = match.getControlledPlayer();
    if (active) {
      this.el.playerNum.textContent = String(active.num);
      this.el.playerName.textContent = active.name;
      this.el.playerRole.textContent = active.role;
      this.el.staminaFill.style.width = `${Math.round(active.stamina)}%`;
      this.el.staminaFill.style.background =
        active.stamina > 50
          ? 'linear-gradient(90deg, #22c55e, #86efac)'
          : active.stamina > 25
            ? 'linear-gradient(90deg, #f59e0b, #fde047)'
            : 'linear-gradient(90deg, #ef4444, #fca5a5)';
    }

    this.syncSquadStamina(match);

    const roarPct = Math.round(Math.max(15, Math.min(100, match.crowdExcitement * 100)));
    if (this.el.roarPct) this.el.roarPct.textContent = `${roarPct}%`;
    if (this.el.roarFill) this.el.roarFill.style.width = `${roarPct}%`;

    const poss = match.getPossessionPercent();
    this.el.possHome.textContent = `${TEAMS.home.code} ${poss.home}%`;
    this.el.possAway.textContent = `${poss.away}% ${TEAMS.away.code}`;
    this.el.possBar.style.width = `${poss.home}%`;
    this.el.possBar.style.background = TEAMS.home.jersey;

    if (match.phase === PHASE_GOAL && match.lastGoal) {
      const teamLabel = match.lastGoal.team === 'home' ? this.clubName(TEAMS.home) : this.clubName(TEAMS.away);
      this.el.goalTeam.textContent = zh ? `${teamLabel} 破门得分！` : `${teamLabel} SCORES!`;
      const chainPrefix = match.passChain && match.passChain.count >= 3
        ? (zh ? `${match.passChain.count}脚连传配合 • ` : `${match.passChain.count}-PASS MOVE • `)
        : '';
      this.el.goalScorer.textContent = zh
        ? `${match.lastGoal.scorerName} • ${match.lastGoal.minute}' • ${chainPrefix}${match.lastGoal.speedKmh} KM/H 死角世界波`
        : `${match.lastGoal.scorerName} • ${match.lastGoal.minute}' • ${chainPrefix}${match.lastGoal.speedKmh} KM/H TOP CORNER`;
      this.el.goalBanner.classList.remove('hidden');
      this.el.goalCamPill?.classList.remove('hidden');
    } else {
      this.el.goalBanner.classList.add('hidden');
      this.el.goalCamPill?.classList.add('hidden');
    }

    this.el.titleOverlay.classList.toggle('hidden', match.phase !== PHASE_TITLE);
    this.el.fulltimeOverlay.classList.toggle('hidden', match.phase !== PHASE_FULLTIME);

    if (match.phase === PHASE_FULLTIME) {
      this.syncFulltimeStats(match, poss);
    }
  }

  syncFulltimeStats(match, poss) {
    const zh = this.lang === 'zh';
    const h = match.score.home;
    const a = match.score.away;
    const homeNm = this.clubName(TEAMS.home);
    const awayNm = this.clubName(TEAMS.away);

    this.el.ftTitle.textContent = h > a
      ? (zh ? `${homeNm} 获胜！` : `${homeNm} VICTORY`)
      : a > h ? (zh ? `${awayNm} 获胜` : `${awayNm} VICTORY`) : (zh ? '势均力敌战平' : 'HARD-FOUGHT DRAW');
    this.el.ftHomeName.textContent = homeNm;
    this.el.ftAwayName.textContent = awayNm;
    this.el.ftHomeScore.textContent = String(h);
    this.el.ftAwayScore.textContent = String(a);

    this.el.statPossHome.textContent = `${poss.home}%`;
    this.el.statPossAway.textContent = `${poss.away}%`;
    this.el.statShotsHome.textContent = `${match.stats.shots.home} (${match.stats.shotsOnTarget.home})`;
    this.el.statShotsAway.textContent = `${match.stats.shots.away} (${match.stats.shotsOnTarget.away})`;

    const homePassPct = match.stats.passesAttempted.home
      ? Math.round((match.stats.passesCompleted.home / match.stats.passesAttempted.home) * 100) : 84;
    const awayPassPct = match.stats.passesAttempted.away
      ? Math.round((match.stats.passesCompleted.away / match.stats.passesAttempted.away) * 100) : 76;

    this.el.statPassHome.textContent = `${homePassPct}%`;
    this.el.statPassAway.textContent = `${awayPassPct}%`;
    this.el.statXgHome.textContent = match.stats.xg.home.toFixed(2);
    this.el.statXgAway.textContent = match.stats.xg.away.toFixed(2);
    this.el.statTacklesHome.textContent = String(match.stats.tacklesWon.home);
    this.el.statTacklesAway.textContent = String(match.stats.tacklesWon.away);

    const mvp = [...match.players].sort((x, y) => y.goals - x.goals || (x.team === 'home' ? -1 : 1))[0];
    const gTxt = mvp && mvp.goals > 0
      ? (zh ? `${mvp.goals} 粒进球` : `${mvp.goals} GOAL${mvp.goals > 1 ? 'S' : ''}`)
      : (zh ? '组织核心' : 'PLAYMAKER');
    this.el.ftMvp.textContent = `${zh ? '全场最佳' : 'MVP'}: #${mvp ? mvp.num : 9} ${mvp ? mvp.name : 'VARGA'} • ${gTxt}`;

    if (match.cupMode && h > a && match.cupRound < 2) {
      this.el.ftBracket.textContent = zh
        ? (match.cupRound === 0 ? '八强 ✓ → 半决赛 → 决赛' : '八强 ✓ → 半决赛 ✓ → 杯赛决赛')
        : (match.cupRound === 0 ? 'QF ✓ → SEMIFINAL → FINAL' : 'QF ✓ → SF ✓ → CUP FINAL');
      this.el.btnRematch.textContent = zh
        ? (match.cupRound === 0 ? '晋级半决赛' : '晋级杯赛决赛')
        : (match.cupRound === 0 ? 'ADVANCE TO SEMIFINAL' : 'PLAY CUP FINAL');
    } else {
      this.el.ftBracket.textContent = match.cupMode && h > a
        ? (zh ? '🏆 泛光灯杯赛总冠军' : '🏆 FLOODLIGHT CUP CHAMPIONS')
        : (zh ? '比赛结束' : 'CUP MATCH COMPLETE');
      this.el.btnRematch.textContent = zh ? '再来一局' : 'PLAY REMATCH';
    }

    this.syncShopButtons();
    if (this.el.ftRewardPill) {
      const rw = this.locker?.lastReward ?? { coins: 220, gems: 1, xp: 180, level: this.locker?.clubLevel ?? 1 };
      this.el.ftRewardPill.textContent = zh
        ? `LV.${rw.level} · +${rw.xp ?? 180} XP · +${rw.coins} 🪙${rw.gems > 0 ? ` · +${rw.gems} 💎` : ''}`
        : `LV.${rw.level} · +${rw.xp ?? 180} XP · +${rw.coins} 🪙${rw.gems > 0 ? ` · +${rw.gems} 💎` : ''}`;
    }

    this.drawShotMap(match);
  }

  drawShotMap(match) {
    const canvas = this.el.shotMapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect((i * w) / 8, 0, w / 8, h);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.beginPath();
    ctx.moveTo(w / 2, 6);
    ctx.lineTo(w / 2, h - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(6, h * 0.24, 28, h * 0.52);
    ctx.strokeRect(w - 34, h * 0.24, 28, h * 0.52);

    for (const s of match.stats.shotMap ?? []) {
      const sx = 6 + s.x * (w - 12);
      const sy = 6 + s.y * (h - 12);
      const color = s.team === 'home' ? TEAMS.home.jersey : '#60a5fa';
      if (s.scored) {
        ctx.fillStyle = color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 6.5 : 2.8;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
          else ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}
