import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { IStorageService } from './IStorageService';
import { R2StorageServiceCore, sanitizeR2Config } from './R2StorageService.core';

export class R2StorageService implements IStorageService {
  private readonly core: R2StorageServiceCore;

  constructor() {
    const config = sanitizeR2Config();
    const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com`;
    console.log(
      `[R2StorageService] Inicializando com endpoint: ${endpoint} (Account ID: ${config.accountId.substring(0, 4)}...)`,
    );

    const client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: true,
    });

    this.core = new R2StorageServiceCore(
      {
        putObject: async (params) => {
          await client.send(new PutObjectCommand(params));
        },
        deleteObject: async (params) => {
          await client.send(new DeleteObjectCommand(params));
        },
        listObjects: async (params) => client.send(new ListObjectsV2Command(params)),
      },
      { bucketName: config.bucketName, publicUrl: config.publicUrl },
    );
  }

  async uploadFile(
    file: File | (Buffer & { name?: string; type?: string }),
    type: string = 'uploads',
    origin: string = 'cms',
    customFileName?: string,
  ): Promise<string> {
    return this.core.uploadFile(file, type, origin, customFileName);
  }

  async deleteFile(url: string): Promise<void> {
    await this.core.deleteFile(url);
  }

  async listFiles(prefix: string): Promise<string[]> {
    return this.core.listFiles(prefix);
  }
}

export const storageService = new R2StorageService();
