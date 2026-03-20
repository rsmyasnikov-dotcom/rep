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

## Как запустить на Windows

### Самый простой способ

1. Скачайте проект в папку, например:

```txt
C:\fx-limit-planner
```

2. Откройте эту папку.
3. Дважды кликните файл:

```txt
start_windows.bat
```

4. Если Python установлен, сайт запустится локально.
5. Откройте в браузере:

```txt
http://127.0.0.1:8000
```

### Если `.bat` не сработал

Откройте `PowerShell` или `cmd` в папке проекта и попробуйте по очереди:

```bash
py serve.py
```

или:

```bash
python serve.py
```

или без вспомогательного скрипта:

```bash
py -m http.server 8000
```

### Если Python вообще не установлен

Тогда есть 2 варианта:

1. Просто открыть `index.html` в браузере.
2. Или сразу выложить сайт в интернет через бесплатный статический хостинг.

При запуске через `index.html` всё обычно работает, но некоторые функции браузера вроде clipboard могут вести себя хуже при `file://`.

## Запуск без Node.js на других системах

### Вариант 1 — просто открыть файл

Откройте файл `index.html` в браузере.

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

## Как выложить в интернет бесплатно

Так как это статический сайт, его можно разместить бесплатно без сервера и без Node.js.

### Вариант 1 — Netlify Drop

Это самый простой вариант.

1. Откройте сайт Netlify Drop.
2. Перетащите в окно папку проекта **или ZIP с файлами**.
3. Дождитесь публикации.
4. Получите готовую ссылку вида:

```txt
https://something.netlify.app
```

Плюсы:
- очень быстро,
- не нужен GitHub,
- удобно для первого теста с телефона.

### Вариант 2 — GitHub Pages

Подходит, если хотите хранить проект в репозитории.

1. Создайте репозиторий на GitHub.
2. Загрузите туда файлы проекта.
3. Включите **Settings → Pages**.
4. Выберите публикацию из ветки `main`.
5. Получите ссылку вида:

```txt
https://your-name.github.io/repo-name/
```

Плюсы:
- бесплатно,
- удобно обновлять проект,
- легко делиться ссылкой.

### Вариант 3 — Cloudflare Pages

Тоже хороший бесплатный вариант.

1. Создайте аккаунт Cloudflare.
2. Создайте новый проект в Pages.
3. Подключите GitHub-репозиторий или загрузите статические файлы.
4. Для build command можно ничего не указывать, потому что сборка не нужна.
5. Получите публичный URL.

Плюсы:
- быстрый CDN,
- бесплатный HTTPS,
- удобно для постоянной ссылки.

## Что именно загружать на хостинг

Для публикации нужны эти файлы:

```txt
index.html
styles.css
app.js
```

Дополнительно можно оставить:

```txt
README.md
serve.py
start_windows.bat
```

Но для самой работы сайта в интернете важны именно `index.html`, `styles.css` и `app.js`.

## Что лучше выбрать

- **Хочу просто быстро проверить с телефона** → Netlify Drop.
- **Хочу постоянную ссылку и хранить код** → GitHub Pages.
- **Хочу более серьёзный бесплатный хостинг** → Cloudflare Pages.

## Notes

This demo does **not** connect to live broker or news APIs yet. It provides a better mobile workflow and a structured decision engine that can later be wired to live market data.
