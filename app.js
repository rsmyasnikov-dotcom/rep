const ids = [
  "pair",
  "regime",
  "d1Bias",
  "h4Bias",
  "h1Trigger",
  "m15Trigger",
  "dxyTone",
  "newsMinutes",
  "currentPrice",
  "entryLow",
  "entryHigh",
  "stopLoss",
  "takeProfit1",
  "takeProfit2",
  "zoneType",
  "liquiditySweep",
  "sessionAligned",
  "emaAligned"
];

const elements = Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
const statusBadge = document.getElementById("statusBadge");
const setupScore = document.getElementById("setupScore");
const confidenceLabel = document.getElementById("confidenceLabel");
const newsRiskLabel = document.getElementById("newsRiskLabel");
const planHeadline = document.getElementById("planHeadline");
const planNarrative = document.getElementById("planNarrative");
const entryDisplay = document.getElementById("entryDisplay");
const stopDisplay = document.getElementById("stopDisplay");
const tp1Display = document.getElementById("tp1Display");
const tp2Display = document.getElementById("tp2Display");
const bullReasons = document.getElementById("bullReasons");
const riskReasons = document.getElementById("riskReasons");
const heatmap = document.getElementById("heatmap");
const jsonOutput = document.getElementById("jsonOutput");
const promptOutput = document.getElementById("promptOutput");

function getFormState() {
  return {
    pair: elements.pair.value,
    regime: elements.regime.value,
    d1Bias: elements.d1Bias.value,
    h4Bias: elements.h4Bias.value,
    h1Trigger: elements.h1Trigger.value,
    m15Trigger: elements.m15Trigger.value,
    dxyTone: elements.dxyTone.value,
    newsMinutes: Number(elements.newsMinutes.value),
    currentPrice: Number(elements.currentPrice.value),
    entryLow: Number(elements.entryLow.value),
    entryHigh: Number(elements.entryHigh.value),
    stopLoss: Number(elements.stopLoss.value),
    takeProfit1: Number(elements.takeProfit1.value),
    takeProfit2: Number(elements.takeProfit2.value),
    zoneType: elements.zoneType.value,
    liquiditySweep: elements.liquiditySweep.checked,
    sessionAligned: elements.sessionAligned.checked,
    emaAligned: elements.emaAligned.checked
  };
}

function precisionForPair(pair) {
  return pair.includes("JPY") ? 0.01 : 0.0001;
}

function formatPrice(pair, value) {
  const digits = pair.includes("JPY") ? 3 : 4;
  return Number(value).toFixed(digits);
}

function calculatePlan(input) {
  const midpoint = (input.entryLow + input.entryHigh) / 2;
  const buyRisk = Math.max(midpoint - input.stopLoss, precisionForPair(input.pair));
  const sellRisk = Math.max(input.stopLoss - midpoint, precisionForPair(input.pair));
  const buyRr1 = (input.takeProfit1 - midpoint) / buyRisk;
  const buyRr2 = (input.takeProfit2 - midpoint) / buyRisk;
  const sellRr1 = (midpoint - input.takeProfit1) / sellRisk;
  const sellRr2 = (midpoint - input.takeProfit2) / sellRisk;

  let score = 45;
  const positives = [];
  const risks = [];
  let direction = "no_trade";

  if (input.d1Bias === input.h4Bias && input.d1Bias !== "neutral") {
    score += 18;
    direction = input.d1Bias === "bullish" ? "buy_limit" : "sell_limit";
    positives.push(`D1 и H4 совпадают по направлению: ${input.d1Bias}.`);
  } else {
    score -= 20;
    risks.push("D1 и H4 не дают единый directional bias.");
  }

  if (input.h1Trigger === "strong") {
    score += 14;
    positives.push("H1 показывает сильный execution trigger у value-зоны.");
  } else if (input.h1Trigger === "mixed") {
    score += 2;
    risks.push("H1 подтверждает идею лишь частично.");
  } else {
    score -= 16;
    risks.push("H1 trigger слабый — лимитный вход не подтверждён.");
  }

  if (input.m15Trigger === "aligned") {
    score += 7;
    positives.push("M15 не противоречит старшим ТФ и помогает уточнить тайминг.");
  } else if (input.m15Trigger === "conflict") {
    score -= 12;
    risks.push("M15 конфликтует со старшими ТФ.");
  }

  if (input.dxyTone === "supportive") {
    score += 8;
    positives.push("DXY/USD-фон поддерживает идею.");
  } else if (input.dxyTone === "contrary") {
    score -= 10;
    risks.push("Общий долларовый фон против сделки.");
  }

  if (input.newsMinutes < 60) {
    score -= 35;
    risks.push("До high-impact news меньше 60 минут: new entry блокируется.");
  } else if (input.newsMinutes < 180) {
    score -= 8;
    risks.push("Новости относительно близко — нужен быстрый execution и контроль риска.");
  } else {
    positives.push("Новостное окно достаточно далеко для лимитного сценария.");
  }

  if (input.regime === "pullback" || input.regime === "trend") {
    score += 8;
    positives.push(`Режим рынка ${input.regime} подходит для conservative limit setup.`);
  } else if (input.regime === "compression") {
    score -= 12;
    risks.push("Compression повышает риск ложного пробоя и плохого fill.");
  } else if (input.regime === "expansion") {
    score -= 10;
    risks.push("Expansion-режим может не дать аккуратного возврата в value area.");
  }

  if (input.zoneType === "order_block" || input.zoneType === "liquidity_retest") {
    score += 8;
    positives.push(`Entry расположен возле ${input.zoneType.replace("_", " ")} — есть логика возврата цены.`);
  } else {
    score += 4;
    positives.push(`Entry опирается на ${input.zoneType.replace("_", " ")} как value-area.`);
  }

  if (input.liquiditySweep) {
    score += 5;
    positives.push("Есть sweep ликвидности перед ожидаемым возвратом в зону стоимости.");
  } else {
    risks.push("Нет подтверждённого sweep ликвидности.");
  }

  if (input.sessionAligned) {
    score += 4;
    positives.push("Session high/low поддерживают планируемую реакцию от зоны.");
  } else {
    risks.push("Сессии не подтверждают сценарий достаточно чисто.");
  }

  if (input.emaAligned) {
    score += 3;
  } else {
    score -= 4;
    risks.push("EMA фильтр не подтверждает локальный баланс тренда.");
  }

  const rr1 = direction === "sell_limit" ? sellRr1 : buyRr1;
  const rr2 = direction === "sell_limit" ? sellRr2 : buyRr2;

  if (rr1 >= 2.2 && rr2 >= 3.2) {
    score += 10;
    positives.push(`RR фильтр пройден: TP1 ${rr1.toFixed(2)}, TP2 ${rr2.toFixed(2)}.`);
  } else {
    score -= 18;
    risks.push("Risk/reward ниже допустимого для conservative профиля.");
  }

  if (input.entryLow > input.entryHigh) {
    score = 0;
    direction = "no_trade";
    risks.push("Entry zone low больше, чем entry zone high.");
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const confidence = finalScore >= 78 ? "high" : finalScore >= 62 ? "medium" : "low";
  const newsRisk = input.newsMinutes < 60 ? "high" : input.newsMinutes < 180 ? "medium" : "low";

  if (
    input.newsMinutes < 60 ||
    finalScore < 62 ||
    direction === "no_trade" ||
    (direction === "buy_limit" && (rr1 < 2.2 || rr2 < 3.2)) ||
    (direction === "sell_limit" && (rr1 < 2.2 || rr2 < 3.2))
  ) {
    direction = "no_trade";
  }

  const status = direction;
  const entryType = direction;
  const headlineMap = {
    buy_limit: "Buy limit приоритетен",
    sell_limit: "Sell limit приоритетен",
    no_trade: "No trade — ждать более чистую структуру"
  };

  const narrativeMap = {
    buy_limit: `План допускает buy limit в зоне ${formatPrice(input.pair, input.entryLow)}–${formatPrice(input.pair, input.entryHigh)}: старшие ТФ поддерживают идею, а возврат к value area выглядит логичным только при отсутствии нового high-impact news перед входом.`,
    sell_limit: `План допускает sell limit в зоне ${formatPrice(input.pair, input.entryLow)}–${formatPrice(input.pair, input.entryHigh)}: приоритет за реакцией от premium/value area и защитой стопа за технической инвалидизацией.`,
    no_trade: "Комбинация структуры, новостного риска или RR не проходит фильтр conservative day trader. Лучшее решение — сохранить капитал и ждать более чистый сетап."
  };

  return {
    pair: input.pair,
    status,
    bias: input.d1Bias === input.h4Bias ? input.d1Bias : "neutral",
    market_regime: input.regime,
    entry_type: entryType,
    entry_zone_low: Number(formatPrice(input.pair, input.entryLow)),
    entry_zone_high: Number(formatPrice(input.pair, input.entryHigh)),
    ideal_entry: Number(formatPrice(input.pair, midpoint)),
    stop_loss: Number(formatPrice(input.pair, input.stopLoss)),
    tp1: Number(formatPrice(input.pair, input.takeProfit1)),
    tp2: Number(formatPrice(input.pair, input.takeProfit2)),
    rr_tp1: Number(rr1.toFixed(2)),
    rr_tp2: Number(rr2.toFixed(2)),
    confidence,
    news_risk: newsRisk,
    invalidate_before_minutes: 60,
    setup_score: finalScore,
    zone_type: input.zoneType,
    narrative: narrativeMap[status],
    headline: headlineMap[status],
    reasoning: positives,
    risks,
    filters: {
      liquidity_sweep: input.liquiditySweep,
      session_alignment: input.sessionAligned,
      ema_alignment: input.emaAligned,
      dxy_tone: input.dxyTone,
      h1_trigger: input.h1Trigger,
      m15_trigger: input.m15Trigger
    },
    no_trade_reason: status === "no_trade" ? risks[0] || "Недостаточно подтверждений." : null
  };
}

function renderReasons(listElement, items) {
  listElement.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    listElement.appendChild(li);
  });
}

function renderHeatmap(plan) {
  const tiles = [
    { label: "Structure", value: plan.bias === "neutral" ? "Mixed" : plan.bias, score: plan.bias === "neutral" ? 1 : 3 },
    { label: "Regime", value: plan.market_regime, score: ["trend", "pullback"].includes(plan.market_regime) ? 3 : 1 },
    { label: "News lock", value: plan.news_risk, score: plan.news_risk === "low" ? 3 : plan.news_risk === "medium" ? 2 : 1 },
    { label: "RR", value: `${plan.rr_tp1} / ${plan.rr_tp2}`, score: plan.rr_tp1 >= 2.2 && plan.rr_tp2 >= 3.2 ? 3 : 1 },
    { label: "Decision", value: plan.status, score: plan.status === "no_trade" ? 1 : 3 }
  ];

  heatmap.innerHTML = "";
  tiles.forEach((tile) => {
    const article = document.createElement("article");
    article.className = `heatmap-tile ${tile.score === 3 ? "good" : tile.score === 2 ? "warn" : "bad"}`;
    article.innerHTML = `<span>${tile.label}</span><strong>${tile.value}</strong>`;
    heatmap.appendChild(article);
  });
}

function buildPrompt(plan) {
  return [
    `Pair: ${plan.pair}`,
    `Status: ${plan.status}`,
    `Bias: ${plan.bias}`,
    `Regime: ${plan.market_regime}`,
    `Entry: ${plan.entry_zone_low} - ${plan.entry_zone_high}`,
    `Stop: ${plan.stop_loss}; TP1: ${plan.tp1}; TP2: ${plan.tp2}`,
    `RR: ${plan.rr_tp1} / ${plan.rr_tp2}`,
    `Confidence: ${plan.confidence}; News risk: ${plan.news_risk}`,
    `Why: ${plan.reasoning.join(" ")}`,
    `Risk: ${plan.risks.join(" ")}`
  ].join("\n");
}

function renderPlan() {
  const plan = calculatePlan(getFormState());
  const statusClass = plan.status === "buy_limit" ? "buy" : plan.status === "sell_limit" ? "sell" : "blocked";
  statusBadge.className = `status-badge ${statusClass}`;
  statusBadge.textContent = plan.status.toUpperCase();
  setupScore.textContent = `${plan.setup_score} / 100`;
  confidenceLabel.textContent = plan.confidence.toUpperCase();
  newsRiskLabel.textContent = plan.news_risk.toUpperCase();
  planHeadline.textContent = plan.headline;
  planNarrative.textContent = plan.narrative;
  entryDisplay.textContent = `${plan.entry_zone_low} - ${plan.entry_zone_high}`;
  stopDisplay.textContent = `${plan.stop_loss}`;
  tp1Display.textContent = `${plan.tp1} / ${plan.rr_tp1}`;
  tp2Display.textContent = `${plan.tp2} / ${plan.rr_tp2}`;
  renderReasons(bullReasons, plan.reasoning.length ? plan.reasoning : ["Нет достаточных подтверждений."]);
  renderReasons(riskReasons, plan.risks.length ? plan.risks : ["Критичных рисков не найдено."]);
  renderHeatmap(plan);
  jsonOutput.textContent = JSON.stringify(plan, null, 2);
  promptOutput.value = buildPrompt(plan);
}

function loadDemoScenario() {
  const demo = {
    pair: "EURUSD",
    regime: "pullback",
    d1Bias: "bullish",
    h4Bias: "bullish",
    h1Trigger: "strong",
    m15Trigger: "aligned",
    dxyTone: "contrary",
    newsMinutes: 210,
    currentPrice: 1.0842,
    entryLow: 1.0828,
    entryHigh: 1.0834,
    stopLoss: 1.0812,
    takeProfit1: 1.0876,
    takeProfit2: 1.0898,
    zoneType: "order_block",
    liquiditySweep: true,
    sessionAligned: true,
    emaAligned: true
  };

  Object.entries(demo).forEach(([key, value]) => {
    if (typeof value === "boolean") {
      elements[key].checked = value;
    } else {
      elements[key].value = value;
    }
  });

  renderPlan();
}

document.getElementById("generatePlan").addEventListener("click", renderPlan);
document.getElementById("loadDemo").addEventListener("click", loadDemoScenario);
document.getElementById("copyJson").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(jsonOutput.textContent);
    document.getElementById("copyJson").textContent = "Скопировано";
    setTimeout(() => {
      document.getElementById("copyJson").textContent = "Копировать JSON";
    }, 1500);
  } catch (error) {
    document.getElementById("copyJson").textContent = "Clipboard недоступен";
  }
});

loadDemoScenario();
