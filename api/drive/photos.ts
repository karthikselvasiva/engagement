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
            errors?: Array<{ reason?: string }>;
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

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim() || '';

  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const folderId = urlObj.searchParams.get('folderId')?.trim();

    if (!folderId || !/^[a-zA-Z0-9_-]{10,}$/.test(folderId)) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Invalid Google Drive folder ID.' }));
      return;
    }

    if (!apiKey) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error:
            'Server Google Drive API key is not configured. Set GOOGLE_DRIVE_API_KEY in Vercel Environment Variables or .env.local.',
        })
      );
      return;
    }

    const rootItems = await listDriveFilesV3(folderId, apiKey);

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
        const subItems = await listDriveFilesV3(folder.id, apiKey);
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
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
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
            ? sanitizeErrorMessage(error.message, apiKey)
            : 'Failed to query Google Drive API v3.',
      })
    );
  }
}
