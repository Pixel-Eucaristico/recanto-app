import type { IStorageService } from './IStorageService';

export interface R2StorageClientAdapter {
  putObject(params: {
    Bucket: string;
    Key: string;
    Body: Buffer;
    ContentType: string;
  }): Promise<void>;
  deleteObject(params: { Bucket: string; Key: string }): Promise<void>;
  listObjects(params: {
    Bucket: string;
    Prefix: string;
  }): Promise<{ Contents?: Array<{ Key?: string }> }>;
}

export interface R2StorageConfig {
  bucketName: string;
  publicUrl: string;
}

export function sanitizeR2Config(env: NodeJS.ProcessEnv = process.env): {
  bucketName: string;
  publicUrl: string;
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
} {
  const bucketName = (env.R2_BUCKET_NAME || '').replace(/"/g, '').trim();
  const rawUrl = (env.NEXT_PUBLIC_R2_PUBLIC_URL || '').replace(/"/g, '').trim();
  const publicUrl = rawUrl.endsWith('/') ? rawUrl.slice(0, -1) : rawUrl;
  const accountId = (env.R2_ACCOUNT_ID || '').replace(/"/g, '').trim();
  const accessKeyId = (env.R2_ACCESS_KEY_ID || '').replace(/"/g, '').trim();
  const secretAccessKey = (env.R2_SECRET_ACCESS_KEY || '').replace(/"/g, '').trim();
  return { bucketName, publicUrl, accountId, accessKeyId, secretAccessKey };
}

export function buildR2FileKey(
  originalName: string,
  type: string = 'uploads',
  origin: string = 'cms',
  customFileName?: string,
  now: Date = new Date(),
  timestamp: number = now.getTime(),
): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  const safeName = originalName || 'unnamed_file';
  const extension = safeName.split('.').pop()?.toLowerCase() || '';
  const nameWithoutExt = safeName
    .split('.')
    .slice(0, -1)
    .join('_')
    .replace(/[^a-z0-9]/gi, '_')
    .toLowerCase();

  const sanitizedName = `${nameWithoutExt}.${extension}`;

  const cleanType = type.startsWith(`${origin}/`) ? type.replace(`${origin}/`, '') : type;
  const hasDateStructure = /\/\d{4}\//.test(cleanType);
  const folderPath = hasDateStructure
    ? `${origin}/${cleanType}`
    : `${origin}/${cleanType}/${year}/${month}/${day}`;

  return customFileName
    ? `${folderPath}/${customFileName}`
    : `${folderPath}/${timestamp}-${sanitizedName}`;
}

export class R2StorageServiceCore implements IStorageService {
  constructor(
    private readonly client: R2StorageClientAdapter,
    private readonly config: R2StorageConfig,
    private readonly now: () => Date = () => new Date(),
    private readonly timestamp: () => number = () => Date.now(),
  ) {}

  async uploadFile(
    file: File | (Buffer & { name?: string; type?: string }),
    type: string = 'uploads',
    origin: string = 'cms',
    customFileName?: string,
  ): Promise<string> {
    const fileName = buildR2FileKey(
      file.name || 'unnamed_file',
      type,
      origin,
      customFileName,
      this.now(),
      this.timestamp(),
    );

    let body: Buffer;
    if (typeof File !== 'undefined' && file instanceof File) {
      const arrayBuffer = await file.arrayBuffer();
      body = Buffer.from(arrayBuffer);
    } else {
      body = file as Buffer;
    }

    await this.client.putObject({
      Bucket: this.config.bucketName,
      Key: fileName,
      Body: body,
      ContentType: file.type || 'application/octet-stream',
    });

    return `${this.config.publicUrl}/${fileName}`;
  }

  async deleteFile(url: string): Promise<void> {
    const key = url.replace(`${this.config.publicUrl}/`, '');

    if (key.startsWith('http')) {
      throw new Error('URL de exclusão inválida');
    }

    await this.client.deleteObject({
      Bucket: this.config.bucketName,
      Key: key,
    });
  }

  async listFiles(prefix: string): Promise<string[]> {
    const result = await this.client.listObjects({
      Bucket: this.config.bucketName,
      Prefix: prefix.endsWith('/') ? prefix : `${prefix}/`,
    });

    return (result.Contents || [])
      .map((item) => item.Key || '')
      .filter((key) => !key.endsWith('/'))
      .map((key) => `${this.config.publicUrl}/${key}`);
  }
}
