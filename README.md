# Каталог змов

Каталог теорій змов українською: що стверджують, звідки взялося, що кажуть факти — і вердикт.

🌐 **Сайт:** https://calmnessuniverse.art/conspiracytheories/ (дзеркало: https://kbdstorage002.github.io/conspiracytheories/)

## Як влаштовано

- Статичний сайт без збірки: `index.html`, `styles.css`, `app.js`.
- Дані — по файлу на напрямок у `data/`. Правила контенту — у [CONTENT.md](CONTENT.md).

## Локально

```bash
node tools/build.js && python3 -m http.server 8000 -d dist
```

`tools/build.js` збирає `dist/`: окрема статична сторінка з повним текстом, мета-тегами і JSON-LD
для кожного напрямку, підрівня і теорії (`/moon-landing/`, `/space/moon/`), плюс `sitemap.xml`.
Рендер спільний для браузера і збірки — `render.js`. Зібрані сторінки не тягнуть повні дані (~3 МБ):
замість `data/*.js` підключається легкий `catalog.js` (~75 КБ, структура каталогу для навігації, пошуку і випадкової теорії),
а інші сторінки під час переходів підвантажуються готовим HTML. Старі адреси `#/cat/sub/theory` перенаправляються на нові.

Перевірка даних і вичитка:

```bash
node tools/validate.js
node tools/proofread.js           # мовний лінт усіх теорій
node tools/proofread.js --facts   # + звірка років у повних статтях з джерелами Вікіпедії
```

## Публікація

Пуш у `main` запускає `.github/workflows/deploy.yml`: валідатор, збірка `tools/build.js`, потім заливка зібраної теки
у папку `conspiracytheories/` на хостингу calmnessuniverse.art (через `lftp`, як в інших проєктах).
Доступ задають секрети репозиторію `DEPLOY_PROTOCOL`, `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PASSWORD`, `DEPLOY_DIR` (і за потреби `DEPLOY_PORT`).
