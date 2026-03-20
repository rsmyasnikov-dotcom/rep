# FX Limit Planner Pro

Mobile-first static dashboard for conservative Forex day-trading analysis. The app is designed to be opened from an Android phone via URL and helps a trader validate a `buy_limit`, `sell_limit`, or strict `no_trade` decision.

## Features

- Conservative setup scoring based on D1/H4/H1 alignment.
- News-lock filter that blocks new entries when a high-impact event is too close.
- Value-zone aware entry planning with RR validation.
- JSON and text prompt output for automation or LLM workflows.
- Responsive layout for phone screens.

## Главное: Node.js не нужен

Это **полностью статический** проект. Для запуска не нужен `node`, `npm` или сборка.

Вы можете выбрать любой из вариантов ниже.

## Запуск без Node.js

### Вариант 1 — просто открыть файл

Откройте файл `index.html` в браузере.

Подходит для быстрого просмотра интерфейса, но есть ограничение:
- некоторые браузерные функции вроде clipboard могут работать хуже при открытии через `file://`.

### Вариант 2 — через Python

Если у вас установлен Python:

```bash
python3 serve.py
```

После этого откройте:

```txt
http://127.0.0.1:8000
```

Или без вспомогательного скрипта:

```bash
python3 -m http.server 8000
```

### Вариант 3 — если Python тоже нет

Так как это статический сайт, его можно разместить без сервера разработки:

- GitHub Pages
- Netlify Drop
- Cloudflare Pages
- любой обычный хостинг с HTML/CSS/JS

Тогда вы получите обычную URL-ссылку, которую можно открыть с Android.

## Быстрый запуск на Windows

Если команда `python3` не работает, попробуйте:

```bash
py serve.py
```

или:

```bash
python serve.py
```

## Notes

This demo does **not** connect to live broker or news APIs yet. It provides a better mobile workflow and a structured decision engine that can later be wired to live market data.
