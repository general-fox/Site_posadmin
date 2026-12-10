# Автозапуск Telegram-бота Posadmin

Инструкция для Linux VPS с `systemd` и доступом через `sudo`. Бот запускается отдельно от сайта, сам стартует после загрузки сервера и перезапускается после сбоя. Он получает сообщения Telegram через long polling и использует исходящее HTTPS-соединение.

## Установка на сервере

1. Разместите актуальный код сайта, включая папку `bot/`. В примере проект находится в `/opt/posadmin`. Установите Node.js 24 LTS (24.15.0 или новее в ветке 24) системно и проверьте `node --version` и `command -v node`. Если Node или проект находится по другому пути, поправьте `ExecStart` и `WorkingDirectory` в копии `posadmin-bot.service`. Указывайте абсолютный путь к Node, доступный службе без пользовательского профиля.
2. Установите зависимости в папке бота от имени пользователя, который развёртывает сайт.

   ```sh
   cd /opt/posadmin/bot
   npm ci --omit=dev
   ```

3. Создайте отдельного системного пользователя без входа в систему. Ему нужен доступ на чтение к папке `bot/` и её зависимостям.

   ```sh
   sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin posadmin-bot
   sudo -u posadmin-bot test -r /opt/posadmin/bot/index.js
   ```

4. Создайте конфигурацию вне проекта. Если файл уже есть, команда сохранит его содержимое.

   ```sh
   sudo test -e /etc/posadmin-bot.env || sudo install -o root -g root -m 0600 /dev/null /etc/posadmin-bot.env
   sudo chown root:root /etc/posadmin-bot.env
   sudo chmod 0600 /etc/posadmin-bot.env
   sudoedit /etc/posadmin-bot.env
   ```

   Вставьте токен действующего бота и числовой ID чата для заявок. При необходимости добавьте свои настройки эмодзи.

   ```dotenv
   BOT_TOKEN=
   ADMIN_CHAT_ID=
   ADMIN_TOPIC_ID=
   ```

   Чтобы заявки из диалога с ботом попадали в конкретную тему, укажите в `ADMIN_TOPIC_ID` её `message_thread_id` — положительное целое число. Тема должна существовать в супергруппе `ADMIN_CHAT_ID`, а у бота должно быть право отправлять в неё сообщения. При пустом `ADMIN_TOPIC_ID` заявки отправляются в чат по умолчанию.

   Откройте нужную тему и скопируйте ссылку на неё из меню Telegram. Для приватной группы в ссылке на тему `https://t.me/c/<чат>/<тема>` ID темы стоит после ID чата. Если копируете ссылку на сообщение внутри темы, берите ID темы из `https://t.me/c/<чат>/<тема>/<сообщение>` или из параметра `thread`. Если ссылка на сообщение имеет вид `https://t.me/c/<чат>/<сообщение>` без параметра `thread`, скопируйте ссылку на саму тему.

   Для `ADMIN_CHAT_ID` используйте ID супергруппы в формате Bot API. Telegram получает его по формуле `-(1000000000000 + ID из ссылки)`. Для ссылки на тему `https://t.me/c/1234567890/42` укажите `ADMIN_CHAT_ID=-1001234567890` и `ADMIN_TOPIC_ID=42`. [Формат ID в Telegram](https://core.telegram.org/api/bots/ids#supergroup-channel-ids).

   У форм сайта свои настройки маршрутизации. [Обратные звонки и заявки на запуск проекта](../docs/callback-routing.md).

5. Остановите прежний экземпляр бота на компьютере или старом сервере, включая его автозапуск. Для одного токена оставьте один процесс, опрашивающий Telegram. Затем установите и включите службу.

   ```sh
   sudo install -m 0644 /opt/posadmin/bot/posadmin-bot.service /etc/systemd/system/posadmin-bot.service
   sudo systemd-analyze verify /etc/systemd/system/posadmin-bot.service
   sudo systemctl daemon-reload
   sudo systemctl enable --now posadmin-bot.service
   ```

## Проверка и обновление

```sh
systemctl is-enabled posadmin-bot.service
systemctl is-active posadmin-bot.service
sudo journalctl -u posadmin-bot.service -n 50 --no-pager
```

Ожидаемые состояния — `enabled` и `active`. Отправьте боту `/start` в Telegram и откройте меню «Продукты». При ошибке `409 Conflict` проверьте, где ещё запущен бот с этим токеном.

Для обновления остановите `posadmin-bot.service`, замените файлы проекта и снова выполните `npm ci --omit=dev` в папке бота. Если изменился файл службы, переустановите его и выполните `sudo systemctl daemon-reload`. Запустите обновлённого бота командой `sudo systemctl start posadmin-bot.service` и повторите проверку. После правок только в `/etc/posadmin-bot.env` достаточно `sudo systemctl restart posadmin-bot.service`.

Номер заявки в Telegram выглядит как `#BOT-08.12.2026-01`. Счётчик бота начинается с `01` в полночь по Москве и после `99`.

Счётчик хранится в `/var/lib/posadmin-bot/request-numbers.sqlite` между перезапусками. Служба задаёт путь к каталогу через `BOT_DATA_DIR`. Параметр `StateDirectory=posadmin-bot` создаёт каталог с правами `0700` для пользователя службы и разрешает запись при `ProtectSystem=strict`. Сохраняйте каталог при обновлении. Делайте копию каталога при остановленном боте. Удаление или восстановление старого состояния может привести к повторению номеров.

Текущие шаги диалогов бот хранит в памяти. После перезапуска незавершённую заявку в Telegram нужно начать заново.
