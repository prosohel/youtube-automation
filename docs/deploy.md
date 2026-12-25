# Deploying Automation Studio on a VM

Tested target: Ubuntu 22.04/24.04, 4 vCPU, 12 GB RAM, 200 GB disk, one domain, Cloudflare R2 for storage.
Everything runs in Docker: Caddy (HTTPS) → web (dashboard + API) → Redis, and a worker that makes and posts videos.

## 1. Server

```bash
# as root, once
apt update && apt install -y ca-certificates curl git ufw
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
adduser studio && usermod -aG docker studio
```
Log in as `studio` from here on.

## 2. Domain

Create an **A record** for your domain (e.g. `studio.example.com`) pointing at the VM's IP. If the domain is on
Cloudflare, keep the record **DNS only (grey cloud)** until the first certificate is issued; orange cloud works
after that. Caddy gets the certificate from Let's Encrypt by itself.

## 3. Code and secrets

```bash
git clone <your repo> studio && cd studio
cp .env.example .env && nano .env
```
Set at least:

| Key | Value |
|---|---|
| `DOMAIN` | `studio.example.com` |
| `PUBLIC_URL` | `https://studio.example.com` |
| `DASHBOARD_PASSWORD` | 12+ characters |
| `TERMS_URL`, `PRIVACY_URL` | your policy pages, linked on the login page (TikTok app review asks for them there) |
| `TRUST_PROXY` | `1` |
| `STORAGE` | `r2` |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | from Cloudflare → R2 → Manage R2 API tokens (Object Read & Write, this bucket) |
| `CLAUDE_CODE_OAUTH_TOKEN` | run `claude setup-token` on your PC and paste the token (the server has no browser to log in) |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | your voice |
| `REMOTION_GL` | `swangle` (software WebGL; the VM has no GPU). **Server only**: never put this in a Windows/Mac `.env`, it is software rendering there and about 10x slower than the default `angle`. |
| `REMOTION_CONCURRENCY` | `3` on 4 vCPU |

`client_secret.json` (YouTube OAuth client) goes next to `.env`. It is imported into Redis on first start together with `.env`;
after that, change settings in the dashboard, not in the file.

## 4. OAuth redirect URLs

Add these to each developer console, replacing the domain:

| Platform | Where | Redirect URL |
|---|---|---|
| YouTube | Google Cloud → Credentials → OAuth client → Authorized redirect URIs | `https://studio.example.com/oauth2callback` |
| TikTok | TikTok for Developers → your app → Login Kit → Redirect URI | `https://studio.example.com/tiktok/callback` |
| Facebook / Instagram | Meta for Developers → app → Facebook Login (for Business) → Settings → Valid OAuth Redirect URIs | `https://studio.example.com/meta/callback` |

For Meta, create a Business-type app with the use cases "Manage everything on your Page" and "Manage messaging & content on Instagram", then paste its App ID and App secret (App settings → Basic) into Integrations → Instagram and Facebook app. "Connect Facebook" on a brand's card signs in, lists the Pages that account manages and saves the chosen Page plus the Instagram account linked to it. Page tokens made this way do not expire.

Google shows the "unverified app" screen until the OAuth consent screen is published; add your account as a test user.
TikTok posts only to your own account until the app passes TikTok's audit. Meta posts to pages/IG accounts you admin in dev mode.

## 5. Start

```bash
docker compose up -d --build
docker compose logs -f --tail=50 web worker
```
Open `https://studio.example.com`, log in with the password, connect each brand's YouTube/TikTok under Brands, set the
schedules. The first render downloads nothing (Chrome and fonts are in the image).

## 6. Storage (R2)

With `STORAGE=r2` every finished video, thumbnail and script is uploaded to the bucket under
`videos/<brand>/<video id>/`. The dashboard plays videos from R2 through signed links (1 hour). Local copies are
removed 3 days after the video is published everywhere (`R2_KEEP_DAYS`); if a publisher needs a file again, it is
downloaded back first. Cost: 10 GB free, then $0.015 per GB-month, no egress fees.

To look at the bucket: Cloudflare dashboard → R2 → bucket, or any S3 client with the same keys and endpoint
`https://<account id>.r2.cloudflarestorage.com`.

## 7. Day to day

- **Update:** `git pull && docker compose up -d --build`
- **Logs:** `docker compose logs -f worker` (renders, critique scores, posting)
- **Backups:** Redis data (settings, history, queue) is in the `redis-data` volume: `docker run --rm -v automation-studio_redis-data:/data -v $PWD:/b alpine tar czf /b/redis-$(date +%F).tgz /data`. Videos are in R2 already.
- **Disk:** `output/work/` holds render scratch per video; it is safe to delete folders older than a week.
- **Limits that matter at 6 videos a day:** YouTube's default limit (100 uploads a day for the whole app; its policy allows one Google Cloud project per app, so request more instead of adding projects), ElevenLabs credits (~700 per Bangla Short → ~130k a month), the Claude plan's usage window (3 calls per video).


## Phone for tutorials (optional, untested on a real server)

Phone tutorials (*Record on the emulator*, `SCRIPT_MODE=tutorial`) need an Android phone that Claude can tap through.
On your PC that is the Android Studio emulator (`ADB_SERVER_SOCKET=tcp:host.docker.internal:5037` in `.env`). On a
Linux server use the `phone` service in docker-compose.yml: redroid, Android in a container on the host's kernel.

1. Check the kernel has the binder module: `sudo modprobe binder_linux devices=binder,hwbinder,vndbinder && lsmod | grep binder`.
   On newer kernels (binderfs) there are no `/dev/binder*` files on the host: that is fine, redroid mounts binderfs itself.
   If modprobe fails, install `linux-modules-extra-$(uname -r)` and retry; if there is still no `binder_linux`, this server's
   kernel cannot run it (use the PC for tutorials).
2. Load it at every boot: `echo binder_linux | sudo tee /etc/modules-load.d/binder.conf` and
   `echo 'options binder_linux devices=binder,hwbinder,vndbinder' | sudo tee /etc/modprobe.d/binder.conf`.
3. In `.env`: `ADB_CONNECT=phone:5555`, and no `ADB_SERVER_SOCKET` (that one is for the PC: on a server adb would wait
   for an adb server on the host that does not exist).
4. `docker compose --profile phone up -d`, then wait about a minute for Android to boot and check
   `docker compose exec worker sh -c 'unset ADB_SERVER_SOCKET; adb connect phone:5555 && adb devices'` (one line
   `phone:5555  device`; the app drops the empty `ADB_SERVER_SOCKET` itself, a shell has to unset it).
5. The dashboard's *Record on the emulator* option appears once the phone answers. The phone needs about 3 GB of the
   server's memory while it runs: it competes with the renders (the worker alone is capped at 6 GB; with no swap, add a
   4 GB swapfile first), so stop it (`docker compose stop phone`) when you do not
   make tutorials. Its settings persist between videos (a setting a tutorial turned on stays on).
