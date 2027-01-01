import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { FILE_UPLOAD_LIMITS } from '@lpf/shared';
import { BadRequestError } from '../core/AppError';
import {
  ObjectStorageAdapter,
  StorageBucketName,
  StoredObjectResult,
} from '../core/ports';
import { generateCourseworkFallbackPdf } from './pdfReport.service';

export type StorageBucket = StorageBucketName;

const MAX_UPLOAD_BYTES = FILE_UPLOAD_LIMITS.MAX_FILE_SIZE_BYTES; // 50 MB

const ALLOWED_EXTENSIONS_BY_BUCKET: Record<StorageBucket, Set<string>> = {
  materials: new Set([
    '.pdf',
    '.doc',
    '.docx',
    '.ppt',
    '.pptx',
    '.xls',
    '.xlsx',
    '.txt',
    '.csv',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.zip',
    '.mp4',
    '.mp3',
  ]),
  coursework: new Set([
    '.pdf',
    '.doc',
    '.docx',
    '.txt',
    '.png',
    '.jpg',
    '.jpeg',
    '.zip',
  ]),
  subjects: new Set(['.png', '.jpg', '.jpeg', '.webp']),
};

/**
 * Local filesystem ObjectStorageAdapter for single-node deployments and dev.
 */
export class LocalDiskStorageAdapter implements ObjectStorageAdapter {
  public readonly providerName = 'local';
  private readonly rootDir: string;

  constructor(rootDir?: string) {
    this.rootDir = rootDir
      ? path.resolve(rootDir)
      : process.env.STORAGE_LOCAL_DIR
        ? path.resolve(process.env.STORAGE_LOCAL_DIR)
        : path.resolve(__dirname, '../../storage/uploads');

    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
    }
  }

  public getRootDir(): string {
    return this.rootDir;
  }

  public getBucketDir(bucket: StorageBucketName): string {
    const dir = path.join(this.rootDir, bucket);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  public async putObject(params: {
    bucket: StorageBucketName;
    fileName: string;
    data: Buffer;
  }): Promise<StoredObjectResult> {
    const dir = this.getBucketDir(params.bucket);
    await fs.promises.writeFile(path.join(dir, params.fileName), params.data);
    return {
      fileName: params.fileName,
      publicUrl: `/uploads/${params.bucket}/${params.fileName}`,
      storageKey: `${params.bucket}/${params.fileName}`,
      sizeBytes: params.data.length,
    };
  }

  public async getObjectStream(params: {
    bucket: StorageBucketName;
    fileName: string;
  }): Promise<NodeJS.ReadableStream | null> {
    const fullPath = path.join(this.getBucketDir(params.bucket), params.fileName);
    if (!fs.existsSync(fullPath)) return null;
    return fs.createReadStream(fullPath);
  }

  public async exists(params: {
    bucket: StorageBucketName;
    fileName: string;
  }): Promise<boolean> {
    const dir = path.resolve(this.getBucketDir(params.bucket));
    const safeName = path.basename(params.fileName);
    const fullPath = path.resolve(dir, safeName);
    if (!fullPath.startsWith(`${dir}${path.sep}`)) return false;
    return fs.existsSync(fullPath) && fs.statSync(fullPath).isFile();
  }

  public async deleteObject(params: {
    bucket: StorageBucketName;
    fileName: string;
  }): Promise<void> {
    const dir = path.resolve(this.getBucketDir(params.bucket));
    const safeName = path.basename(params.fileName);
    const fullPath = path.resolve(dir, safeName);
    if (!fullPath.startsWith(`${dir}${path.sep}`)) return;
    try {
      await fs.promises.unlink(fullPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
        throw err;
      }
    }
  }
}

/**
 * Cloud HTTP ObjectStorageAdapter compatible with Supabase Storage / S3 presigned HTTP endpoints.
 * Activated when `STORAGE_PROVIDER` is `'supabase'` or `'s3'` with `STORAGE_ENDPOINT` configured.
 */
export class HttpObjectStorageAdapter implements ObjectStorageAdapter {
  public readonly providerName: string;
  private readonly endpoint: string;
  private readonly serviceKey: string;
  private readonly bucketPrefix: string;
  private readonly publicBaseUrl: string;

  constructor(options: {
    providerName?: string;
    endpoint: string;
    serviceKey?: string;
    bucketPrefix?: string;
    publicBaseUrl?: string;
  }) {
    this.providerName = options.providerName || 'http-object-storage';
    this.endpoint = options.endpoint.replace(/\/+$/, '');
    this.serviceKey = options.serviceKey || '';
    this.bucketPrefix = (options.bucketPrefix || '').replace(/^\/+|\/+$/g, '');
    this.publicBaseUrl = (options.publicBaseUrl || '').replace(/\/+$/, '');
  }

  public getRootDir(): string | null {
    return null;
  }

  private buildObjectUrl(bucket: StorageBucketName, fileName: string): string {
    const encodedName = encodeURIComponent(fileName);
    const prefixPart = this.bucketPrefix ? `${encodeURIComponent(this.bucketPrefix)}/` : '';
    return `${this.endpoint}/${prefixPart}${bucket}/${encodedName}`;
  }

  public async putObject(params: {
    bucket: StorageBucketName;
    fileName: string;
    data: Buffer;
    contentType?: string;
  }): Promise<StoredObjectResult> {
    const url = this.buildObjectUrl(params.bucket, params.fileName);
    const headers: Record<string, string> = {
      'Content-Type': params.contentType || 'application/octet-stream',
      'x-upsert': 'true',
    };
    if (this.serviceKey) {
      headers.Authorization = `Bearer ${this.serviceKey}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: new Uint8Array(params.data),
    });

    if (!res.ok) {
      throw new Error(
        `Cloud object storage PUT failed (${res.status} ${res.statusText}) for ${params.bucket}/${params.fileName}`
      );
    }

    const publicUrl = this.publicBaseUrl
      ? `${this.publicBaseUrl}/${params.bucket}/${encodeURIComponent(params.fileName)}`
      : `/uploads/${params.bucket}/${params.fileName}`;

    return {
      fileName: params.fileName,
      publicUrl,
      storageKey: `${params.bucket}/${params.fileName}`,
      sizeBytes: params.data.length,
    };
  }

  public async getObjectStream(params: {
    bucket: StorageBucketName;
    fileName: string;
  }): Promise<NodeJS.ReadableStream | null> {
    const url = this.buildObjectUrl(params.bucket, params.fileName);
    const headers: Record<string, string> = {};
    if (this.serviceKey) {
      headers.Authorization = `Bearer ${this.serviceKey}`;
    }

    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok || !res.body) return null;
    return Readable.fromWeb(res.body as unknown as import('node:stream/web').ReadableStream);
  }

  public async exists(params: {
    bucket: StorageBucketName;
    fileName: string;
  }): Promise<boolean> {
    const url = this.buildObjectUrl(params.bucket, params.fileName);
    const headers: Record<string, string> = {};
    if (this.serviceKey) {
      headers.Authorization = `Bearer ${this.serviceKey}`;
    }

    const res = await fetch(url, { method: 'HEAD', headers });
    return res.ok;
  }

  public async deleteObject(params: {
    bucket: StorageBucketName;
    fileName: string;
  }): Promise<void> {
    const url = this.buildObjectUrl(params.bucket, params.fileName);
    const headers: Record<string, string> = {};
    if (this.serviceKey) {
      headers.Authorization = `Bearer ${this.serviceKey}`;
    }

    const res = await fetch(url, {
      method: 'DELETE',
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(
        `Cloud object storage DELETE failed (${res.status} ${res.statusText}) for ${params.bucket}/${params.fileName}`
      );
    }
  }
}

export function createStorageAdapterFromEnv(): ObjectStorageAdapter {
  const provider = String(process.env.STORAGE_PROVIDER || 'local').toLowerCase();
  const endpoint = String(process.env.STORAGE_ENDPOINT || '').trim();
  if ((provider === 'supabase' || provider === 's3' || provider === 'http') && endpoint) {
    return new HttpObjectStorageAdapter({
      providerName: provider,
      endpoint,
      serviceKey: process.env.STORAGE_SERVICE_KEY,
      bucketPrefix: process.env.STORAGE_BUCKET_PREFIX,
      publicBaseUrl: process.env.STORAGE_PUBLIC_BASE_URL,
    });
  }
  return new LocalDiskStorageAdapter();
}

/**
 * Decoupled Object/File Storage Service (GAP-01 / ARCH-13).
 *
 * Isolates persistence behind `ObjectStorageAdapter` so local filesystem storage
 * and cloud object storage (S3/Supabase) can be swapped via configuration without
 * modifying controllers or domain services.
 */
export class StorageService {
  private readonly adapter: ObjectStorageAdapter;
  private readonly fallbackLocalAdapter: LocalDiskStorageAdapter;

  constructor(adapter?: ObjectStorageAdapter) {
    this.fallbackLocalAdapter = new LocalDiskStorageAdapter();
    this.adapter = adapter || createStorageAdapterFromEnv();
  }

  public getProviderName(): string {
    return this.adapter.providerName;
  }

  public getAdapter(): ObjectStorageAdapter {
    return this.adapter;
  }

  public getRootDir(): string {
    return this.adapter.getRootDir() || this.fallbackLocalAdapter.getRootDir();
  }

  public getBucketDir(bucket: StorageBucket): string {
    return this.fallbackLocalAdapter.getBucketDir(bucket);
  }

  public sanitizeFileName(rawName: string): string {
    const base = path.basename(String(rawName || 'file'));
    const cleaned = base.replace(/\.\.+/g, '_').replace(/[^a-zA-Z0-9._\-]/g, '_');
    const MAX_SANITIZED_FILENAME_LEN = 120;
    if (cleaned.length <= MAX_SANITIZED_FILENAME_LEN) {
      return cleaned;
    }
    const ext = path.extname(cleaned).slice(0, 16);
    const stemLimit = Math.max(1, MAX_SANITIZED_FILENAME_LEN - ext.length);
    return `${cleaned.slice(0, stemLimit)}${ext}`;
  }

  public validateUploadFile(params: {
    bucket: StorageBucket;
    fileName: string;
    reportedSizeBytes?: number;
    base64Data?: string;
    buffer?: Buffer;
  }): { fileName: string; sizeBytes: number; decodedBuffer?: Buffer } {
    const cleanName = this.sanitizeFileName(params.fileName);
    const ext = path.extname(cleanName).toLowerCase();
    const allowed = ALLOWED_EXTENSIONS_BY_BUCKET[params.bucket];

    if (!ext || !allowed.has(ext)) {
      throw new BadRequestError(
        `File type '${ext || 'unknown'}' is not permitted for ${params.bucket}.`,
        'INVALID_FILE_TYPE'
      );
    }

    let decodedSize = Number(params.reportedSizeBytes) || 0;
    let payloadBuffer: Buffer | null = null;

    if (params.buffer && params.buffer.length > 0) {
      payloadBuffer = params.buffer;
      decodedSize = params.buffer.length;
    } else if (params.base64Data) {
      const cleanBase64 = params.base64Data.replace(/^data:[^;]+;base64,/, '');
      payloadBuffer = Buffer.from(cleanBase64, 'base64');
      decodedSize = payloadBuffer.length;
    }

    if (payloadBuffer && decodedSize > 0) {
      this.verifyMagicBytes(ext, payloadBuffer);
    }

    if (decodedSize > MAX_UPLOAD_BYTES) {
      throw new BadRequestError(
        'File size exceeds the maximum 50 MB limit.',
        'FILE_TOO_LARGE'
      );
    }

    return {
      fileName: cleanName,
      sizeBytes: Math.max(1, decodedSize || 1024),
      ...(payloadBuffer && !params.buffer ? { decodedBuffer: payloadBuffer } : {}),
    };
  }

  private verifyMagicBytes(ext: string, buf: Buffer): void {
    const startsWith = (bytes: number[]) =>
      buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b);

    let valid = true;
    switch (ext) {
      case '.pdf':
        valid = buf.subarray(0, 5).toString('ascii') === '%PDF-';
        break;
      case '.png':
        valid = startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        break;
      case '.jpg':
      case '.jpeg':
        valid = startsWith([0xff, 0xd8, 0xff]);
        break;
      case '.gif': {
        const hdr = buf.subarray(0, 6).toString('ascii');
        valid = hdr === 'GIF87a' || hdr === 'GIF89a';
        break;
      }
      case '.webp':
        valid =
          buf.length >= 12 &&
          buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
          buf.subarray(8, 12).toString('ascii') === 'WEBP';
        break;
      case '.zip':
      case '.docx':
      case '.pptx':
      case '.xlsx':
        valid = startsWith([0x50, 0x4b, 0x03, 0x04]) || startsWith([0x50, 0x4b, 0x05, 0x06]);
        break;
      case '.doc':
      case '.ppt':
      case '.xls':
        valid = startsWith([0xd0, 0xcf, 0x11, 0xe0]) || startsWith([0x50, 0x4b, 0x03, 0x04]);
        break;
      case '.mp4':
        valid = buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
        break;
      case '.mp3':
        valid =
          (buf.length >= 3 && buf.subarray(0, 3).toString('ascii') === 'ID3') ||
          (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
        break;
      case '.txt':
      case '.csv':
        valid = !buf.includes(0x00);
        break;
      default:
        valid = false;
    }

    if (!valid) {
      throw new BadRequestError(
        `File content does not match the declared '${ext}' file type.`,
        'INVALID_FILE_SIGNATURE'
      );
    }
  }

  public async saveBufferFile(
    bucket: StorageBucket,
    rawFileName: string,
    buffer: Buffer,
    contentType?: string
  ): Promise<StoredObjectResult> {
    const fileName = this.sanitizeFileName(rawFileName);
    return this.adapter.putObject({
      bucket,
      fileName,
      data: buffer,
      contentType,
    });
  }

  public async saveBase64File(
    bucket: StorageBucket,
    rawFileName: string,
    rawBase64: string
  ): Promise<{ fileName: string; publicUrl: string; storageKey: string }> {
    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const stored = await this.saveBufferFile(bucket, rawFileName, buffer);
    return {
      fileName: stored.fileName,
      publicUrl: stored.publicUrl,
      storageKey: stored.storageKey,
    };
  }

  public async fileExists(bucket: StorageBucket, rawFileName: string): Promise<boolean> {
    const fileName = this.sanitizeFileName(rawFileName);
    if (!fileName || fileName !== path.basename(rawFileName)) {
      return false;
    }
    return this.adapter.exists({ bucket, fileName });
  }

  public async deleteFile(bucket: StorageBucket, rawFileName: string): Promise<void> {
    if (!this.adapter.deleteObject) return;
    const fileName = this.sanitizeFileName(rawFileName);
    if (!fileName) return;
    await this.adapter.deleteObject({ bucket, fileName });
  }

  /**
   * Resolves a file path for download within strict canonicalized bucket boundaries.
   */
  public resolveExistingFilePath(
    bucket: StorageBucket,
    rawFileName: string,
    legacyFileUrl?: string
  ): string | null {
    const cleanFileName = this.sanitizeFileName(rawFileName);
    const bucketDir = fs.realpathSync(this.getBucketDir(bucket));

    const candidates: Array<{ base: string; target: string }> = [
      { base: bucketDir, target: path.resolve(bucketDir, cleanFileName) },
    ];

    const normalizedLegacyUrl = String(legacyFileUrl || '').trim();
    if (
      normalizedLegacyUrl.startsWith('/uploads/') &&
      !normalizedLegacyUrl.includes('..') &&
      !normalizedLegacyUrl.includes('\\') &&
      !normalizedLegacyUrl.includes('\0')
    ) {
      const legacyFile = this.sanitizeFileName(path.basename(normalizedLegacyUrl));
      candidates.push({ base: bucketDir, target: path.resolve(bucketDir, legacyFile) });

      const legacyRoot = this.getLegacyWebUploadsDir();
      if (legacyRoot) {
        const realLegacyRoot = fs.realpathSync(legacyRoot);
        const relPath = normalizedLegacyUrl.replace(/^\/uploads\//, '');
        candidates.push({
          base: realLegacyRoot,
          target: path.resolve(realLegacyRoot, relPath),
        });
      }
    }

    for (const { base, target } of candidates) {
      if (!target.startsWith(`${base}${path.sep}`) || !fs.existsSync(target)) {
        continue;
      }
      const realTarget = fs.realpathSync(target);
      if (realTarget.startsWith(`${base}${path.sep}`) && fs.statSync(realTarget).isFile()) {
        return realTarget;
      }
    }
    return null;
  }

  public getLegacyWebUploadsDir(): string | null {
    const candidates = [
      path.resolve(process.cwd(), 'apps/web/public/uploads'),
      path.resolve(process.cwd(), '../web/public/uploads'),
      path.resolve(__dirname, '../../../../apps/web/public/uploads'),
    ];
    return candidates.find((c) => fs.existsSync(c)) || null;
  }

  public generateCourseworkFallbackPdf(params: {
    studentName: string;
    assignmentTitle: string;
    fileName: string;
  }): Buffer {
    return generateCourseworkFallbackPdf(params);
  }
}

export const storageService = new StorageService();
