#!/usr/bin/env bash
# Sao lưu DB bằng pg_dump (định dạng custom, nén). Chạy trên SERVER DB bằng root hoặc user postgres.
#   Cron mỗi ngày 02:30:   30 2 * * *  root  /opt/backup/backup-db.sh >> /var/log/blog-backup.log 2>&1
#   Khôi phục:             pg_restore -U blog_app -h 127.0.0.1 -d devops_blog --clean --if-exists <file.dump>
set -euo pipefail
DB_NAME="${DB_NAME:-devops_blog}"
DEST="${BACKUP_DIR:-/var/backups/devops-blog}"
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "$DEST"
FILE="${DEST}/${DB_NAME}_$(date +%Y%m%d_%H%M%S).dump"
sudo -u postgres pg_dump -Fc "$DB_NAME" > "$FILE"
chmod 600 "$FILE"
find "$DEST" -name "${DB_NAME}_*.dump" -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) đã sao lưu: $FILE ($(du -h "$FILE" | cut -f1))"
