# Каталог змов

Каталог теорій змов українською: що стверджують, звідки взялося, що кажуть факти — і вердикт.

🌐 **Сайт:** https://calmnessuniverse.art/conspiracytheories/ (дзеркало: https://kbdstorage002.github.io/conspiracytheories/)

## Як влаштовано

- Статичний сайт без збірки: `index.html`, `styles.css`, `app.js`.
- Дані — по файлу на напрямок у `data/`. Правила контенту — у [CONTENT.md](CONTENT.md).

## Локально

```bash
python3 -m http.server 8000
```

Перевірка даних і вичитка:

```bash
node tools/validate.js
node tools/proofread.js           # мовний лінт усіх теорій
node tools/proofread.js --facts   # + звірка років у повних статтях з джерелами Вікіпедії
```

## Публікація

Пуш у `main` запускає `.github/workflows/deploy.yml`: валідатор, потім заливка `index.html`, `styles.css`, `app.js` і `data/`
у папку `conspiracytheories/` на хостингу calmnessuniverse.art (через `lftp`, як в інших проєктах).
Доступ задають секрети репозиторію `DEPLOY_PROTOCOL`, `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PASSWORD`, `DEPLOY_DIR` (і за потреби `DEPLOY_PORT`).
