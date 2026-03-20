const PAIRS = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "NZD/USD", "USD/CHF", "GBP/JPY"];
const TABS = [
  { id: "scan", label: "АНАЛИЗ" },
  { id: "multi", label: "МУЛЬТИ" },
  { id: "alerts", label: "АЛЕРТЫ" },
  { id: "history", label: "ИСТОРИЯ" }
];
const MODES = [
  { id: "deep", title: "🔬 Глубокий", subtitle: "Структура, OB/FVG, DXY, новости, MTF" },
  { id: "quick", title: "⚡ Быстрый", subtitle: "Короткий сигнал, зона входа и RR" }
];
const LOADING_TEXT = {
  deep: [
    "Ищу реальную цену и рыночный фон",
    "Проверяю D1 / H4 / H1",
    "Собираю OB / FVG / liquidity",
    "Фильтрую новостной риск",
    "Строю conservative plan"
  ],
  quick: [
    "Сканирую текущую цену",
    "Проверяю новостной риск",
    "Формирую быстрый сигнал"
  ]
};

const els = {
  tabs: document.getElementById("tabs"),
  pairChips: document.getElementById("pairChips"),
  modeSwitch: document.getElementById("modeSwitch"),
  clockTime: document.getElementById("clockTime"),
  sessionDot: document.getElementById("sessionDot"),
  sessionName: document.getElementById("sessionName"),
  apiEndpoint: document.getElementById("apiEndpoint"),
  apiModel: document.getElementById("apiModel"),
  apiKey: document.getElementById("apiKey"),
  responseMode: document.getElementById("responseMode"),
  deepPromptPreview: document.getElementById("deepPromptPreview"),
  quickPromptPreview: document.getElementById("quickPromptPreview"),
  scanStatusHero: document.getElementById("scanStatusHero"),
  mainStatusPill: document.getElementById("mainStatusPill"),
  scanMeta: document.getElementById("scanMeta"),
  scanHeadline: document.getElementById("scanHeadline"),
  scanDescription: document.getElementById("scanDescription"),
  metricPair: document.getElementById("metricPair"),
  metricMode: document.getElementById("metricMode"),
  metricSource: document.getElementById("metricSource"),
  loadingBlock: document.getElementById("loadingBlock"),
  loadingText: document.getElementById("loadingText"),
  errorBox: document.getElementById("errorBox"),
  analysisContent: document.getElementById("analysisContent"),
  jsonOutput: document.getElementById("jsonOutput"),
  textSummary: document.getElementById("textSummary"),
  multiGrid: document.getElementById("multiGrid"),
  multiProgressLabel: document.getElementById("multiProgressLabel"),
  multiProgressFill: document.getElementById("multiProgressFill"),
  alertsContent: document.getElementById("alertsContent"),
  historyContent: document.getElementById("historyContent"),
  runScan: document.getElementById("runScan"),
  runMultiScan: document.getElementById("runMultiScan"),
  loadDemo: document.getElementById("loadDemo"),
  copyJson: document.getElementById("copyJson"),
  copyDeepPrompt: document.getElementById("copyDeepPrompt"),
  copyQuickPrompt: document.getElementById("copyQuickPrompt"),
  requestNotifications: document.getElementById("requestNotifications"),
  clearHistory: document.getElementById("clearHistory")
};

const state = {
  pair: "EUR/USD",
  mode: "deep",
  tab: "scan",
  loading: false,
  loadingTimer: null,
  loadingIndex: 0,
  responseMode: "demo",
  config: {
    endpoint: "",
    model: "claude-sonnet-4-20250514",
    apiKey: ""
  },
  result: null,
  multiResults: [],
  history: [],
  alerts: [],
  notificationPermission: window.Notification ? Notification.permission : "unsupported"
};

function getMoscowClock() {
  return new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Europe/Moscow"
  }).format(new Date());
}

function getMoscowHour() {
  return Number(new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", hour12: false, timeZone: "Europe/Moscow" }).format(new Date()));
}

function getSession() {
  const hour = getMoscowHour();
  if (hour >= 10 && hour < 19) return { name: "ЛОНДОН", color: "#2ae0a0" };
  if (hour >= 16 && hour < 24) return { name: "НЬЮ-ЙОРК", color: "#f0d060" };
  if (hour >= 3 && hour < 12) return { name: "АЗИЯ", color: "#78a9ff" };
  return { name: "ОФФ-МАРКЕТ", color: "#8899bb" };
}

function saveLocal(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function readLocal(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function formatPrice(pair, value) {
  const digits = pair.includes("JPY") ? 3 : 4;
  return Number(value).toFixed(digits);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function extractJSON(text) {
  const cleaned = String(text)
    .replace(/<cite[^>]*>[\s\S]*?<\/cite>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .replace(/\u00a0/g, " ")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    // noop
  }

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    const candidate = cleaned.slice(start, end + 1);
    try {
      return JSON.parse(candidate);
    } catch (error) {
      // noop
    }
  }

  throw new Error("Не удалось разобрать JSON-ответ AI.");
}

function extractJSONArray(text) {
  const cleaned = String(text)
    .replace(/<cite[^>]*>[\s\S]*?<\/cite>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
  } catch (error) {
    // noop
  }

  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start !== -1 && end > start) {
    return JSON.parse(cleaned.slice(start, end + 1));
  }

  throw new Error("Не удалось разобрать массив результатов.");
}

function enforceRR(setup, isBuy) {
  if (!setup || setup.entry_num == null || setup.sl_num == null) return setup;
  const entry = Number(setup.entry_num);
  const sl = Number(setup.sl_num);
  const risk = Math.abs(entry - sl);
  if (!risk) return setup;
  const direction = isBuy ? 1 : -1;
  const minTp1 = entry + direction * risk * 2.2;
  const minTp2 = entry + direction * risk * 3.2;
  const fix = (value, target) => (isBuy ? Math.max(Number(value), target) : Math.min(Number(value), target));
  setup.tp1_num = fix(setup.tp1_num, minTp1);
  setup.tp2_num = fix(setup.tp2_num ?? setup.tp1_num, minTp2);
  setup.tp1 = formatPrice(state.pair, setup.tp1_num);
  setup.tp2 = formatPrice(state.pair, setup.tp2_num);
  return setup;
}

function buildDeepPrompt(pair, dateStr, timeStr) {
  return `CRITICAL: return only a valid JSON object. Pair: ${pair}. Date: ${dateStr}. Time: ${timeStr} Moscow time.
Use live search for current price, market structure, nearest macro events, and DXY if USD is in pair.
Return Russian text and include: context, market_regime, confidence, sr_levels, ob_fvg, buy, sell, mtf, news, tips, no_trade.`;
}

function buildQuickPrompt(pair, dateStr, timeStr) {
  return `Return only a compact JSON object in Russian for ${pair}. Date: ${dateStr}. Time: ${timeStr} MSK.
Use live search first. Required fields: mode, context, signal, confidence, entry_num, entry_zone, sl_num, sl, tp1_num, tp1, tp2_num, tp2, regime, reason, news_risk, no_trade_reason.`;
}

function buildMultiPrompt(pairs, dateStr, timeStr) {
  return `Return only a JSON array in Russian for live quick scan of pairs: ${pairs.join(", ")}. Date: ${dateStr}. Time: ${timeStr} MSK.
Each item: pair, signal, confidence, entry_num, entry_zone, sl_num, tp1_num, context, regime, news_risk.`;
}

function pairSeed(pair) {
  return pair.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
}

function basePriceForPair(pair) {
  const map = {
    "EUR/USD": 1.0842,
    "GBP/USD": 1.2718,
    "USD/JPY": 149.42,
    "AUD/USD": 0.6584,
    "USD/CAD": 1.3568,
    "NZD/USD": 0.6115,
    "USD/CHF": 0.8891,
    "GBP/JPY": 189.64
  };
  return map[pair] || 1.1111;
}

function buildDemoDeepResult(pair) {
  const seed = pairSeed(pair);
  const base = basePriceForPair(pair);
  const isBuy = seed % 3 !== 0;
  const isJpy = pair.includes("JPY");
  const step = isJpy ? 0.18 : 0.0014;
  const entry = Number((base + (isBuy ? -step : step)).toFixed(isJpy ? 3 : 4));
  const sl = Number((entry + (isBuy ? -step * 1.15 : step * 1.15)).toFixed(isJpy ? 3 : 4));
  const tp1 = Number((entry + (isBuy ? step * 2.7 : -step * 2.7)).toFixed(isJpy ? 3 : 4));
  const tp2 = Number((entry + (isBuy ? step * 4.1 : -step * 4.1)).toFixed(isJpy ? 3 : 4));
  const newsMinutes = 70 + (seed % 180);
  const blocked = seed % 7 === 0;
  const subtype = blocked ? "compression" : isBuy ? "pullback" : "bearish_trend";
  const confidence = 62 + (seed % 25);

  const result = {
    mode: "deep",
    context: `Цена ${pair}: ${formatPrice(pair, base)} — ${blocked ? "рынок сжат и требует терпения" : isBuy ? "коррекция в discount-зону у бычьего OB" : "возврат в premium-зону перед продолжением вниз"}.`,
    market_regime: {
      type: blocked ? "compression" : isBuy ? "pullback" : "trend",
      subtype,
      description: blocked
        ? "Структура не даёт чистого continuation setup: высокая вероятность ложного импульса до новости."
        : isBuy
          ? "Старшие ТФ удерживают bullish bias, а H1 возвращается в зону стоимости после sweep ликвидности."
          : "H4/D1 сохраняют bearish bias, а текущий откат возвращает цену в premium area для sell limit.",
      score: confidence,
      dxy_bias: pair.includes("USD") ? (isBuy ? "DXY нейтрально-слабый" : "DXY умеренно сильный") : "USD-фон вторичен"
    },
    confidence: {
      score: confidence,
      breakdown: {
        MTF: Math.min(95, confidence + 4),
        Структура: Math.max(50, confidence - 3),
        "OB/FVG": Math.max(52, confidence - 6),
        Новости: newsMinutes < 90 ? 54 : 73,
        DXY: pair.includes("USD") ? Math.max(50, confidence - 8) : 68
      }
    },
    sr_levels: [
      {
        type: isBuy ? "support" : "resistance",
        price: formatPrice(pair, entry),
        price_num: entry,
        strength: 5,
        description: isBuy ? "H4 bullish OB / discount" : "H4 bearish OB / premium"
      },
      {
        type: isBuy ? "resistance" : "support",
        price: formatPrice(pair, tp1),
        price_num: tp1,
        strength: 4,
        description: isBuy ? "дневной FVG fill" : "цель к intraday liquidity"
      }
    ],
    ob_fvg: {
      bullish_ob: isBuy ? [{ high: entry + step * 0.25, low: entry - step * 0.25, strength: 4, description: "H4 bullish OB" }] : [],
      bearish_ob: !isBuy ? [{ high: entry + step * 0.25, low: entry - step * 0.25, strength: 4, description: "H4 bearish OB" }] : [],
      fvg_up: [{ high: entry + step * 0.45, low: entry + step * 0.1, description: "H1 FVG up" }],
      fvg_down: [{ high: entry - step * 0.1, low: entry - step * 0.45, description: "H1 FVG down" }]
    },
    buy: isBuy && !blocked ? {
      entry_zone: `${formatPrice(pair, entry - step * 0.18)} - ${formatPrice(pair, entry + step * 0.18)}`,
      entry_num: entry,
      stop_loss: formatPrice(pair, sl),
      sl_num: sl,
      sl_reasoning: "Ниже технической инвалидизации bullish OB.",
      tp1: formatPrice(pair, tp1),
      tp1_num: tp1,
      tp2: formatPrice(pair, tp2),
      tp2_num: tp2,
      confidence,
      pattern: "H1 bullish rejection после liquidity sweep",
      reasoning: "Возврат в discount-зону у OB/FVG, при этом D1+H4 остаются bullish."
    } : null,
    sell: !isBuy && !blocked ? {
      entry_zone: `${formatPrice(pair, entry - step * 0.18)} - ${formatPrice(pair, entry + step * 0.18)}`,
      entry_num: entry,
      stop_loss: formatPrice(pair, sl),
      sl_num: sl,
      sl_reasoning: "Выше bearish invalidation и локальной premium-зоны.",
      tp1: formatPrice(pair, tp1),
      tp1_num: tp1,
      tp2: formatPrice(pair, tp2),
      tp2_num: tp2,
      confidence,
      pattern: "Медвежье подтверждение на H1 у OB",
      reasoning: "Цена возвращается в premium area, структура H4/D1 поддерживает continuation вниз."
    } : null,
    mtf: {
      h1: { trend: isBuy ? "bull" : "bear", structure: isBuy ? "HH/HL и возврат в OB" : "LH/LL и откат в premium", ema: isBuy ? "выше EMA20" : "ниже EMA20" },
      h4: { trend: isBuy ? "bull" : "bear", structure: isBuy ? "бычий BOS" : "медвежий BOS" , ema: isBuy ? "выше EMA50" : "ниже EMA50" },
      daily: { trend: isBuy ? "bull" : "bear", structure: isBuy ? "структура вверх сохраняется" : "нисходящий импульс сохраняется", ema: isBuy ? "выше EMA200" : "ниже EMA200" },
      weekly: { trend: "neutral", structure: "контекст нейтрально-поддерживающий", ema: "смешанно" },
      signal: blocked ? "conflict" : isBuy ? "strong_buy" : "strong_sell",
      aligned: blocked ? 2 : 3,
      signal_text: blocked ? "Старшие ТФ не дают чистого перевеса: лучше no_trade." : isBuy ? "3 из 4 ТФ поддерживают buy scenario." : "3 из 4 ТФ поддерживают sell scenario."
    },
    news: {
      summary: newsMinutes < 90 ? "Важные события относительно близко, новый вход требует осторожности." : "Критичных новостей в ближайший час нет.",
      safe_window: newsMinutes < 90 ? null : "10:00–13:00 МСК",
      events: [
        { time_msk: newsMinutes < 90 ? "15:30" : "17:00", name: pair.includes("USD") ? "USD macro event" : "Региональные данные", impact: newsMinutes < 90 ? "high" : "medium", description: "Проверить календарь перед постановкой limit." }
      ]
    },
    tips: {
      best_session: "Лондон / Лондон-Нью-Йорк overlap",
      confirmation: "Только после закрытой H1 свечи от value-зоны.",
      avoid: "Не открывать новый лимит меньше чем за 60 минут до high-impact news.",
      checklist: [
        "Цена вернулась в OB/FVG или SR",
        "D1 + H4 не конфликтуют",
        "H1 подтвердил реакцию",
        "RR проходит фильтр 2.2 / 3.2"
      ],
      max_trades: "Максимум 1-2 сделки в день. После стопа — пауза и переоценка контекста."
    },
    no_trade: blocked ? {
      reason: "Структура и новостной риск не дают качественного conservative setup.",
      wait_for: "Ждать выхода новости и нового H1 confirmation после очистки ликвидности.",
      retry_time: "После следующего закрытия H1"
    } : null
  };

  if (result.buy) result.buy = enforceRR(result.buy, true);
  if (result.sell) result.sell = enforceRR(result.sell, false);
  return result;
}

function buildDemoQuickResult(pair) {
  const deep = buildDemoDeepResult(pair);
  if (deep.no_trade) {
    return {
      mode: "quick",
      pair,
      context: deep.context,
      signal: "no_trade",
      confidence: deep.confidence.score,
      entry_num: null,
      entry_zone: null,
      sl_num: null,
      sl: null,
      tp1_num: null,
      tp1: null,
      tp2_num: null,
      tp2: null,
      regime: deep.market_regime.subtype,
      reason: "Слишком много конфликтов или новостной риск.",
      news_risk: deep.news.events[0]?.impact || "medium",
      no_trade_reason: deep.no_trade.reason
    };
  }

  const setup = deep.buy || deep.sell;
  return {
    mode: "quick",
    pair,
    context: deep.context,
    signal: deep.buy ? "buy" : "sell",
    confidence: setup.confidence,
    entry_num: setup.entry_num,
    entry_zone: setup.entry_zone,
    sl_num: setup.sl_num,
    sl: setup.stop_loss,
    tp1_num: setup.tp1_num,
    tp1: setup.tp1,
    tp2_num: setup.tp2_num,
    tp2: setup.tp2,
    regime: deep.market_regime.subtype,
    reason: setup.reasoning,
    news_risk: deep.news.events[0]?.impact || "low",
    no_trade_reason: null
  };
}

function setClock() {
  const session = getSession();
  els.clockTime.textContent = getMoscowClock();
  els.sessionName.textContent = session.name;
  els.sessionDot.style.background = session.color;
  els.sessionDot.style.boxShadow = `0 0 8px ${session.color}`;
}

function renderTabs() {
  els.tabs.innerHTML = TABS.map((tab) => `<button class="tab ${state.tab === tab.id ? "active" : ""}" data-tab="${tab.id}">${tab.label}</button>`).join("");
}

function renderViews() {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.getElementById(`view-${state.tab}`).classList.add("active");
}

function renderPairChips() {
  els.pairChips.innerHTML = PAIRS.map((pair) => `<button class="chip ${state.pair === pair ? "active" : ""}" data-pair="${pair}">${pair}</button>`).join("");
  els.metricPair.textContent = state.pair;
}

function renderModeSwitch() {
  els.modeSwitch.innerHTML = MODES.map((mode) => `
    <button class="mode-tile ${state.mode === mode.id ? "active" : ""}" data-mode="${mode.id}">
      <strong>${mode.title}</strong>
      <span class="muted-text">${mode.subtitle}</span>
    </button>
  `).join("");
  els.metricMode.textContent = state.mode.toUpperCase();
  els.runScan.textContent = state.mode === "deep" ? "🔬 Глубокий скан" : "⚡ Быстрый скан";
}

function renderPrompts() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("ru-RU", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const timeStr = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
  els.deepPromptPreview.value = buildDeepPrompt(state.pair, dateStr, timeStr);
  els.quickPromptPreview.value = buildQuickPrompt(state.pair, dateStr, timeStr);
}

function updateStatus(status, meta, title, description) {
  els.mainStatusPill.className = `status-pill ${status}`;
  els.mainStatusPill.textContent = status === "buy" ? "BUY" : status === "sell" ? "SELL" : status === "blocked" ? "NO TRADE" : "READY";
  els.scanMeta.textContent = meta;
  els.scanHeadline.textContent = title;
  els.scanDescription.textContent = description;
}

function renderConfig() {
  els.apiEndpoint.value = state.config.endpoint;
  els.apiModel.value = state.config.model;
  els.apiKey.value = state.config.apiKey;
  els.responseMode.value = state.responseMode;
  els.metricSource.textContent = state.responseMode === "demo" ? "DEMO" : "PROXY";
}

function persistConfig() {
  saveLocal("fxsp_config", { ...state.config, responseMode: state.responseMode });
}

function hydrateState() {
  const saved = readLocal("fxsp_config", null);
  if (saved) {
    state.config.endpoint = saved.endpoint || "";
    state.config.model = saved.model || state.config.model;
    state.config.apiKey = saved.apiKey || "";
    state.responseMode = saved.responseMode || state.responseMode;
  }
  state.history = readLocal("fxsp_history", []);
  state.alerts = readLocal("fxsp_alerts", []);
}

function copyText(text, button, successLabel) {
  navigator.clipboard.writeText(text).then(() => {
    const original = button.textContent;
    button.textContent = successLabel;
    setTimeout(() => {
      button.textContent = original;
    }, 1400);
  });
}

function startLoading() {
  state.loading = true;
  state.loadingIndex = 0;
  els.loadingBlock.classList.remove("hidden");
  els.loadingText.textContent = LOADING_TEXT[state.mode][0];
  state.loadingTimer = setInterval(() => {
    state.loadingIndex = (state.loadingIndex + 1) % LOADING_TEXT[state.mode].length;
    els.loadingText.textContent = LOADING_TEXT[state.mode][state.loadingIndex];
  }, 1400);
}

function stopLoading() {
  state.loading = false;
  clearInterval(state.loadingTimer);
  els.loadingBlock.classList.add("hidden");
}

function addHistoryEntry(result) {
  const item = {
    pair: state.pair,
    mode: state.mode,
    time: getMoscowClock(),
    result
  };
  state.history = [item, ...state.history].slice(0, 20);
  saveLocal("fxsp_history", state.history);
  renderHistory();
}

function addAlertFromSetup(pair, direction, zone, entryNum) {
  const item = {
    pair,
    direction,
    zone,
    entryNum,
    addedAt: getMoscowClock()
  };
  state.alerts = [item, ...state.alerts].slice(0, 12);
  saveLocal("fxsp_alerts", state.alerts);
  renderAlerts();
}

function removeAlert(index) {
  state.alerts = state.alerts.filter((_, itemIndex) => itemIndex !== index);
  saveLocal("fxsp_alerts", state.alerts);
  renderAlerts();
}

function buildProxyHeaders() {
  return {
    "Content-Type": "application/json",
    "x-api-key": state.config.apiKey,
    "anthropic-version": "2023-06-01"
  };
}

async function fetchProxy(prompt, parseArray = false) {
  if (!state.config.endpoint || !state.config.apiKey) {
    throw new Error("Для proxy-режима заполните endpoint и API key.");
  }

  const response = await fetch(state.config.endpoint, {
    method: "POST",
    headers: buildProxyHeaders(),
    body: JSON.stringify({
      model: state.config.model || "claude-sonnet-4-20250514",
      max_tokens: parseArray ? 1900 : 3200,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
      messages: [{ role: "user", content: prompt }]
    })
  });

  const payload = await response.json();
  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message || `Ошибка proxy: ${response.status}`);
  }

  const rawText = (payload.content || []).map((block) => block.type === "text" ? block.text : "").join("\n");
  return parseArray ? extractJSONArray(rawText) : extractJSON(rawText);
}

async function runSingleScan() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("ru-RU", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const timeStr = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
  const prompt = state.mode === "deep" ? buildDeepPrompt(state.pair, dateStr, timeStr) : buildQuickPrompt(state.pair, dateStr, timeStr);

  if (state.responseMode === "demo") {
    await new Promise((resolve) => setTimeout(resolve, 900));
    return state.mode === "deep" ? buildDemoDeepResult(state.pair) : buildDemoQuickResult(state.pair);
  }

  return fetchProxy(prompt, false);
}

async function runMultiScanFlow() {
  state.tab = "multi";
  renderTabs();
  renderViews();
  els.multiProgressFill.style.width = "0%";
  els.multiProgressLabel.textContent = "0%";
  els.multiGrid.innerHTML = `<div class="empty-state small-empty"><div class="empty-icon">⚡</div><h3>Сканирование запущено</h3><p>Подождите, собираю результаты по 8 парам.</p></div>`;

  const now = new Date();
  const dateStr = now.toLocaleDateString("ru-RU", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const timeStr = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });

  let results = [];
  if (state.responseMode === "demo") {
    for (let i = 0; i < PAIRS.length; i += 1) {
      const pair = PAIRS[i];
      await new Promise((resolve) => setTimeout(resolve, 220));
      results.push(buildDemoQuickResult(pair));
      const progress = Math.round(((i + 1) / PAIRS.length) * 100);
      els.multiProgressFill.style.width = `${progress}%`;
      els.multiProgressLabel.textContent = `${progress}%`;
    }
  } else {
    const chunkOne = await fetchProxy(buildMultiPrompt(PAIRS.slice(0, 4), dateStr, timeStr), true);
    els.multiProgressFill.style.width = "50%";
    els.multiProgressLabel.textContent = "50%";
    const chunkTwo = await fetchProxy(buildMultiPrompt(PAIRS.slice(4), dateStr, timeStr), true);
    els.multiProgressFill.style.width = "100%";
    els.multiProgressLabel.textContent = "100%";
    results = [...chunkOne, ...chunkTwo];
  }

  state.multiResults = results.map((item, index) => ({
    pair: item.pair || PAIRS[index],
    ...item
  })).sort((a, b) => {
    if (a.signal === "no_trade" && b.signal !== "no_trade") return 1;
    if (b.signal === "no_trade" && a.signal !== "no_trade") return -1;
    return (b.confidence || 0) - (a.confidence || 0);
  });
  renderMultiResults();
}

function rrValue(entry, sl, tp1) {
  const risk = Math.abs(Number(entry) - Number(sl));
  if (!risk) return null;
  return (Math.abs(Number(tp1) - Number(entry)) / risk).toFixed(2);
}

function buildScaleHtml(entry, sl, tp1, tp2, pair) {
  const values = [sl, entry, tp1, tp2].filter((value) => value != null).map(Number);
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 0.0001;
  const markers = [
    { key: "SL", value: Number(sl), color: "#ff6a7f", height: 18 },
    { key: "ENTRY", value: Number(entry), color: "#f0d060", height: 26 },
    { key: "TP1", value: Number(tp1), color: "#2ae0a0", height: 18 },
    tp2 != null ? { key: "TP2", value: Number(tp2), color: "#78f2d1", height: 18 } : null
  ].filter(Boolean);

  return `
    <div class="scale-line">
      <div class="scale-track"></div>
      ${markers.map((marker) => {
        const position = 7 + ((marker.value - min) / range) * 86;
        return `
          <div class="scale-marker" style="left:${position}%">
            <span style="color:${marker.color}">${marker.key}</span>
            <div class="stem" style="height:${marker.height}px;background:${marker.color}"></div>
            <strong style="color:${marker.color}">${formatPrice(pair, marker.value)}</strong>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function buildRRBarHtml(entry, sl, tp1) {
  const risk = Math.abs(Number(entry) - Number(sl));
  const reward = Math.abs(Number(tp1) - Number(entry));
  const total = risk + reward;
  if (!total) return "";
  const riskPct = (risk / total) * 100;
  return `
    <div class="rr-bar">
      <div class="labels"><span>RISK ${risk.toFixed(4)}</span><strong>R:R ${(reward / risk).toFixed(2)}</strong><span>REWARD ${reward.toFixed(4)}</span></div>
      <div class="track"><div class="risk" style="width:${riskPct}%"></div><div class="reward" style="width:${100 - riskPct}%"></div></div>
    </div>
  `;
}

function buildSetupCard(setup, direction, pair) {
  if (!setup) return "";
  const rr = rrValue(setup.entry_num, setup.sl_num, setup.tp1_num) || "—";
  const badgeClass = direction === "buy" ? "buy" : "sell";
  return `
    <article class="setup-card ${badgeClass}">
      <div class="setup-head">
        <div>
          <span class="badge ${badgeClass}">${direction === "buy" ? "▲ BUY LIMIT" : "▼ SELL LIMIT"}</span>
          <h3>${pair}</h3>
        </div>
        <div class="inline-pills">
          <span class="badge neutral">${setup.confidence || 0}%</span>
          <span class="badge blocked">R:R ${rr}</span>
        </div>
      </div>
      <div class="kv-grid two">
        <div class="kv"><span>Зона входа</span><strong class="price-strong warn">${escapeHtml(setup.entry_zone || formatPrice(pair, setup.entry_num))}</strong></div>
        <div class="kv"><span>Stop loss</span><strong class="price-strong sell">${escapeHtml(setup.stop_loss || setup.sl || formatPrice(pair, setup.sl_num))}</strong></div>
        <div class="kv"><span>TP1</span><strong class="price-strong buy">${escapeHtml(setup.tp1 || formatPrice(pair, setup.tp1_num))}</strong></div>
        <div class="kv"><span>TP2</span><strong class="price-strong buy">${escapeHtml(setup.tp2 || formatPrice(pair, setup.tp2_num || setup.tp1_num))}</strong></div>
      </div>
      ${buildScaleHtml(setup.entry_num, setup.sl_num, setup.tp1_num, setup.tp2_num, pair)}
      ${buildRRBarHtml(setup.entry_num, setup.sl_num, setup.tp1_num)}
      ${setup.pattern ? `<p class="note">🕯️ ${escapeHtml(setup.pattern)}</p>` : ""}
      ${setup.reasoning ? `<p>${escapeHtml(setup.reasoning)}</p>` : ""}
      ${setup.sl_reasoning ? `<p class="note">🛡 ${escapeHtml(setup.sl_reasoning)}</p>` : ""}
      <div class="card-actions"><button class="ghost-button" data-add-alert='${JSON.stringify({ pair, direction, zone: setup.entry_zone || formatPrice(pair, setup.entry_num), entryNum: setup.entry_num }).replace(/'/g, "&#39;")}'>🔔 Добавить алерт</button></div>
    </article>
  `;
}

function buildQuickCard(result) {
  const badge = result.signal === "buy" ? "buy" : result.signal === "sell" ? "sell" : "blocked";
  const title = result.signal === "buy" ? "▲ BUY" : result.signal === "sell" ? "▼ SELL" : "NO TRADE";
  const rr = result.entry_num && result.sl_num && result.tp1_num ? rrValue(result.entry_num, result.sl_num, result.tp1_num) : null;

  return `
    <article class="quick-card">
      <div class="quick-head">
        <div>
          <h3>${escapeHtml(result.pair)}</h3>
          <p class="muted-text">${escapeHtml(result.context || "")}</p>
        </div>
        <span class="badge ${badge}">${title}</span>
      </div>
      <div class="inline-pills">
        <span class="badge neutral">${result.confidence || 0}%</span>
        <span class="badge neutral">${escapeHtml(result.regime || "—")}</span>
        <span class="badge ${result.news_risk === "high" ? "sell" : result.news_risk === "medium" ? "blocked" : "buy"}">news ${escapeHtml(result.news_risk || "low")}</span>
        ${rr ? `<span class="badge blocked">R:R ${rr}</span>` : ""}
      </div>
      ${result.entry_zone ? `<p><span class="code-label">ENTRY</span> ${escapeHtml(result.entry_zone)}</p>` : `<p class="note">${escapeHtml(result.no_trade_reason || "Нет качественного сетапа")}</p>`}
      <div class="card-actions">
        <button class="ghost-button" data-multi-deep="${escapeHtml(result.pair)}">Открыть deep</button>
      </div>
    </article>
  `;
}

function buildNoTradeCard(noTrade) {
  if (!noTrade) return "";
  return `
    <article class="no-trade-card">
      <span class="badge blocked">🚫 NO TRADE</span>
      <h3>Лучше пропустить вход</h3>
      <p>${escapeHtml(noTrade.reason || "Недостаточно подтверждений.")}</p>
      ${noTrade.wait_for ? `<p class="note">⏳ Ждём: ${escapeHtml(noTrade.wait_for)}</p>` : ""}
      ${noTrade.retry_time ? `<p class="note">🔄 Повторить: ${escapeHtml(noTrade.retry_time)}</p>` : ""}
    </article>
  `;
}

function buildRegimeCard(regime) {
  if (!regime) return "";
  return `
    <article class="card">
      <div class="card-title">РЕЖИМ РЫНКА</div>
      <div class="kv-grid two">
        <div class="kv"><span>Тип</span><strong>${escapeHtml(regime.subtype || regime.type || "—")}</strong></div>
        <div class="kv"><span>Score</span><strong>${escapeHtml(regime.score || "—")}</strong></div>
      </div>
      <p>${escapeHtml(regime.description || "")}</p>
      ${regime.dxy_bias ? `<p class="note">DXY: ${escapeHtml(regime.dxy_bias)}</p>` : ""}
    </article>
  `;
}

function buildConfidenceCard(confidence) {
  if (!confidence) return "";
  const breakdown = confidence.breakdown || {};
  const rows = Object.entries(breakdown).map(([key, value]) => `
    <div class="level-item">
      <strong style="min-width:76px">${escapeHtml(key)}</strong>
      <div style="flex:1;height:6px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden"><div style="height:100%;width:${value}%;background:linear-gradient(90deg,#2ae0a0,#78a9ff)"></div></div>
      <span>${value}%</span>
    </div>
  `).join("");
  return `
    <article class="card">
      <div class="card-title">AI УВЕРЕННОСТЬ</div>
      <div class="kv-grid two">
        <div class="kv"><span>Score</span><strong>${confidence.score}%</strong></div>
        <div class="kv"><span>Класс</span><strong>${confidence.score >= 75 ? "Высокая" : confidence.score >= 55 ? "Средняя" : "Низкая"}</strong></div>
      </div>
      <div class="list-stack">${rows}</div>
    </article>
  `;
}

function buildLevelsCard(levels, pair) {
  if (!levels || !levels.length) return "";
  return `
    <article class="card">
      <div class="card-title">КЛЮЧЕВЫЕ УРОВНИ</div>
      <div class="level-grid">
        ${levels.map((level) => `
          <div class="level-item">
            <span class="level-flag ${level.type === "support" ? "buy" : "sell"}">${level.type === "support" ? "SUPPORT" : "RESIST"}</span>
            <strong class="level-price ${level.type === "support" ? "buy" : "sell"}">${escapeHtml(level.price || formatPrice(pair, level.price_num))}</strong>
            <span>${escapeHtml(level.description || "")}</span>
          </div>
        `).join("")}
      </div>
    </article>
  `;
}

function buildNewsCard(news) {
  if (!news || !news.events?.length) return "";
  return `
    <article class="card">
      <div class="card-title">ЭКОНОМИЧЕСКИЙ КАЛЕНДАРЬ</div>
      <p>${escapeHtml(news.summary || "")}</p>
      <div class="news-list">
        ${news.events.map((event) => `
          <div class="news-item">
            <span class="badge ${event.impact === "high" ? "sell" : event.impact === "medium" ? "blocked" : "buy"}">${escapeHtml(event.impact || "low")}</span>
            <div>
              <strong>${escapeHtml(event.time_msk || "--:--")} · ${escapeHtml(event.name || "Событие")}</strong>
              <div class="muted-text">${escapeHtml(event.description || "")}</div>
            </div>
          </div>
        `).join("")}
      </div>
      ${news.safe_window ? `<p class="note">✅ Safe window: ${escapeHtml(news.safe_window)}</p>` : ""}
    </article>
  `;
}

function buildMTFCard(mtf) {
  if (!mtf) return "";
  const frames = [
    ["H1", mtf.h1],
    ["H4", mtf.h4],
    ["D1", mtf.daily],
    ["W1", mtf.weekly]
  ];
  return `
    <article class="card">
      <div class="card-title">МУЛЬТИТАЙМФРЕЙМ</div>
      <div class="level-grid">
        ${frames.map(([label, frame]) => `
          <div class="level-item">
            <span class="level-flag ${frame?.trend === "bull" ? "buy" : frame?.trend === "bear" ? "sell" : "neutral"}">${label}</span>
            <div>
              <strong>${escapeHtml(frame?.structure || "—")}</strong>
              <div class="muted-text">${escapeHtml(frame?.ema || "")}</div>
            </div>
          </div>
        `).join("")}
      </div>
      <p class="note">${escapeHtml(mtf.signal_text || "")}</p>
    </article>
  `;
}

function buildTipsCard(tips) {
  if (!tips) return "";
  return `
    <article class="card">
      <div class="card-title">ПРАВИЛА ВХОДА</div>
      <div class="kv-grid two">
        <div class="kv"><span>Лучшая сессия</span><strong>${escapeHtml(tips.best_session || "—")}</strong></div>
        <div class="kv"><span>Подтверждение</span><strong>${escapeHtml(tips.confirmation || "—")}</strong></div>
      </div>
      ${tips.avoid ? `<p class="note">🚫 ${escapeHtml(tips.avoid)}</p>` : ""}
      ${tips.checklist?.length ? `<ul class="feature-list">${tips.checklist.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
      ${tips.max_trades ? `<p class="note">${escapeHtml(tips.max_trades)}</p>` : ""}
    </article>
  `;
}

function buildOBFVGChart(obfvg, buy, sell, pair) {
  if (!obfvg && !buy && !sell) return "";
  const levels = [];
  [buy, sell].filter(Boolean).forEach((setup) => {
    levels.push(setup.sl_num, setup.entry_num, setup.tp1_num, setup.tp2_num);
  });
  ["bullish_ob", "bearish_ob", "fvg_up", "fvg_down"].forEach((key) => {
    (obfvg?.[key] || []).forEach((item) => {
      levels.push(item.high, item.low);
    });
  });
  const valid = levels.filter((item) => Number.isFinite(Number(item))).map(Number);
  if (valid.length < 2) return "";
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const pad = (max - min) * 0.08 || 0.001;
  const low = min - pad;
  const high = max + pad;
  const range = high - low || 0.001;
  const width = 320;
  const height = 190;
  const toY = (value) => height - ((Number(value) - low) / range) * height;
  const primary = buy || sell;
  const primaryColor = buy ? "#2ae0a0" : "#ff6a7f";

  const renderZone = (items, fill, stroke, label) => (items || []).map((item, index) => {
    const y1 = toY(item.high);
    const y2 = toY(item.low);
    const zoneHeight = Math.max(4, y2 - y1);
    return `<g>
      <rect x="40" y="${y1}" width="${width - 40}" height="${zoneHeight}" fill="${fill}" stroke="${stroke}" stroke-dasharray="4 2" />
      <text x="44" y="${Math.max(9, y1 - 3)}" fill="${stroke}" font-size="8">${label}${index + 1}</text>
    </g>`;
  }).join("");

  const primaryLines = primary ? [
    { label: "SL", value: primary.sl_num, color: "#ff6a7f" },
    { label: "ENTRY", value: primary.entry_num, color: "#f0d060" },
    { label: "TP1", value: primary.tp1_num, color: "#2ae0a0" },
    { label: "TP2", value: primary.tp2_num, color: "#78f2d1" }
  ].filter((line) => line.value != null).map((line) => `
    <g>
      <line x1="40" y1="${toY(line.value)}" x2="${width}" y2="${toY(line.value)}" stroke="${line.color}" stroke-width="${line.label === "ENTRY" ? 2 : 1.2}" stroke-dasharray="${line.label === "ENTRY" ? "none" : "4 3"}" />
      <text x="34" y="${toY(line.value) + 3}" text-anchor="end" fill="${line.color}" font-size="8">${line.label}</text>
    </g>
  `).join("") : "";

  return `
    <article class="card">
      <div class="card-title">КАРТА ORDER BLOCK / FVG</div>
      <div class="chart-wrap">
        <svg viewBox="0 0 ${width} ${height}" aria-label="OB FVG chart">
          ${[0, 0.25, 0.5, 0.75, 1].map((t) => `<line x1="40" y1="${height * t}" x2="${width}" y2="${height * t}" stroke="rgba(255,255,255,.06)" stroke-width="0.8"/>`).join("")}
          ${renderZone(obfvg?.bullish_ob, "rgba(42,224,160,.12)", "rgba(42,224,160,.66)", "OB↑")}
          ${renderZone(obfvg?.bearish_ob, "rgba(255,106,127,.12)", "rgba(255,106,127,.66)", "OB↓")}
          ${renderZone(obfvg?.fvg_up, "rgba(42,224,160,.08)", "rgba(42,224,160,.36)", "FVG↑")}
          ${renderZone(obfvg?.fvg_down, "rgba(255,106,127,.08)", "rgba(255,106,127,.36)", "FVG↓")}
          ${primaryLines}
          ${[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const price = high - t * range;
            return `<text x="34" y="${height * t + 3}" text-anchor="end" fill="rgba(220,230,250,.75)" font-size="7">${formatPrice(pair, price)}</text>`;
          }).join("")}
        </svg>
      </div>
      <p class="note">Primary scenario highlighted in ${primaryColor}. Value zones and FVG blocks are rendered for fast mobile reading.</p>
    </article>
  `;
}

function renderAnalysis() {
  const result = state.result;
  if (!result) {
    els.analysisContent.className = "analysis-content empty-state";
    els.analysisContent.innerHTML = `<div class="empty-icon">◈</div><h3>Нет результата</h3><p>Нажмите «Глубокий скан» или загрузите demo-данные.</p>`;
    els.jsonOutput.textContent = "{}";
    els.textSummary.value = "";
    updateStatus("neutral", "Готов к работе", "Статический URL-ready интерфейс", "Demo и proxy режимы доступны без сборки.");
    return;
  }

  const isQuick = result.mode === "quick";
  let html = "";
  html += `<article class="card"><div class="card-title">КОНТЕКСТ</div><p>${escapeHtml(result.context || "")}</p></article>`;

  if (!isQuick) {
    html += buildRegimeCard(result.market_regime);
    html += buildConfidenceCard(result.confidence);
    html += buildNoTradeCard(result.no_trade);
    html += buildOBFVGChart(result.ob_fvg, result.buy, result.sell, state.pair);
    html += buildLevelsCard(result.sr_levels, state.pair);
    html += buildNewsCard(result.news);
    html += buildMTFCard(result.mtf);
    html += buildTipsCard(result.tips);
    html += buildSetupCard(result.buy, "buy", state.pair);
    html += buildSetupCard(result.sell, "sell", state.pair);
  } else {
    if (result.signal === "no_trade") {
      html += buildNoTradeCard({ reason: result.no_trade_reason, wait_for: "Новый H1 trigger", retry_time: "После обновления контекста" });
    } else {
      html += buildSetupCard({
        entry_zone: result.entry_zone,
        entry_num: result.entry_num,
        stop_loss: result.sl,
        sl_num: result.sl_num,
        tp1: result.tp1,
        tp1_num: result.tp1_num,
        tp2: result.tp2,
        tp2_num: result.tp2_num,
        confidence: result.confidence,
        reasoning: result.reason
      }, result.signal === "buy" ? "buy" : "sell", state.pair);
    }
  }

  els.analysisContent.className = "analysis-content";
  els.analysisContent.innerHTML = html;
  els.jsonOutput.textContent = JSON.stringify(result, null, 2);
  els.textSummary.value = buildHumanSummary(result);

  const status = !isQuick
    ? result.no_trade ? "blocked" : result.buy ? "buy" : result.sell ? "sell" : "neutral"
    : result.signal === "buy" ? "buy" : result.signal === "sell" ? "sell" : "blocked";
  updateStatus(
    status,
    `${state.pair} · ${state.mode.toUpperCase()} · ${getMoscowClock()}`,
    !isQuick && result.no_trade ? "No trade по строгому фильтру" : `${state.pair} готов к разбору`,
    buildHumanSummary(result)
  );
}

function buildHumanSummary(result) {
  if (!result) return "";
  if (result.mode === "quick") {
    if (result.signal === "no_trade") return result.no_trade_reason || "Нет качественного setup.";
    return `${result.signal.toUpperCase()} limit в зоне ${result.entry_zone}, confidence ${result.confidence}%, news risk ${result.news_risk}.`;
  }
  if (result.no_trade) return result.no_trade.reason;
  const setup = result.buy || result.sell;
  if (!setup) return result.context || "AI вернул контекст без активного плана.";
  return `${result.buy ? "Buy" : "Sell"} limit: зона ${setup.entry_zone}, SL ${setup.stop_loss}, TP1 ${setup.tp1}, TP2 ${setup.tp2}. ${setup.reasoning}`;
}

function renderMultiResults() {
  if (!state.multiResults.length) {
    els.multiGrid.className = "multi-grid empty-state small-empty";
    els.multiGrid.innerHTML = `<div class="empty-icon">⚡</div><h3>Нет результатов</h3><p>Запустите multi scan.</p>`;
    return;
  }
  els.multiGrid.className = "multi-grid";
  els.multiGrid.innerHTML = state.multiResults.map(buildQuickCard).join("");
}

function renderAlerts() {
  if (!state.alerts.length) {
    els.alertsContent.className = "empty-state small-empty";
    els.alertsContent.innerHTML = `<div class="empty-icon">🔔</div><h3>Алертов пока нет</h3><p>Добавьте алерт прямо из карточки buy/sell limit.</p>`;
    return;
  }
  els.alertsContent.className = "list-stack";
  els.alertsContent.innerHTML = state.alerts.map((alert, index) => `
    <article class="alert-card">
      <div style="font-size:20px">🔔</div>
      <div style="flex:1">
        <div class="alert-head">
          <div>
            <strong>${escapeHtml(alert.pair)}</strong>
            <div class="muted-text">${escapeHtml(alert.addedAt)}</div>
          </div>
          <span class="alert-tag ${alert.direction === "buy" ? "buy" : "sell"}">${alert.direction.toUpperCase()}</span>
        </div>
        <p class="note">Зона: ${escapeHtml(alert.zone)}</p>
        <div class="card-actions">
          <button class="ghost-button" data-test-alert="${index}">Тест push</button>
          <button class="ghost-button danger-button" data-remove-alert="${index}">Удалить</button>
        </div>
      </div>
    </article>
  `).join("");
}

function renderHistory() {
  if (!state.history.length) {
    els.historyContent.className = "empty-state small-empty";
    els.historyContent.innerHTML = `<div class="empty-icon">📋</div><h3>История пуста</h3><p>После первого скана здесь появятся результаты.</p>`;
    return;
  }

  els.historyContent.className = "list-stack";
  els.historyContent.innerHTML = state.history.map((item, index) => {
    const mode = item.mode.toUpperCase();
    const tag = item.result?.mode === "quick"
      ? item.result.signal === "buy" ? "buy" : item.result.signal === "sell" ? "sell" : "blocked"
      : item.result?.buy ? "buy" : item.result?.sell ? "sell" : item.result?.no_trade ? "blocked" : "neutral";
    return `
      <article class="history-card">
        <div style="font-size:20px">📌</div>
        <div style="flex:1">
          <div class="history-head">
            <div>
              <strong>${escapeHtml(item.pair)}</strong>
              <div class="muted-text">${escapeHtml(item.time)} · ${mode}</div>
            </div>
            <span class="history-tag ${tag}">${tag === "buy" ? "BUY" : tag === "sell" ? "SELL" : tag === "blocked" ? "NO TRADE" : "READY"}</span>
          </div>
          <p class="note">${escapeHtml(buildHumanSummary(item.result))}</p>
          <div class="card-actions"><button class="ghost-button" data-history-open="${index}">Открыть</button></div>
        </div>
      </article>
    `;
  }).join("");
}

function showError(message) {
  els.errorBox.textContent = `⚠ ${message}`;
  els.errorBox.classList.remove("hidden");
}

function clearError() {
  els.errorBox.textContent = "";
  els.errorBox.classList.add("hidden");
}

async function requestNotifications() {
  if (!window.Notification) return;
  state.notificationPermission = await Notification.requestPermission();
}

function testAlert(index) {
  const alert = state.alerts[index];
  if (!alert || !window.Notification) return;
  if (Notification.permission !== "granted") return;
  new Notification(`FX alert: ${alert.pair}`, { body: `${alert.direction.toUpperCase()} LIMIT · ${alert.zone}` });
}

function wireEvents() {
  document.addEventListener("click", async (event) => {
    const tabButton = event.target.closest("[data-tab]");
    if (tabButton) {
      state.tab = tabButton.dataset.tab;
      renderTabs();
      renderViews();
      return;
    }

    const pairButton = event.target.closest("[data-pair]");
    if (pairButton) {
      state.pair = pairButton.dataset.pair;
      renderPairChips();
      renderPrompts();
      return;
    }

    const modeButton = event.target.closest("[data-mode]");
    if (modeButton) {
      state.mode = modeButton.dataset.mode;
      renderModeSwitch();
      renderPrompts();
      return;
    }

    const alertButton = event.target.closest("[data-add-alert]");
    if (alertButton) {
      const payload = JSON.parse(alertButton.dataset.addAlert);
      addAlertFromSetup(payload.pair, payload.direction, payload.zone, payload.entryNum);
      state.tab = "alerts";
      renderTabs();
      renderViews();
      return;
    }

    const multiDeep = event.target.closest("[data-multi-deep]");
    if (multiDeep) {
      state.pair = multiDeep.dataset.multiDeep;
      state.mode = "deep";
      state.tab = "scan";
      renderPairChips();
      renderModeSwitch();
      renderTabs();
      renderViews();
      renderPrompts();
      return;
    }

    const removeButton = event.target.closest("[data-remove-alert]");
    if (removeButton) {
      removeAlert(Number(removeButton.dataset.removeAlert));
      return;
    }

    const testButton = event.target.closest("[data-test-alert]");
    if (testButton) {
      testAlert(Number(testButton.dataset.testAlert));
      return;
    }

    const historyButton = event.target.closest("[data-history-open]");
    if (historyButton) {
      const item = state.history[Number(historyButton.dataset.historyOpen)];
      if (item) {
        state.pair = item.pair;
        state.mode = item.mode;
        state.result = item.result;
        state.tab = "scan";
        renderTabs();
        renderViews();
        renderPairChips();
        renderModeSwitch();
        renderPrompts();
        renderAnalysis();
      }
    }
  });

  els.apiEndpoint.addEventListener("input", () => {
    state.config.endpoint = els.apiEndpoint.value.trim();
    persistConfig();
  });
  els.apiModel.addEventListener("input", () => {
    state.config.model = els.apiModel.value.trim();
    persistConfig();
  });
  els.apiKey.addEventListener("input", () => {
    state.config.apiKey = els.apiKey.value.trim();
    persistConfig();
  });
  els.responseMode.addEventListener("change", () => {
    state.responseMode = els.responseMode.value;
    renderConfig();
    persistConfig();
  });

  els.loadDemo.addEventListener("click", () => {
    state.result = state.mode === "deep" ? buildDemoDeepResult(state.pair) : buildDemoQuickResult(state.pair);
    renderAnalysis();
    addHistoryEntry(state.result);
  });

  els.runScan.addEventListener("click", async () => {
    if (state.loading) return;
    clearError();
    startLoading();
    try {
      const result = await runSingleScan();
      if (result.buy) result.buy = enforceRR(result.buy, true);
      if (result.sell) result.sell = enforceRR(result.sell, false);
      state.result = result;
      renderAnalysis();
      addHistoryEntry(result);
    } catch (error) {
      showError(error.message);
    } finally {
      stopLoading();
    }
  });

  els.runMultiScan.addEventListener("click", async () => {
    if (state.loading) return;
    clearError();
    startLoading();
    try {
      await runMultiScanFlow();
    } catch (error) {
      showError(error.message);
    } finally {
      stopLoading();
    }
  });

  els.copyJson.addEventListener("click", () => copyText(els.jsonOutput.textContent, els.copyJson, "Скопировано"));
  els.copyDeepPrompt.addEventListener("click", () => copyText(els.deepPromptPreview.value, els.copyDeepPrompt, "Скопировано"));
  els.copyQuickPrompt.addEventListener("click", () => copyText(els.quickPromptPreview.value, els.copyQuickPrompt, "Скопировано"));
  els.requestNotifications.addEventListener("click", requestNotifications);
  els.clearHistory.addEventListener("click", () => {
    state.history = [];
    saveLocal("fxsp_history", state.history);
    renderHistory();
  });
}

function init() {
  hydrateState();
  setClock();
  setInterval(setClock, 1000);
  renderTabs();
  renderViews();
  renderPairChips();
  renderModeSwitch();
  renderConfig();
  renderPrompts();
  renderAnalysis();
  renderMultiResults();
  renderAlerts();
  renderHistory();
  wireEvents();
}

init();
