import { ROMANTIC_CHAPTERS } from '../config/slideshowConfig';
import type {
  ChapterSlice,
  DriveLoadResult,
  DrivePhoto,
} from '../types/slideshow';

export class DriveApiError extends Error {
  requiresOAuth: boolean;
  status?: number;

  constructor(message: string, options?: { requiresOAuth?: boolean; status?: number }) {
    super(message);
    this.name = 'DriveApiError';
    this.requiresOAuth = Boolean(options?.requiresOAuth);
    this.status = options?.status;
  }
}

export function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Handle "1VR9QtyLx0zJvb_MxF8jE4Heb-boLVvVv?usp=sharing" or raw ID
  const rawWithQuery = trimmed.match(/^([a-zA-Z0-9_-]{15,})(\?.*)?$/);
  if (rawWithQuery?.[1]) {
    return rawWithQuery[1];
  }

  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch?.[1]) {
    return folderMatch[1];
  }

  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch?.[1]) {
    return idParamMatch[1];
  }

  return null;
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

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

function buildPhotoFromApiFile(
  file: DriveApiFile,
  chapterTitle?: string
): DrivePhoto {
  const apiThumb = file.thumbnailLink?.trim();
  const hiResFromApiThumb = apiThumb
    ? apiThumb.replace(/=s\d+$/, '=w2400')
    : undefined;
  const medResFromApiThumb = apiThumb
    ? apiThumb.replace(/=s\d+$/, '=s1600')
    : undefined;

  const candidateUrls = [
    hiResFromApiThumb,
    `https://lh3.googleusercontent.com/d/${file.id}=w2400`,
    `https://drive.google.com/thumbnail?id=${file.id}&sz=w2000`,
    medResFromApiThumb,
    apiThumb,
  ].filter((u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx);

  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    width: file.imageMediaMetadata?.width,
    height: file.imageMediaMetadata?.height,
    chapterTitle,
    primaryUrl: candidateUrls[0],
    fallbackUrls: candidateUrls.slice(1),
  };
}

function buildContinuousChapters(totalPhotos: number): ChapterSlice[] {
  if (totalPhotos === 0) return [];

  const activeCount = Math.min(ROMANTIC_CHAPTERS.length, totalPhotos);
  const slices: ChapterSlice[] = [];
  let cursor = 0;

  for (let i = 0; i < activeCount; i++) {
    const remainingPhotos = totalPhotos - cursor;
    const remainingChapters = activeCount - i;
    const sliceLen = Math.ceil(remainingPhotos / remainingChapters);
    const startIndex = cursor;
    const endIndex = Math.min(totalPhotos - 1, cursor + sliceLen - 1);

    if (endIndex >= startIndex) {
      slices.push({
        chapter: ROMANTIC_CHAPTERS[i],
        startIndex,
        endIndex,
        count: endIndex - startIndex + 1,
      });
    }
    cursor = endIndex + 1;
  }

  return slices;
}

async function listDriveApiChildrenClient(
  folderId: string,
  apiKey: string,
  oauthToken: string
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
    });

    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    if (apiKey.trim()) {
      params.set('key', apiKey.trim());
    }

    const headers: Record<string, string> = {};
    if (oauthToken.trim()) {
      headers.Authorization = `Bearer ${oauthToken.trim()}`;
    }

    const url = `https://www.googleapis.com/drive/v3/files?${params.toString()}`;
    const response = await fetch(url, { headers });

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
        // Ignore JSON parse error
      }

      const requiresOAuth =
        response.status === 401 ||
        reason === 'authError' ||
        reason === 'insufficientPermissions' ||
        reason === 'forbidden';

      throw new DriveApiError(detail, {
        requiresOAuth,
        status: response.status,
      });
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

async function loadViaClientDriveApi(
  folderId: string,
  apiKey: string,
  oauthToken: string
): Promise<DriveLoadResult> {
  const rootItems = await listDriveApiChildrenClient(folderId, apiKey, oauthToken);

  const folders = rootItems
    .filter((f) => f.mimeType === 'application/vnd.google-apps.folder')
    .sort((a, b) => naturalCompare(a.name, b.name));

  const rootImages = rootItems
    .filter((f) => f.mimeType.startsWith('image/'))
    .sort((a, b) => naturalCompare(a.name, b.name));

  if (folders.length > 0) {
    const photos: DrivePhoto[] = [];
    const chapters: ChapterSlice[] = [];

    for (const folder of folders) {
      const subItems = await listDriveApiChildrenClient(
        folder.id,
        apiKey,
        oauthToken
      );
      const subImages = subItems
        .filter((f) => f.mimeType.startsWith('image/'))
        .sort((a, b) => naturalCompare(a.name, b.name));

      if (subImages.length === 0) continue;

      const startIndex = photos.length;
      for (const img of subImages) {
        photos.push(buildPhotoFromApiFile(img, folder.name));
      }
      const templateChapter = ROMANTIC_CHAPTERS[chapters.length];
      chapters.push({
        chapter: {
          id: `drive-folder-${folder.id}`,
          title: folder.name,
          subtitle:
            templateChapter?.subtitle ||
            'Cherished engagement memories captured forever',
        },
        startIndex,
        endIndex: photos.length - 1,
        count: subImages.length,
      });
    }

    if (rootImages.length > 0) {
      const startIndex = photos.length;
      for (const img of rootImages) {
        photos.push(buildPhotoFromApiFile(img, 'Engagement Highlights'));
      }
      chapters.push({
        chapter: {
          id: 'root-highlights',
          title:
            chapters.length === 0
              ? ROMANTIC_CHAPTERS[0].title
              : 'Additional Engagement Moments',
          subtitle: 'Every smile, every blessing, every frame',
        },
        startIndex,
        endIndex: photos.length - 1,
        count: rootImages.length,
      });
    }

    if (photos.length > 0) {
      return {
        photos,
        source: 'api-v3-client',
        folderTitle: 'Google Drive API v3',
        hasCategorizedFolders: true,
        chapters,
      };
    }
  }

  const photos = rootImages.map((img) => buildPhotoFromApiFile(img));
  if (photos.length === 0) {
    throw new DriveApiError(
      'No image files were found in this Google Drive folder.'
    );
  }

  return {
    photos,
    source: 'api-v3-client',
    folderTitle: 'Google Drive API v3',
    hasCategorizedFolders: false,
    chapters: buildContinuousChapters(photos.length),
  };
}

interface ServerDriveResponse {
  source: 'api-v3-server';
  hasCategorizedFolders: boolean;
  chapters: Array<{ id: string; title: string; files: DriveApiFile[] }>;
  files: DriveApiFile[];
  error?: string;
  requiresOAuth?: boolean;
}

async function loadViaServerDriveProxy(folderId: string): Promise<DriveLoadResult> {
  const response = await fetch(
    `/api/drive/photos?folderId=${encodeURIComponent(folderId)}`
  );

  let data: ServerDriveResponse | null = null;
  try {
    data = (await response.json()) as ServerDriveResponse;
  } catch {
    throw new DriveApiError(
      `Failed to parse server response (HTTP ${response.status}).`,
      { status: response.status }
    );
  }

  if (!response.ok) {
    throw new DriveApiError(
      data?.error || `Google Drive request failed (HTTP ${response.status}).`,
      {
        requiresOAuth: Boolean(data?.requiresOAuth),
        status: response.status,
      }
    );
  }

  if (data.hasCategorizedFolders && data.chapters.length > 0) {
    const photos: DrivePhoto[] = [];
    const chapters: ChapterSlice[] = [];

    for (const ch of data.chapters) {
      if (ch.files.length === 0) continue;
      const startIndex = photos.length;
      for (const file of ch.files) {
        photos.push(buildPhotoFromApiFile(file, ch.title));
      }
      const templateChapter = ROMANTIC_CHAPTERS[chapters.length];
      chapters.push({
        chapter: {
          id: `drive-folder-${ch.id}`,
          title: ch.title,
          subtitle:
            templateChapter?.subtitle ||
            'Cherished engagement memories captured forever',
        },
        startIndex,
        endIndex: photos.length - 1,
        count: ch.files.length,
      });
    }

    if (photos.length > 0) {
      return {
        photos,
        source: 'api-v3-server',
        folderTitle: 'Google Drive API v3',
        hasCategorizedFolders: true,
        chapters,
      };
    }
  }

  const photos = (data.files || [])
    .filter((f) => f.mimeType.startsWith('image/'))
    .sort((a, b) => naturalCompare(a.name, b.name))
    .map((f) => buildPhotoFromApiFile(f));

  if (photos.length === 0) {
    throw new DriveApiError(
      'No image files were found in this Google Drive folder.'
    );
  }

  return {
    photos,
    source: 'api-v3-server',
    folderTitle: 'Google Drive API v3',
    hasCategorizedFolders: false,
    chapters: buildContinuousChapters(photos.length),
  };
}

export async function loadDrivePhotos(options: {
  folderUrl: string;
  apiKey?: string;
  oauthToken?: string;
}): Promise<DriveLoadResult> {
  const folderId = extractDriveFolderId(options.folderUrl);
  if (!folderId) {
    throw new DriveApiError(
      'Invalid Google Drive folder link or ID. Please provide a valid folder URL or ID.'
    );
  }

  const apiKey = options.apiKey?.trim() || '';
  const oauthToken = options.oauthToken?.trim() || '';

  // If the user explicitly entered an API key or OAuth token in Settings, query Drive v3 directly
  if (apiKey || oauthToken) {
    return await loadViaClientDriveApi(folderId, apiKey, oauthToken);
  }

  // Default secure path: server middleware uses GOOGLE_DRIVE_API_KEY from .env.local
  return await loadViaServerDriveProxy(folderId);
}
