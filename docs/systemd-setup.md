# Systemd Service Setup and Migration Runbook

This runbook provides complete, copy-and-paste commands to inspect your current host configuration, safely stop any background scripts/processes, configure and enable the systemd service for **Virtual Index Card**, and verify that the reverse proxy (Nginx) and backend communicate cleanly.

---

## 1. Inspect Current Host and Setup

Run these commands on your host to check the current status before making changes:

```bash
# 1. Check if Gunicorn is currently running
pgrep -fl "gunicorn" || echo "Gunicorn is not running"

# 2. Check if port 10001 is listening
sudo ss -ltnp | grep 10001 || echo "Port 10001 is closed"

# 3. Check health endpoint locally
curl -i http://127.0.0.1:10001/health 2>&1

# 4. Check if the systemd service already exists or its current status
sudo systemctl status virtual-index-card --no-pager 2>&1

# 5. Check if the SSD / project mount point is present
findmnt /mnt/ssd || echo "Warning: /mnt/ssd mount not found"

# 6. Verify project directory and Python venv
ls -la /mnt/ssd/git/virtual-index-card
/mnt/ssd/git/virtual-index-card/.venv/bin/gunicorn --version
```

---

## 2. Stop Any Existing Script-Based Processes

Before enabling systemd, ensure any manual Gunicorn processes started with `virtual-index-card-start.sh` or `nohup` are cleanly terminated:

```bash
# Stop using the script if available
if [ -f "/mnt/ssd/git/virtual-index-card/virtual-index-card-stop.sh" ]; then
  /mnt/ssd/git/virtual-index-card/virtual-index-card-stop.sh
fi

# Kill any remaining Gunicorn processes for the application
pkill -f "gunicorn.*virtual_index_card.app:app" || true

# Confirm port 10001 is now free
sudo ss -ltnp | grep 10001 || echo "Port 10001 is clear"
```

---

## 3. Prepare Virtual Environment and Locked Dependencies

Ensure the `.venv` contains the production dependencies (including `gunicorn` and `uvicorn-worker`):

```bash
cd /mnt/ssd/git/virtual-index-card
uv sync --no-dev --locked --python /usr/bin/python3
/mnt/ssd/git/virtual-index-card/.venv/bin/gunicorn --version
```

---

## 4. Setup Dedicated Service User and Storage Permissions

Create the unprivileged system user `vic` and ensure ownership of the data directory:

```bash
# Create dedicated system user if it doesn't already exist
id -u vic &>/dev/null || sudo useradd --system --no-create-home --shell /usr/sbin/nologin vic

# Ensure data directory exists and is restricted to the 'vic' user
sudo install -d -o vic -g vic -m 0700 /mnt/ssd/git/virtual-index-card/data

# Ensure existing SQLite database file (if present) has correct ownership
if [ -f "/mnt/ssd/git/virtual-index-card/data/virtual-index-card.sqlite3" ]; then
  sudo chown vic:vic /mnt/ssd/git/virtual-index-card/data/virtual-index-card*
  sudo chmod 0600 /mnt/ssd/git/virtual-index-card/data/virtual-index-card*
fi

# Verify 'vic' can traverse to the venv binary
sudo -u vic test -x /mnt/ssd/git/virtual-index-card/.venv/bin/gunicorn && echo "Permissions OK" || echo "Check directory traversal permissions"
```

---

## 5. Create the Environment File

Create `/etc/virtual-index-card.env` with read access restricted to root and group `vic`:

```bash
sudo install -o root -g vic -m 0640 /dev/null /etc/virtual-index-card.env
sudo tee /etc/virtual-index-card.env >/dev/null <<'EOF'
TZ=America/New_York
VIC_DATABASE_PATH=/mnt/ssd/git/virtual-index-card/data/virtual-index-card.sqlite3
VIC_COOKIE_SECURE=true
VIC_SESSION_TTL_SECONDS=604800
EOF
```

---

## 6. Create the Systemd Unit File

Create `/etc/systemd/system/virtual-index-card.service`:

```bash
sudo tee /etc/systemd/system/virtual-index-card.service >/dev/null <<'EOF'
[Unit]
Description=Virtual Index Card (Gunicorn ASGI)
After=network-online.target
Wants=network-online.target
RequiresMountsFor=/mnt/ssd/git/virtual-index-card/data

[Service]
Type=simple
User=vic
Group=vic
WorkingDirectory=/mnt/ssd/git/virtual-index-card
EnvironmentFile=/etc/virtual-index-card.env
ExecStart=/mnt/ssd/git/virtual-index-card/.venv/bin/gunicorn --workers 1 --worker-class uvicorn_worker.UvicornWorker --bind 127.0.0.1:10001 virtual_index_card.app:app
Restart=on-failure
RestartSec=5
UMask=0077
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/mnt/ssd/git/virtual-index-card/data

[Install]
WantedBy=multi-user.target
EOF
```

---

## 7. Enable and Start the Service

Reload systemd daemon, enable the service so it starts automatically on system boot, and start it immediately:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now virtual-index-card
```

---

## 8. Verification and Post-Deployment Checks

Run these commands to confirm that the backend and proxy are fully operational:

```bash
# 1. Check systemd unit status
sudo systemctl status virtual-index-card --no-pager

# 2. Confirm socket binding (must show 127.0.0.1:10001)
sudo ss -ltnp | grep 10001

# 3. Test local health check
curl -fsS http://127.0.0.1:10001/health

# 4. Test local login endpoint via HTTP headers
curl -sS -D - -o /dev/null http://127.0.0.1:10001/login

# 5. Check live journal logs (press Ctrl+C to exit)
sudo journalctl -u virtual-index-card -n 30 --no-pager
```

Once local health passes:
1. Refresh `https://dax-index-card.duckdns.org/login` in your browser.
2. The `502 Bad Gateway` error should be gone and replaced with the login page.

---

## 9. Common Troubleshooting Commands

| Task | Command |
|---|---|
| View real-time logs | `sudo journalctl -u virtual-index-card -f` |
| Restart backend service | `sudo systemctl restart virtual-index-card` |
| Stop backend service | `sudo systemctl stop virtual-index-card` |
| Inspect Nginx error log | `sudo tail -n 50 /var/log/nginx/error.log` |
| Test Nginx configuration | `sudo nginx -t` |
| Reload Nginx | `sudo systemctl reload nginx` |
