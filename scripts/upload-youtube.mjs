#!/usr/bin/env node

/**
 * YouTube Data API v3 uploader for tool-survey-video (zero external dependencies).
 *
 * Usage:
 *   # 1. Authenticate (saves refresh token to ~/.config/tool-survey-video/youtube-token.json)
 *   node scripts/upload-youtube.mjs --auth --client-secret ~/.config/tool-survey-video/youtube-client-secret.json --channel-id <YOUR_CHANNEL_ID>
 *   # Headless / remote VM mode (paste redirected URL or code):
 *   node scripts/upload-youtube.mjs --auth --manual --client-secret ~/.config/tool-survey-video/youtube-client-secret.json --channel-id <YOUR_CHANNEL_ID>
 *
 *   # 2. Dry-run metadata check
 *   node scripts/upload-youtube.mjs --video out/<slug>.mp4 --props public/<slug>-props.json --dry-run
 *
 *   # 3. Upload video (defaults to privacy=private)
 *   node scripts/upload-youtube.mjs --video out/<slug>.mp4 --props public/<slug>-props.json --channel-id <YOUR_CHANNEL_ID> --privacy private
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import {fileURLToPath, URL, URLSearchParams} from 'node:url';
import {reviewRenderedVideo} from './review-audio.mjs';

const DEFAULT_CONFIG_DIR = path.join(os.homedir(), '.config', 'tool-survey-video');
const DEFAULT_CLIENT_SECRET_PATH = path.join(DEFAULT_CONFIG_DIR, 'youtube-client-secret.json');
const DEFAULT_TOKEN_PATH = path.join(DEFAULT_CONFIG_DIR, 'youtube-token.json');
const REDIRECT_PORT = 8787;
const REDIRECT_URI = `http://127.0.0.1:${REDIRECT_PORT}/oauth2callback`;

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube',
  'https://www.googleapis.com/auth/youtube.readonly',
];

const DEFAULT_PLAYLIST_IDS = {
  landscape: 'PLXVgReDnqtlg',
  shorts: 'PLN_9hnY8ZxHs',
  extraLandscape: 'PLAWZTDZzHDqI',
  extraShorts: 'PLFgx22sR4nBs',
  trending: 'PLR_TfgrjbF1M',
};

function resolveTargetPlaylistId(args) {
  if (args.playlistId) return args.playlistId;
  if (args.trending) {
    if (!DEFAULT_PLAYLIST_IDS.trending) {
      throw new Error('Trending playlist ID is not configured in DEFAULT_PLAYLIST_IDS.');
    }
    return DEFAULT_PLAYLIST_IDS.trending;
  }
  if (args.extra) {
    const id = args.shorts ? DEFAULT_PLAYLIST_IDS.extraShorts : DEFAULT_PLAYLIST_IDS.extraLandscape;
    if (!id) {
      throw new Error('Extra playlist ID is not configured in DEFAULT_PLAYLIST_IDS.');
    }
    return id;
  }
  return args.shorts ? DEFAULT_PLAYLIST_IDS.shorts : DEFAULT_PLAYLIST_IDS.landscape;
}

function getAllPlaylistTargets(args) {
  if (args.playlistId) {
    return [{label: 'Specified playlist', id: args.playlistId}];
  }
  if (args.trending) {
    return [{label: 'Trending daily', id: resolveTargetPlaylistId(args)}];
  }
  if (args.extra) {
    return [
      {label: 'Extra Landscape (16:9)', id: DEFAULT_PLAYLIST_IDS.extraLandscape},
      {label: 'Extra Shorts (9:16)', id: DEFAULT_PLAYLIST_IDS.extraShorts},
    ].filter((x) => x.id);
  }
  return [
    {label: 'Landscape (16:9)', id: DEFAULT_PLAYLIST_IDS.landscape},
    {label: 'Shorts (9:16)', id: DEFAULT_PLAYLIST_IDS.shorts},
    {label: 'Extra Landscape (16:9)', id: DEFAULT_PLAYLIST_IDS.extraLandscape},
    {label: 'Extra Shorts (9:16)', id: DEFAULT_PLAYLIST_IDS.extraShorts},
  ].filter((x) => x.id);
}

function parseArgs(argv) {
  const args = {
    auth: false,
    manual: false,
    dryRun: false,
    privacy: 'private',
    categoryId: '28', // Science & Technology
    language: 'ja',
    clientSecret: process.env.YOUTUBE_CLIENT_SECRET_FILE || DEFAULT_CLIENT_SECRET_PATH,
    tokenPath: process.env.YOUTUBE_TOKEN_FILE || DEFAULT_TOKEN_PATH,
    channelId: process.env.YOUTUBE_CHANNEL_ID || '',
    video: '',
    props: '',
    chapters: '',
    thumbnail: '',
    title: '',
    description: '',
    tags: '',
    code: '',
    update: '',
    setThumbnail: '',
    addToPlaylist: '',
    removeFromPlaylist: '',
    createPlaylist: '',
    extra: false,
    trending: false,
    publishAt: '',
    privacyExplicit: false,
    allowNonPublic: false,
    listPlaylists: false,
    prunePlaylists: false,
    sortPlaylists: false,
    movePlaylistItem: '',
    position: null,
    playlistId: '',
    waitProcessingSec: 180,
    skipAudioReview: false,
    skipThumbnailReview: false,
    shorts: false,
    skipTitleCheck: false,
    noThumbnail: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) {
        throw new Error(`Missing value for ${a}`);
      }
      return argv[++i];
    };
    switch (a) {
      case '--auth':
        args.auth = true;
        break;
      case '--manual':
        args.manual = true;
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--client-secret':
        args.clientSecret = next();
        break;
      case '--token':
        args.tokenPath = next();
        break;
      case '--channel-id':
        args.channelId = next();
        break;
      case '--video':
        args.video = next();
        break;
      case '--props':
        args.props = next();
        break;
      case '--chapters':
        args.chapters = next();
        break;
      case '--thumbnail':
        args.thumbnail = next();
        break;
      case '--title':
        args.title = next();
        break;
      case '--description':
        args.description = next();
        break;
      case '--tags':
        args.tags = next();
        break;
      case '--privacy':
        args.privacy = next();
        args.privacyExplicit = true;
        break;
      case '--publish-at':
        args.publishAt = next();
        break;
      case '--allow-non-public':
        args.allowNonPublic = true;
        break;
      case '--list-playlists':
        args.listPlaylists = true;
        break;
      case '--category-id':
        args.categoryId = next();
        break;
      case '--language':
        args.language = next();
        break;
      case '--code':
        args.code = next();
        break;
      case '--update':
        args.update = next();
        break;
      case '--set-thumbnail':
        args.setThumbnail = next();
        break;
      case '--add-to-playlist':
        args.addToPlaylist = next();
        break;
      case '--remove-from-playlist':
        args.removeFromPlaylist = next();
        break;
      case '--create-playlist':
        args.createPlaylist = next();
        break;
      case '--extra':
        args.extra = true;
        break;
      case '--trending':
        args.trending = true;
        break;
      case '--prune-playlists':
        args.prunePlaylists = true;
        break;
      case '--sort-playlists':
        args.sortPlaylists = true;
        break;
      case '--move-playlist-item':
        args.movePlaylistItem = next();
        break;
      case '--position':
        args.position = Number.parseInt(next(), 10);
        break;
      case '--playlist-id':
        args.playlistId = next();
        break;
      case '--shorts':
        args.shorts = true;
        break;
      case '--skip-title-check':
        args.skipTitleCheck = true;
        break;
      case '--no-thumbnail':
        args.noThumbnail = true;
        break;
      case '--skip-audio-review':
        args.skipAudioReview = true;
        break;
      case '--skip-thumbnail-review':
        args.skipThumbnailReview = true;
        break;
      case '--wait-processing-sec':
        args.waitProcessingSec = Number(next()) || 180;
        break;
      case '-h':
      case '--help':
        printHelp();
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown argument: ${a}`);
    }
  }
  return args;
}

function normalizePublishAt(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid --publish-at "${value}". Use an ISO 8601 datetime.`);
  }
  return parsed.toISOString();
}

// Scheduled publishing requires privacyStatus=private plus status.publishAt.
function buildVideoStatus(args, existingStatus = null) {
  const publishAt = normalizePublishAt(args.publishAt);
  const status = {
    privacyStatus: publishAt ? 'private' : args.privacy,
    // Channel upload defaults can disable embedding; the site plays videos
    // inline, so always allow embedding.
    embeddable: true,
    publicStatsViewable: true,
    selfDeclaredMadeForKids: existingStatus?.selfDeclaredMadeForKids ?? false,
  };
  if (publishAt) {
    status.publishAt = publishAt;
  }
  return status;
}

function printHelp() {
  console.log(`Usage:
  node scripts/upload-youtube.mjs --auth [--manual] [--client-secret <file>] [--channel-id <id>] [--code <auth_code_or_url>]
  node scripts/upload-youtube.mjs --video <file.mp4> [--props <props.json>] [--chapters <file.chapters.txt>]
                                  [--thumbnail <img.png|jpg> | --no-thumbnail] [--shorts] [--title <str>] [--description <str>] [--tags <a,b,c>]
                                  [--privacy private|unlisted|public] [--publish-at <ISO8601>] [--channel-id <id>] [--dry-run]
  node scripts/upload-youtube.mjs --update <videoId> [--props <props.json>] [--title <str>] [--description <str>] [--tags <a,b,c>]
                                  [--privacy private|unlisted|public] [--publish-at <ISO8601>] [--channel-id <id>] [--dry-run]
  node scripts/upload-youtube.mjs --create-playlist <title> [--description <text>] [--privacy public|unlisted|private]
  node scripts/upload-youtube.mjs --list-playlists [--channel-id <id>]
  node scripts/upload-youtube.mjs --add-to-playlist <videoId> [--shorts] [--extra] [--trending] [--playlist-id <id>] [--allow-non-public] [--channel-id <id>]  # inserts at position 0 (newest-first) by default
  node scripts/upload-youtube.mjs --remove-from-playlist <videoId> [--shorts] [--extra] [--playlist-id <id>] [--channel-id <id>]
  node scripts/upload-youtube.mjs --sort-playlists [--playlist-id <id>] [--dry-run] [--channel-id <id>]           # sorts playlists newest-first by videoPublishedAt
  node scripts/upload-youtube.mjs --prune-playlists [--playlist-id <id>] [--dry-run] [--channel-id <id>]
  node scripts/upload-youtube.mjs --move-playlist-item <videoId> --position <0-based-idx> [--shorts] [--playlist-id <id>] [--channel-id <id>]

Environment variables:
  YOUTUBE_CLIENT_ID           OAuth 2.0 Client ID (overrides --client-secret JSON)
  YOUTUBE_CLIENT_SECRET       OAuth 2.0 Client Secret (overrides --client-secret JSON)
  YOUTUBE_CLIENT_SECRET_FILE  Path to Google Cloud OAuth client_secret.json
  YOUTUBE_TOKEN_FILE          Path to stored OAuth token JSON (default: ${DEFAULT_TOKEN_PATH})
  YOUTUBE_CHANNEL_ID          Expected YouTube Channel ID for safety verification
`);
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, {recursive: true, mode: 0o700});
  }
}

function loadClientConfig(clientSecretPath) {
  if (process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET) {
    return {
      clientId: process.env.YOUTUBE_CLIENT_ID.trim(),
      clientSecret: process.env.YOUTUBE_CLIENT_SECRET.trim(),
      tokenUri: 'https://oauth2.googleapis.com/token',
      authUri: 'https://accounts.google.com/o/oauth2/v2/auth',
    };
  }
  if (!fs.existsSync(clientSecretPath)) {
    throw new Error(
      `OAuth client secret file not found: ${clientSecretPath}\n` +
        `Download Desktop OAuth 2.0 Client JSON from Google Cloud Console and save it there, ` +
        `or pass --client-secret <path> / set YOUTUBE_CLIENT_ID & YOUTUBE_CLIENT_SECRET.`,
    );
  }
  const raw = JSON.parse(fs.readFileSync(clientSecretPath, 'utf8'));
  const cfg = raw.installed || raw.web || raw;
  if (!cfg.client_id || !cfg.client_secret) {
    throw new Error(
      `Invalid OAuth client secret JSON (missing client_id/client_secret): ${clientSecretPath}`,
    );
  }
  return {
    clientId: cfg.client_id,
    clientSecret: cfg.client_secret,
    tokenUri: cfg.token_uri || 'https://oauth2.googleapis.com/token',
    authUri: cfg.auth_uri || 'https://accounts.google.com/o/oauth2/v2/auth',
  };
}

function buildAuthUrl(client) {
  const params = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent select_account',
  });
  return `${client.authUri}?${params.toString()}`;
}

function extractCode(input) {
  const trimmed = input.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const parsed = new URL(trimmed);
    const code = parsed.searchParams.get('code');
    if (!code) {
      throw new Error("No 'code' query parameter found in the pasted URL.");
    }
    return code;
  }
  return trimmed;
}

async function promptLine(question) {
  const rl = readline.createInterface({input: process.stdin, output: process.stdout});
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function waitForLocalCallback() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${REDIRECT_PORT}`);
        if (reqUrl.pathname !== '/oauth2callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const error = reqUrl.searchParams.get('error');
        const code = reqUrl.searchParams.get('code');
        if (error) {
          res.writeHead(400, {'Content-Type': 'text/plain; charset=utf-8'});
          res.end(`Authorization failed: ${error}`);
          server.close();
          reject(new Error(`OAuth error: ${error}`));
          return;
        }
        if (!code) {
          res.writeHead(400, {'Content-Type': 'text/plain; charset=utf-8'});
          res.end('Missing authorization code.');
          server.close();
          reject(new Error('Missing authorization code in callback.'));
          return;
        }
        res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
        res.end(
          '<h1>YouTube OAuth 認証が完了しました</h1><p>このタブを閉じてターミナルに戻ってください。</p>',
        );
        server.close();
        resolve(code);
      } catch (err) {
        server.close();
        reject(err);
      }
    });
    server.on('error', reject);
    server.listen(REDIRECT_PORT, '127.0.0.1');
  });
}

async function exchangeCodeForToken(client, code) {
  const body = new URLSearchParams({
    code,
    client_id: client.clientId,
    client_secret: client.clientSecret,
    redirect_uri: REDIRECT_URI,
    grant_type: 'authorization_code',
  });
  const res = await fetch(client.tokenUri, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Token exchange failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return {
    ...data,
    expiry_date: Date.now() + (data.expires_in || 3600) * 1000,
  };
}

async function refreshAccessToken(client, token) {
  if (!token.refresh_token) {
    throw new Error('No refresh_token saved. Re-run with --auth to obtain a refresh token.');
  }
  const body = new URLSearchParams({
    refresh_token: token.refresh_token,
    client_id: client.clientId,
    client_secret: client.clientSecret,
    grant_type: 'refresh_token',
  });
  const res = await fetch(client.tokenUri, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Token refresh failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return {
    ...token,
    access_token: data.access_token,
    expires_in: data.expires_in,
    scope: data.scope || token.scope,
    token_type: data.token_type || token.token_type,
    expiry_date: Date.now() + (data.expires_in || 3600) * 1000,
  };
}

function saveToken(tokenPath, token) {
  ensureDir(tokenPath);
  fs.writeFileSync(tokenPath, `${JSON.stringify(token, null, 2)}\n`, {mode: 0o600});
  fs.chmodSync(tokenPath, 0o600);
}

async function getValidToken(client, tokenPath) {
  if (!fs.existsSync(tokenPath)) {
    throw new Error(`Token file not found: ${tokenPath}\nRun with --auth first.`);
  }
  let token = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
  const needsRefresh =
    !token.access_token || !token.expiry_date || Date.now() >= token.expiry_date - 60_000;
  if (needsRefresh) {
    token = await refreshAccessToken(client, token);
    saveToken(tokenPath, token);
  }
  return token;
}

async function fetchMyChannel(accessToken) {
  const res = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
    headers: {Authorization: `Bearer ${accessToken}`},
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Failed to fetch YouTube channel (${res.status}): ${JSON.stringify(data)}`);
  }
  const ch = data.items?.[0];
  if (!ch) {
    throw new Error('No YouTube channel found for the authenticated account.');
  }
  return {id: ch.id, title: ch.snippet?.title || '(untitled)'};
}

function validateTitleGuideline(title, isShorts) {
  const errors = [];
  if (!title?.trim()) {
    return ['Title is empty.'];
  }
  const t = title.trim();
  if (isShorts) {
    if (t.startsWith('【ツール解説】')) {
      errors.push("Shorts title should omit the '【ツール解説】' prefix.");
    }
    if (!t.includes('｜')) {
      errors.push(
        "Shorts title must use full-width pipe '｜' (format: '<一言フック>｜<ツール名> #Shorts').",
      );
    }
    if (!t.endsWith(' #Shorts')) {
      errors.push("Shorts title must end with ' #Shorts'.");
    }
    if ([...t].length > 50) {
      errors.push(`Shorts title is too long (${[...t].length} chars; max 50 chars).`);
    }
  } else {
    if (t.startsWith('【ツール解説】')) {
      errors.push(
        "Landscape video title should lead with a concrete benefit instead of '【ツール解説】' (format: '<具体的なベネフィット>｜<ツール名>解説').",
      );
    }
    if (!t.includes('｜')) {
      errors.push(
        "Landscape video title must use full-width pipe '｜' (format: '<具体的なベネフィット>｜<ツール名>解説').",
      );
    }
    if (/#shorts/i.test(t)) {
      errors.push("Landscape video title must not include '#Shorts'.");
    }
    if ([...t].length > 60) {
      errors.push(`Landscape video title is too long (${[...t].length} chars; max 60 chars).`);
    }
  }
  return errors;
}

function buildMetadataFromProps(args) {
  let props = null;
  if (args.props) {
    props = JSON.parse(fs.readFileSync(args.props, 'utf8'));
  }

  let chaptersText = '';
  const candidateChapters =
    args.chapters || (args.video ? args.video.replace(/\.[^.]+$/, '.chapters.txt') : '');
  if (candidateChapters && fs.existsSync(candidateChapters)) {
    chaptersText = fs.readFileSync(candidateChapters, 'utf8').trim();
  }

  const meta = props?.meta || {};
  const headline = props?.scenes?.hook?.headline || '';

  let title = args.title;
  if (!title && meta.toolName) {
    if (args.shorts) {
      const hook = headline || meta.category || '注目ツール紹介';
      const suffix = `｜${meta.toolName} #Shorts`;
      const maxHookLen = Math.max(8, 50 - [...suffix].length);
      title = `${[...hook].slice(0, maxHookLen).join('')}${suffix}`;
    } else {
      const hook = headline || meta.category || 'ITツール紹介';
      const suffix = `｜${meta.toolName}解説`;
      const maxHookLen = Math.max(10, 60 - [...suffix].length);
      title = `${[...hook].slice(0, maxHookLen).join('')}${suffix}`;
    }
  }
  if (!title && args.video) {
    title = path.basename(args.video, path.extname(args.video)).slice(0, 100);
  }

  let description = args.description;
  if (!description) {
    const lines = [];
    if (meta.toolName) {
      const reading = meta.toolReading ? `（${meta.toolReading}）` : '';
      lines.push(`${meta.toolName}${reading}${headline ? ` — ${headline}` : ''}`);
      lines.push('');
    }
    const customLinks = Array.isArray(meta.relatedLinks)
      ? meta.relatedLinks.filter(
          (item) =>
            item &&
            typeof item.label === 'string' &&
            item.label.trim() &&
            typeof item.url === 'string' &&
            item.url.trim(),
        )
      : [];
    if (customLinks.length > 0) {
      lines.push('▼ 関連リンク');
      for (const item of customLinks) {
        lines.push(`・${item.label.trim()}: ${item.url.trim()}`);
      }
      lines.push('');
    } else if (meta.reportUrl || meta.officialSite) {
      const sameUrl = Boolean(
        meta.reportUrl && meta.officialSite && meta.reportUrl === meta.officialSite,
      );
      const isSurveyReport = Boolean(meta.reportUrl && /tool-survey-report/i.test(meta.reportUrl));
      lines.push('▼ 関連リンク');
      if (sameUrl && !isSurveyReport) {
        lines.push(`・公式ページ / 資料: ${meta.officialSite}`);
      } else {
        if (meta.reportUrl) {
          lines.push(`・${isSurveyReport ? '調査レポート' : '参考資料'}: ${meta.reportUrl}`);
        }
        if (meta.officialSite && !sameUrl) {
          lines.push(`・公式 / GitHub: ${meta.officialSite}`);
        }
      }
      lines.push('');
    }
    if (chaptersText) {
      lines.push('▼ チャプター');
      lines.push(chaptersText);
      lines.push('');
    }
    if (meta.category || meta.startingPrice) {
      const badges = [];
      if (meta.category) badges.push(`カテゴリ: ${meta.category}`);
      if (meta.isOss) badges.push('OSS');
      if (meta.startingPrice) badges.push(`料金: ${meta.startingPrice}`);
      lines.push(badges.join(' / '));
    }
    description = lines.join('\n').trim().slice(0, 5000);
  }

  let tags = [];
  if (args.tags) {
    tags = args.tags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (meta.toolName) {
    tags = [
      meta.toolName,
      meta.toolReading,
      meta.category,
      'ITツール解説',
      'AIツール',
      meta.isOss ? 'OSS' : '',
    ].filter(Boolean);
  }

  return {title, description, tags, chaptersLoaded: Boolean(chaptersText)};
}

async function uploadVideoResumable(accessToken, videoPath, snippet, status) {
  const stat = fs.statSync(videoPath);
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(stat.size),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify({snippet, status}),
    },
  );
  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(`Resumable upload init failed (${initRes.status}): ${errText}`);
  }
  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    throw new Error('Resumable upload init did not return a Location header.');
  }

  const fileBuffer = fs.readFileSync(videoPath);
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(stat.size),
    },
    body: fileBuffer,
  });
  const data = await putRes.json();
  if (!putRes.ok) {
    throw new Error(`Video upload failed (${putRes.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

async function waitForVideoProcessed(accessToken, videoId, maxWaitSec = 180) {
  const deadline = Date.now() + Math.max(10, maxWaitSec) * 1000;
  while (Date.now() < deadline) {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=status,processingDetails&id=${encodeURIComponent(videoId)}`,
      {headers: {Authorization: `Bearer ${accessToken}`}},
    );
    if (res.ok) {
      const data = await res.json();
      const item = data.items?.[0];
      const pStatus = item?.processingDetails?.processingStatus;
      const uStatus = item?.status?.uploadStatus;
      if (pStatus === 'succeeded' || uStatus === 'processed') {
        return true;
      }
      if (
        pStatus === 'failed' ||
        pStatus === 'terminated' ||
        uStatus === 'failed' ||
        uStatus === 'rejected'
      ) {
        throw new Error(
          `Video processing failed (processingStatus=${pStatus}, uploadStatus=${uStatus})`,
        );
      }
    }
    await new Promise((r) => setTimeout(r, 8000));
  }
  return false;
}

function isRateLimitError(err) {
  const msg = String(err?.message || '');
  return (
    msg.includes('(429)') ||
    msg.includes('uploadRateLimitExceeded') ||
    msg.includes('rateLimitExceeded')
  );
}

async function uploadThumbnailWithRetry(
  accessToken,
  videoId,
  thumbPath,
  maxWaitSec = 180,
  waitBeforeFirst = false,
) {
  const sizeBytes = fs.statSync(thumbPath).size;
  if (sizeBytes > 2 * 1024 * 1024) {
    throw new Error(
      `Thumbnail exceeds YouTube Data API 2 MB limit (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB): ${thumbPath}. Save as JPEG (.jpg) or smaller PNG.`,
    );
  }
  if (waitBeforeFirst) {
    console.log(
      `  Waiting for video processing before single-shot thumbnail upload (up to ${maxWaitSec}s)...`,
    );
    await waitForVideoProcessed(accessToken, videoId, maxWaitSec);
  }
  try {
    return await uploadThumbnail(accessToken, videoId, thumbPath);
  } catch (err) {
    if (isRateLimitError(err)) {
      throw new Error(
        `YouTube thumbnail daily rate limit (429) reached; aborting without retry. Please retry after 24 hours.\n  Raw: ${err.message}`,
      );
    }
    if (waitBeforeFirst) {
      throw err;
    }
    // Existing video may still be finishing processing; wait once and retry once
    console.log(
      `  Thumbnail set pending video processing (${err.message.slice(0, 120)}). Waiting up to ${maxWaitSec}s...`,
    );
    await waitForVideoProcessed(accessToken, videoId, maxWaitSec);
    return await uploadThumbnail(accessToken, videoId, thumbPath);
  }
}

function runThumbnailReview(thumbPath) {
  const scriptPath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    'review-thumbnail.py',
  );
  if (!fs.existsSync(scriptPath)) return;
  const args = [scriptPath, '--image', thumbPath];
  if (/9x16|shorts/i.test(path.basename(thumbPath))) args.push('--shorts');
  const res = spawnSync('python3', args, {encoding: 'utf8'});
  if (res.stdout?.trim()) console.log(res.stdout.trim());
  if (res.status !== 0) {
    throw new Error(
      `Thumbnail QA failed for ${thumbPath} (pass --skip-thumbnail-review to bypass only if intentional).`,
    );
  }
}

async function uploadThumbnail(accessToken, videoId, thumbPath) {
  if (!process.argv.includes('--skip-thumbnail-review')) {
    runThumbnailReview(thumbPath);
  }
  const ext = path.extname(thumbPath).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
  const buf = fs.readFileSync(thumbPath);
  const res = await fetch(
    `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': mime,
        'Content-Length': String(buf.length),
      },
      body: buf,
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Thumbnail upload failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

async function runAuth(args) {
  const client = loadClientConfig(args.clientSecret);
  let code = '';

  if (args.code) {
    code = extractCode(args.code);
  } else {
    const authUrl = buildAuthUrl(client);
    console.log(
      '\n以下の URL をブラウザで開き、対象チャンネルを選択してアクセスを許可してください:\n',
    );
    console.log(authUrl);
    console.log('');

    if (args.manual) {
      const pasted = await promptLine(
        '許可後にリダイレクトされた URL（http://127.0.0.1:8787/...）または code を貼り付けてください: ',
      );
      code = extractCode(pasted);
    } else {
      console.log(`ローカルコールバック待機中: ${REDIRECT_URI}`);
      code = await waitForLocalCallback();
    }
  }

  const token = await exchangeCodeForToken(client, code);
  saveToken(args.tokenPath, token);

  const channel = await fetchMyChannel(token.access_token);
  console.log(`\n認証成功: ${channel.title} (${channel.id})`);
  console.log(`トークン保存先: ${args.tokenPath}`);

  if (args.channelId && channel.id !== args.channelId) {
    console.warn(
      `\n[警告] 認証されたチャンネル ID (${channel.id}) が指定された --channel-id (${args.channelId}) と一致しません。\n` +
        `ブランドアカウントのチャンネルを選択して --auth を再実行してください。`,
    );
    process.exitCode = 2;
  }
}

async function runUpload(args) {
  if (!args.video) {
    throw new Error('--video <path.mp4> is required (or pass --auth to authenticate).');
  }
  if (!fs.existsSync(args.video)) {
    throw new Error(`Video file not found: ${args.video}`);
  }
  if (!['private', 'unlisted', 'public'].includes(args.privacy)) {
    throw new Error(`Invalid --privacy "${args.privacy}". Must be private, unlisted, or public.`);
  }
  normalizePublishAt(args.publishAt);
  if (!args.skipAudioReview) {
    const audioReview = reviewRenderedVideo(args.video);
    if (!audioReview.ok) {
      const details = audioReview.errors.map((e) => `  - ${e}`).join('\n');
      throw new Error(
        `Pre-upload audio/BGM review failed for ${path.basename(args.video)}:\n${details}\n(Pass --skip-audio-review only if intentional.)`,
      );
    }
    console.log(
      `[audio-review PASS] ${path.basename(args.video)} (mean=${audioReview.volume.meanDb?.toFixed(1) ?? '?'} dB, 0 unexpected BGM dropouts)`,
    );
  }

  const meta = buildMetadataFromProps(args);
  if (!args.skipTitleCheck) {
    const titleErrors = validateTitleGuideline(meta.title, args.shorts);
    if (titleErrors.length > 0) {
      throw new Error(
        `Title does not match docs/youtube-guidelines.md:\n  Title: ${meta.title}\n` +
          titleErrors.map((e) => `  - ${e}`).join('\n') +
          '\n(Pass --shorts for 9:16 Shorts, or --skip-title-check only if intentional.)',
      );
    }
    console.log(`[title-check PASS] (${args.shorts ? 'Shorts' : '16:9'}) ${meta.title}`);
  }
  const sizeMb = (fs.statSync(args.video).size / (1024 * 1024)).toFixed(2);

  if (args.dryRun) {
    console.log('=== YouTube Upload Dry Run ===');
    console.log(`Video:       ${args.video} (${sizeMb} MB)`);
    console.log(`ChannelGuard:${args.channelId || '(none)'}`);
    console.log(`Privacy:     ${args.publishAt ? 'private (scheduled)' : args.privacy}`);
    if (args.publishAt) {
      console.log(`PublishAt:   ${normalizePublishAt(args.publishAt)}`);
    }
    console.log(`Category ID: ${args.categoryId}`);
    console.log(`Language:    ${args.language}`);
    console.log(`Chapters:    ${meta.chaptersLoaded ? 'loaded' : 'none'}`);
    console.log(`Thumbnail:   ${args.thumbnail || '(none)'}`);
    console.log(`Title:       ${meta.title}`);
    console.log(`Tags:        ${meta.tags.join(', ')}`);
    console.log('--- Description ---');
    console.log(meta.description);
    return;
  }

  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title} (${channel.id})`);

  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}. Aborting upload.`,
    );
  }

  const snippet = {
    title: meta.title,
    description: meta.description,
    tags: meta.tags,
    categoryId: args.categoryId,
    defaultLanguage: args.language,
    defaultAudioLanguage: args.language,
  };
  const status = buildVideoStatus(args);

  console.log(
    `Uploading ${args.video} (${sizeMb} MB) as "${status.privacyStatus}"${
      status.publishAt ? ` scheduled for ${status.publishAt}` : ''
    }...`,
  );
  const uploaded = await uploadVideoResumable(token.access_token, args.video, snippet, status);
  const videoId = uploaded.id;
  console.log(`\nUpload complete!`);
  console.log(`  Video ID:   ${videoId}`);
  console.log(`  Watch URL:  https://youtu.be/${videoId}`);
  console.log(`  Studio URL: https://studio.youtube.com/video/${videoId}/edit`);

  if (args.thumbnail && !args.noThumbnail) {
    if (!fs.existsSync(args.thumbnail)) {
      throw new Error(`Thumbnail file not found: ${args.thumbnail}`);
    }
    // Wait for processing first so we spend only 1 thumbnails.set API call per upload (prevents 429 quota burn)
    await uploadThumbnailWithRetry(
      token.access_token,
      videoId,
      args.thumbnail,
      args.waitProcessingSec,
      true,
    );
    console.log(`  Thumbnail:  uploaded (${args.thumbnail})`);
  } else if (args.noThumbnail) {
    console.log(`  Thumbnail:  skipped (--no-thumbnail)`);
  }
}

async function runUpdate(args) {
  if (!['private', 'unlisted', 'public'].includes(args.privacy)) {
    throw new Error(`Invalid --privacy "${args.privacy}". Must be private, unlisted, or public.`);
  }
  normalizePublishAt(args.publishAt);
  const meta = buildMetadataFromProps(args);
  const metadataProvided = Boolean(args.title || args.props);
  if (!args.skipTitleCheck && metadataProvided) {
    const titleErrors = validateTitleGuideline(meta.title, args.shorts);
    if (titleErrors.length > 0) {
      throw new Error(
        `Title does not match docs/youtube-guidelines.md:\n  Title: ${meta.title}\n` +
          titleErrors.map((e) => `  - ${e}`).join('\n') +
          '\n(Pass --shorts for 9:16 Shorts, or --skip-title-check only if intentional.)',
      );
    }
    console.log(`[title-check PASS] (${args.shorts ? 'Shorts' : '16:9'}) ${meta.title}`);
  }
  if (args.dryRun) {
    console.log('=== YouTube Update Dry Run ===');
    console.log(`Video ID:    ${args.update}`);
    if (args.privacyExplicit || args.publishAt) {
      console.log(`Privacy:     ${args.publishAt ? 'private (scheduled)' : args.privacy}`);
      if (args.publishAt) {
        console.log(`PublishAt:   ${normalizePublishAt(args.publishAt)}`);
      }
    }
    console.log(`Title:       ${meta.title}`);
    console.log(`Tags:        ${meta.tags.join(', ')}`);
    console.log('--- Description ---');
    console.log(meta.description);
    return;
  }
  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }
  const updateStatus = args.privacyExplicit || Boolean(args.publishAt);
  let existingSnippet = null;
  let existingStatus = null;
  if (!args.description || !args.tags || updateStatus || !metadataProvided) {
    const getRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${encodeURIComponent(args.update)}`,
      {headers: {Authorization: `Bearer ${token.access_token}`}},
    );
    const getData = await getRes.json();
    if (!getRes.ok) {
      throw new Error(`Failed to inspect video (${getRes.status}): ${JSON.stringify(getData)}`);
    }
    existingSnippet = getData.items?.[0]?.snippet ?? null;
    existingStatus = getData.items?.[0]?.status ?? null;
    if (!existingSnippet) {
      throw new Error(`Video not found: ${args.update}`);
    }
  }
  const finalTitle = meta.title || existingSnippet?.title || '';
  const finalDescription =
    args.description || (args.props ? meta.description : existingSnippet?.description || '');
  const finalTags = args.tags || args.props ? meta.tags : existingSnippet?.tags || meta.tags || [];
  const updateBody = {
    id: args.update,
    snippet: {
      title: finalTitle,
      description: finalDescription,
      tags: finalTags,
      categoryId: existingSnippet?.categoryId || args.categoryId,
      defaultLanguage: existingSnippet?.defaultLanguage || args.language,
      defaultAudioLanguage: existingSnippet?.defaultAudioLanguage || args.language,
    },
  };
  if (updateStatus) {
    updateBody.status = buildVideoStatus(args, existingStatus);
  }
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet${updateStatus ? ',status' : ''}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updateBody),
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Video update failed (${res.status}): ${JSON.stringify(data)}`);
  }
  console.log(`Updated video ${args.update} successfully!`);
  if (updateStatus) {
    console.log(
      `  Privacy:    ${data.status?.privacyStatus ?? updateBody.status.privacyStatus}${
        data.status?.publishAt ? ` (publishAt: ${data.status.publishAt})` : ''
      }`,
    );
  }
  console.log(`  Studio URL: https://studio.youtube.com/video/${args.update}/edit`);
  if (args.thumbnail && !args.noThumbnail) {
    if (!fs.existsSync(args.thumbnail)) {
      throw new Error(`Thumbnail file not found: ${args.thumbnail}`);
    }
    await uploadThumbnailWithRetry(
      token.access_token,
      args.update,
      args.thumbnail,
      args.waitProcessingSec,
      false,
    );
    console.log(`  Thumbnail:  uploaded (${args.thumbnail})`);
  }
}

async function runSetThumbnail(args) {
  if (!args.thumbnail) {
    throw new Error('--thumbnail <img.png|jpg> is required with --set-thumbnail <videoId>.');
  }
  if (!fs.existsSync(args.thumbnail)) {
    throw new Error(`Thumbnail file not found: ${args.thumbnail}`);
  }
  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title} (${channel.id})`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }
  await uploadThumbnailWithRetry(
    token.access_token,
    args.setThumbnail,
    args.thumbnail,
    args.waitProcessingSec,
  );
  console.log(`Thumbnail updated for video ${args.setThumbnail}: ${args.thumbnail}`);
  console.log(`  Studio URL: https://studio.youtube.com/video/${args.setThumbnail}/edit`);
}

async function runAddToPlaylist(args) {
  const videoId = args.addToPlaylist.trim();
  if (!videoId) {
    throw new Error('--add-to-playlist <videoId> is required.');
  }
  const playlistId = resolveTargetPlaylistId(args);

  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title} (${channel.id})`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }

  const videoRes = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=status,snippet&id=${encodeURIComponent(videoId)}`,
    {headers: {Authorization: `Bearer ${token.access_token}`}},
  );
  const videoData = await videoRes.json();
  if (!videoRes.ok) {
    throw new Error(`Failed to inspect video (${videoRes.status}): ${JSON.stringify(videoData)}`);
  }
  const video = videoData.items?.[0];
  if (!video) {
    throw new Error(`Video not found: ${videoId}`);
  }
  const privacy = video.status?.privacyStatus;
  if (privacy !== 'public') {
    if (!args.allowNonPublic) {
      throw new Error(
        `Refusing to add non-public video (${videoId}, privacy="${privacy}") to playlist. Publish it first in YouTube Studio, or pass --allow-non-public for scheduled/private videos on your own channel.`,
      );
    }
    if (video.snippet?.channelId !== channel.id) {
      throw new Error(
        `Refusing to add non-public video (${videoId}) that does not belong to the authenticated channel.`,
      );
    }
    console.log(
      `Adding non-public video (${videoId}, privacy="${privacy}") to playlist (--allow-non-public).`,
    );
  }

  const existingRes = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${encodeURIComponent(playlistId)}&videoId=${encodeURIComponent(videoId)}&maxResults=1`,
    {headers: {Authorization: `Bearer ${token.access_token}`}},
  );
  const existingData = await existingRes.json();
  if (!existingRes.ok) {
    throw new Error(
      `Failed to check playlist items (${existingRes.status}): ${JSON.stringify(existingData)}`,
    );
  }
  if ((existingData.items || []).length > 0) {
    console.log(
      `Video ${videoId} ("${video.snippet?.title ?? ''}") is already in playlist ${playlistId}.`,
    );
    return;
  }

  const addRes = await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      snippet: {
        playlistId,
        position: 0,
        resourceId: {kind: 'youtube#video', videoId},
      },
    }),
  });
  const addData = await addRes.json();
  if (!addRes.ok) {
    throw new Error(
      `Failed to add video to playlist (${addRes.status}): ${JSON.stringify(addData)}`,
    );
  }
  console.log(
    `Added video ${videoId} ("${video.snippet?.title ?? ''}") to playlist ${playlistId}!`,
  );
  console.log(`  Playlist URL: https://www.youtube.com/playlist?list=${playlistId}`);
}

async function runPrunePlaylists(args) {
  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title}`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }

  const targets = getAllPlaylistTargets(args);

  let totalRemoved = 0;
  for (const pl of targets) {
    console.log(`\n=== ${pl.label}: ${pl.id} ===`);
    const items = [];
    let pageToken = '';
    do {
      const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
      url.searchParams.set('part', 'snippet,status');
      url.searchParams.set('playlistId', pl.id);
      url.searchParams.set('maxResults', '50');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const res = await fetch(url, {headers: {Authorization: `Bearer ${token.access_token}`}});
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          `Failed to list playlist ${pl.id} (${res.status}): ${JSON.stringify(data)}`,
        );
      }
      items.push(...(data.items || []));
      pageToken = data.nextPageToken || '';
    } while (pageToken);

    // Cross-check with videos.list to confirm deleted / unavailable videos
    const videoIds = [
      ...new Set(items.map((it) => it.snippet?.resourceId?.videoId).filter(Boolean)),
    ];
    const existingVideos = new Map();
    for (let i = 0; i < videoIds.length; i += 50) {
      const batch = videoIds.slice(i, i + 50);
      const vUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
      vUrl.searchParams.set('part', 'status,snippet');
      vUrl.searchParams.set('id', batch.join(','));
      const vRes = await fetch(vUrl, {headers: {Authorization: `Bearer ${token.access_token}`}});
      const vData = await vRes.json();
      if (!vRes.ok) {
        throw new Error(`Failed to inspect videos (${vRes.status}): ${JSON.stringify(vData)}`);
      }
      for (const v of vData.items || []) {
        existingVideos.set(v.id, v);
      }
    }

    const seenVideoIds = new Set();
    let idx = 0;
    for (const item of items) {
      idx += 1;
      const vid = item.snippet?.resourceId?.videoId || '';
      const title = item.snippet?.title || '';
      const plPrivacy = item.status?.privacyStatus || '';
      const liveVideo = existingVideos.get(vid);
      const isDeleted =
        !liveVideo || plPrivacy === 'privacyStatusUnspecified' || title === 'Deleted video';
      const isDuplicate = !isDeleted && seenVideoIds.has(vid);
      if (vid) seenVideoIds.add(vid);

      const tag = isDeleted
        ? 'DELETED'
        : isDuplicate
          ? 'DUPLICATE'
          : (liveVideo.status?.privacyStatus || plPrivacy).toUpperCase();
      console.log(`  [${idx}] [${tag}] videoId=${vid} | title=${title}`);

      if (isDeleted || isDuplicate) {
        if (args.dryRun) {
          console.log(`       -> (dry-run) would remove playlistItem ${item.id}`);
        } else {
          const delUrl = `https://www.googleapis.com/youtube/v3/playlistItems?id=${encodeURIComponent(item.id)}`;
          const delRes = await fetch(delUrl, {
            method: 'DELETE',
            headers: {Authorization: `Bearer ${token.access_token}`},
          });
          if (!delRes.ok) {
            const errTxt = await delRes.text();
            throw new Error(
              `Failed to delete playlistItem ${item.id} (${delRes.status}): ${errTxt}`,
            );
          }
          totalRemoved += 1;
          console.log(`       -> REMOVED playlistItem ${item.id}`);
        }
      }
    }
  }
  if (args.dryRun) {
    console.log('\nDry run complete (no playlist items were removed).');
  } else {
    console.log(`\nPrune complete: removed ${totalRemoved} item(s).`);
  }
}

async function runMovePlaylistItem(args) {
  const videoId = args.movePlaylistItem.trim();
  if (!videoId || !Number.isInteger(args.position) || args.position < 0) {
    throw new Error(
      '--move-playlist-item <videoId> and non-negative integer --position <idx> are required.',
    );
  }
  const playlistId = resolveTargetPlaylistId(args);

  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title}`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }

  const listUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
  listUrl.searchParams.set('part', 'snippet');
  listUrl.searchParams.set('playlistId', playlistId);
  listUrl.searchParams.set('videoId', videoId);
  listUrl.searchParams.set('maxResults', '1');
  const listRes = await fetch(listUrl, {headers: {Authorization: `Bearer ${token.access_token}`}});
  const listData = await listRes.json();
  if (!listRes.ok) {
    throw new Error(
      `Failed to find playlist item (${listRes.status}): ${JSON.stringify(listData)}`,
    );
  }
  const item = listData.items?.[0];
  if (!item) {
    throw new Error(`Video ${videoId} not found in playlist ${playlistId}.`);
  }

  const updRes = await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: item.id,
      snippet: {
        playlistId,
        position: args.position,
        resourceId: {kind: 'youtube#video', videoId},
      },
    }),
  });
  const updData = await updRes.json();
  if (!updRes.ok) {
    throw new Error(`Failed to move playlist item (${updRes.status}): ${JSON.stringify(updData)}`);
  }
  console.log(
    `Moved video ${videoId} ("${item.snippet?.title ?? ''}") to position ${args.position} in playlist ${playlistId}!`,
  );
}

async function runSortPlaylists(args) {
  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title}`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }

  const targets = getAllPlaylistTargets(args);

  for (const pl of targets) {
    console.log(`\n=== Sorting ${pl.label}: ${pl.id} (newest first) ===`);
    const items = [];
    let pageToken = '';
    do {
      const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
      url.searchParams.set('part', 'snippet,contentDetails');
      url.searchParams.set('playlistId', pl.id);
      url.searchParams.set('maxResults', '50');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const res = await fetch(url, {headers: {Authorization: `Bearer ${token.access_token}`}});
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          `Failed to list playlist ${pl.id} (${res.status}): ${JSON.stringify(data)}`,
        );
      }
      items.push(...(data.items || []));
      pageToken = data.nextPageToken || '';
    } while (pageToken);

    const sorted = [...items].sort((a, b) => {
      const da = Date.parse(a.contentDetails?.videoPublishedAt || a.snippet?.publishedAt || 0);
      const db = Date.parse(b.contentDetails?.videoPublishedAt || b.snippet?.publishedAt || 0);
      return db - da;
    });

    // Move items into exact descending publish order (0, 1, 2, ...)
    const currentOrder = items.map((it) => it.id);
    let moved = 0;
    for (let targetPos = 0; targetPos < sorted.length; targetPos++) {
      const item = sorted[targetPos];
      const curPos = currentOrder.indexOf(item.id);
      if (curPos === targetPos) continue;
      const videoId = item.snippet?.resourceId?.videoId;
      if (args.dryRun) {
        console.log(
          `  [dry-run] pos ${curPos} -> ${targetPos}: ${videoId} (${item.snippet?.title})`,
        );
      } else {
        const updRes = await fetch(
          'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet',
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              id: item.id,
              snippet: {
                playlistId: pl.id,
                position: targetPos,
                resourceId: {kind: 'youtube#video', videoId},
              },
            }),
          },
        );
        const updData = await updRes.json();
        if (!updRes.ok) {
          throw new Error(
            `Failed to move ${videoId} to ${targetPos} (${updRes.status}): ${JSON.stringify(updData)}`,
          );
        }
        console.log(`  Moved pos ${curPos} -> ${targetPos}: ${videoId} (${item.snippet?.title})`);
      }
      currentOrder.splice(curPos, 1);
      currentOrder.splice(targetPos, 0, item.id);
      moved++;
    }
    console.log(`Done ${pl.label}: ${moved} move(s), ${sorted.length} total items.`);
  }
}

async function runCreatePlaylist(args) {
  const title = args.createPlaylist.trim();
  if (!title) {
    throw new Error('--create-playlist <title> is required.');
  }
  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title} (${channel.id})`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }
  const privacyStatus =
    args.privacy === 'unlisted' || args.privacy === 'private' ? args.privacy : 'public';
  const res = await fetch('https://www.googleapis.com/youtube/v3/playlists?part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      snippet: {
        title,
        description: args.description || '',
        defaultLanguage: args.language || 'ja',
      },
      status: {privacyStatus},
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Failed to create playlist (${res.status}): ${JSON.stringify(data)}`);
  }
  console.log(`Created playlist: ${data.id} ("${data.snippet?.title}")`);
  console.log(`  Playlist URL: https://www.youtube.com/playlist?list=${data.id}`);
}

async function runListPlaylists(args) {
  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title} (${channel.id})`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }
  let pageToken = '';
  do {
    const url = new URL('https://www.googleapis.com/youtube/v3/playlists');
    url.searchParams.set('part', 'snippet,status,contentDetails');
    url.searchParams.set('mine', 'true');
    url.searchParams.set('maxResults', '50');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const res = await fetch(url, {headers: {Authorization: `Bearer ${token.access_token}`}});
    const data = await res.json();
    if (!res.ok) {
      throw new Error(`Failed to list playlists (${res.status}): ${JSON.stringify(data)}`);
    }
    for (const item of data.items || []) {
      console.log(
        `${item.id}\t${item.status?.privacyStatus ?? ''}\t${item.contentDetails?.itemCount ?? ''}\t${item.snippet?.title ?? ''}`,
      );
    }
    pageToken = data.nextPageToken || '';
  } while (pageToken);
}

async function runRemoveFromPlaylist(args) {
  const videoId = args.removeFromPlaylist.trim();
  if (!videoId) {
    throw new Error('--remove-from-playlist <videoId> is required.');
  }
  const playlistId = resolveTargetPlaylistId(args);
  const client = loadClientConfig(args.clientSecret);
  const token = await getValidToken(client, args.tokenPath);
  const channel = await fetchMyChannel(token.access_token);
  console.log(`Authenticated channel: ${channel.title} (${channel.id})`);
  if (args.channelId && channel.id !== args.channelId) {
    throw new Error(
      `Channel ID mismatch! Authenticated=${channel.id}, Expected=${args.channelId}.`,
    );
  }
  const listUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
  listUrl.searchParams.set('part', 'snippet');
  listUrl.searchParams.set('playlistId', playlistId);
  listUrl.searchParams.set('videoId', videoId);
  listUrl.searchParams.set('maxResults', '50');
  const listRes = await fetch(listUrl, {headers: {Authorization: `Bearer ${token.access_token}`}});
  const listData = await listRes.json();
  if (!listRes.ok) {
    throw new Error(
      `Failed to find playlist item (${listRes.status}): ${JSON.stringify(listData)}`,
    );
  }
  const items = listData.items || [];
  if (items.length === 0) {
    console.log(`Video ${videoId} is not in playlist ${playlistId}.`);
    return;
  }
  for (const item of items) {
    const delRes = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?id=${encodeURIComponent(item.id)}`,
      {method: 'DELETE', headers: {Authorization: `Bearer ${token.access_token}`}},
    );
    if (!delRes.ok) {
      const errTxt = await delRes.text();
      throw new Error(`Failed to delete playlistItem ${item.id} (${delRes.status}): ${errTxt}`);
    }
    console.log(
      `Removed video ${videoId} ("${item.snippet?.title ?? ''}") from playlist ${playlistId}!`,
    );
  }
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.auth) {
    await runAuth(args);
  } else if (args.listPlaylists) {
    await runListPlaylists(args);
  } else if (args.createPlaylist) {
    await runCreatePlaylist(args);
  } else if (args.addToPlaylist) {
    await runAddToPlaylist(args);
  } else if (args.removeFromPlaylist) {
    await runRemoveFromPlaylist(args);
  } else if (args.prunePlaylists) {
    await runPrunePlaylists(args);
  } else if (args.sortPlaylists) {
    await runSortPlaylists(args);
  } else if (args.movePlaylistItem) {
    await runMovePlaylistItem(args);
  } else if (args.setThumbnail) {
    await runSetThumbnail(args);
  } else if (args.update) {
    await runUpdate(args);
  } else {
    await runUpload(args);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
