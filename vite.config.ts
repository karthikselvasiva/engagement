import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface DriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

interface DriveProxyChapter {
  id: string;
  title: string;
  files: DriveApiFile[];
}

class DriveUpstreamError extends Error {
  status: number;
  requiresOAuth: boolean;

  constructor(message: string, status: number, requiresOAuth = false) {
    super(message);
    this.status = status;
    this.requiresOAuth = requiresOAuth;
  }
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function sanitizeErrorMessage(msg: string, apiKey: string): string {
  if (!apiKey) return msg;
  return msg.split(apiKey).join('[REDACTED]');
}

async function listDriveFilesV3(
  folderId: string,
  apiKey: string
): Promise<DriveApiFile[]> {
  const allFiles: DriveApiFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false and (mimeType contains 'image/' or mimeType = 'application/vnd.google-apps.folder')`,
      fields:
        'nextPageToken, files(id, name, mimeType, thumbnailLink, imageMediaMetadata(width, height))',
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
      key: apiKey,
    });

    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const endpoint = `https://www.googleapis.com/drive/v3/files?${params.toString()}`;
    const response = await fetch(endpoint);

    if (!response.ok) {
      let detail = `Google Drive API returned HTTP ${response.status}.`;
      let reason = '';
      try {
        const errJson = (await response.json()) as {
          error?: {
            message?: string;
            errors?: Array<{ reason?: string; message?: string }>;
          };
        };
        if (errJson?.error?.message) {
          detail = errJson.error.message;
        }
        reason = errJson?.error?.errors?.[0]?.reason || '';
      } catch {
        // Ignore JSON parse failures
      }

      const requiresOAuth =
        response.status === 401 ||
        reason === 'authError' ||
        reason === 'insufficientPermissions' ||
        reason === 'forbidden';

      throw new DriveUpstreamError(
        sanitizeErrorMessage(detail, apiKey),
        response.status,
        requiresOAuth
      );
    }

    const data = (await response.json()) as {
      files?: DriveApiFile[];
      nextPageToken?: string;
    };

    if (Array.isArray(data.files)) {
      allFiles.push(...data.files);
    }

    pageToken = data.nextPageToken;
  } while (pageToken);

  return allFiles;
}

function attachDriveProxy(
  middlewares: {
    use: (
      route: string,
      handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
    ) => void;
  },
  serverApiKey: string
) {
  const handler = async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const folderId = urlObj.searchParams.get('folderId')?.trim();

      if (!folderId || !/^[a-zA-Z0-9_-]{10,}$/.test(folderId)) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Invalid Google Drive folder ID.' }));
        return;
      }

      if (!serverApiKey) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error:
              'Server Google Drive API key is not configured. Set GOOGLE_DRIVE_API_KEY in .env.local or provide a key in Settings.',
          })
        );
        return;
      }

      const rootItems = await listDriveFilesV3(folderId, serverApiKey);

      const subFolders = rootItems
        .filter((f) => f.mimeType === 'application/vnd.google-apps.folder')
        .sort((a, b) => naturalCompare(a.name, b.name));

      const rootImages = rootItems
        .filter((f) => f.mimeType.startsWith('image/'))
        .sort((a, b) => naturalCompare(a.name, b.name));

      const chapters: DriveProxyChapter[] = [];
      let hasCategorizedFolders = false;

      if (subFolders.length > 0) {
        for (const folder of subFolders) {
          const subItems = await listDriveFilesV3(folder.id, serverApiKey);
          const subImages = subItems
            .filter((f) => f.mimeType.startsWith('image/'))
            .sort((a, b) => naturalCompare(a.name, b.name));

          if (subImages.length > 0) {
            hasCategorizedFolders = true;
            chapters.push({
              id: folder.id,
              title: folder.name,
              files: subImages,
            });
          }
        }
      }

      const files = hasCategorizedFolders
        ? [...chapters.flatMap((c) => c.files), ...rootImages]
        : rootImages;

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.end(
        JSON.stringify({
          source: 'api-v3-server',
          hasCategorizedFolders,
          chapters: hasCategorizedFolders
            ? [
                ...chapters,
                ...(rootImages.length > 0
                  ? [{ id: 'root', title: 'Engagement Highlights', files: rootImages }]
                  : []),
              ]
            : [],
          files,
        })
      );
    } catch (error) {
      if (error instanceof DriveUpstreamError) {
        res.statusCode = error.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: error.message,
            requiresOAuth: error.requiresOAuth,
          })
        );
        return;
      }

      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error:
            error instanceof Error
              ? sanitizeErrorMessage(error.message, serverApiKey)
              : 'Failed to query Google Drive API v3.',
        })
      );
    }
  };

  middlewares.use('/api/drive/photos', handler);
  middlewares.use('/api/drive-folder', handler);

  middlewares.use('/api/drive/image', async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const id = urlObj.searchParams.get('id')?.trim();
      if (!id || !/^[a-zA-Z0-9_-]{10,}$/.test(id)) {
        res.statusCode = 400;
        res.end('Invalid file id');
        return;
      }
      const upstream = await fetch(
        `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w2000`
      );
      if (!upstream.ok) {
        res.statusCode = upstream.status;
        res.end('Unable to fetch image');
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      const arrayBuffer = await upstream.arrayBuffer();
      res.statusCode = 200;
      res.setHeader('Content-Type', contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.end(Buffer.from(arrayBuffer));
    } catch {
      res.statusCode = 500;
      res.end('Image proxy error');
    }
  });
}

function googleDriveApiProxyPlugin(serverApiKey: string): Plugin {
  return {
    name: 'google-drive-api-v3-proxy',
    configureServer(server) {
      attachDriveProxy(server.middlewares, serverApiKey);
    },
    configurePreviewServer(server) {
      attachDriveProxy(server.middlewares, serverApiKey);
    },
  };
}

function localMusicPlaylistPlugin(): Plugin {
  const virtualId = 'virtual:local-music';
  const resolvedVirtualId = '\0' + virtualId;
  const audioExtRe = /\.(mp3|m4a|wav|ogg|aac|flac)$/i;

  function scanMusicFolder() {
    const musicDir = path.resolve(process.cwd(), 'public', 'music');
    if (!fs.existsSync(musicDir)) return [];

    const files = fs
      .readdirSync(musicDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && audioExtRe.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => naturalCompare(a, b));

    return files.map((fileName) => {
      const title = fileName.replace(audioExtRe, '').replace(/[-_]+/g, ' ').trim();
      return {
        title: title || fileName,
        fileName,
        url: `/music/${encodeURIComponent(fileName)}`,
      };
    });
  }

  return {
    name: 'local-music-playlist',
    resolveId(id) {
      if (id === virtualId) return resolvedVirtualId;
    },
    load(id) {
      if (id === resolvedVirtualId) {
        const tracks = scanMusicFolder();
        return `export const LOCAL_MUSIC_PLAYLIST = ${JSON.stringify(tracks)};`;
      }
    },
    configureServer(server) {
      const musicDir = path.resolve(process.cwd(), 'public', 'music');
      if (!fs.existsSync(musicDir)) return;

      let reloadTimer: NodeJS.Timeout | null = null;
      try {
        const watcher = fs.watch(musicDir, { persistent: false }, () => {
          if (reloadTimer) clearTimeout(reloadTimer);
          reloadTimer = setTimeout(() => {
            const mod = server.moduleGraph.getModuleById(resolvedVirtualId);
            if (mod) {
              server.moduleGraph.invalidateModule(mod);
            }
            server.ws.send({ type: 'full-reload' });
          }, 450);
        });
        watcher.on('error', () => {
          // Ignore transient EBUSY / file-copy locks on Windows
        });
      } catch {
        // Ignore watcher initialization errors
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const serverApiKey =
    env.GOOGLE_DRIVE_API_KEY || process.env.GOOGLE_DRIVE_API_KEY || '';

  return {
    server: {
      watch: {
        ignored: ['**/public/music/**'],
      },
    },
    plugins: [
      react(),
      googleDriveApiProxyPlugin(serverApiKey),
      localMusicPlaylistPlugin(),
    ],
  };
});
