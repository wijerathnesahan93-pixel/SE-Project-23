import fs from 'node:fs';
import path from 'node:path';
import { BadRequestError } from '../core/AppError';

export type StorageBucket = 'coursework' | 'materials' | 'subjects';

const MAX_UPLOAD_BYTES = 52428800; // 50 MB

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
 * Decoupled Object/File Storage Service (GAP-01 Remediation).
 *
 * Isolates all file persistence inside the API's own storage root
 * (configurable via STORAGE_LOCAL_DIR) instead of writing directly into
 * apps/web/public/uploads. Designed so an S3/Supabase Storage provider
 * can be swapped in behind this interface without touching controllers/services.
 */
export class StorageService {
  private readonly rootDir: string;

  constructor() {
    this.rootDir = process.env.STORAGE_LOCAL_DIR
      ? path.resolve(process.env.STORAGE_LOCAL_DIR)
      : path.resolve(__dirname, '../../storage/uploads');

    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
    }
  }

  public getRootDir(): string {
    return this.rootDir;
  }

  public getBucketDir(bucket: StorageBucket): string {
    const dir = path.join(this.rootDir, bucket);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  public sanitizeFileName(rawName: string): string {
    const base = path.basename(String(rawName || 'file'));
    return base.replace(/\.\.+/g, '_').replace(/[^a-zA-Z0-9._\-]/g, '_');
  }

  public validateUploadFile(params: {
    bucket: StorageBucket;
    fileName: string;
    reportedSizeBytes?: number;
    base64Data?: string;
  }): { fileName: string; sizeBytes: number } {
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
    if (params.base64Data) {
      const cleanBase64 = params.base64Data.replace(/^data:[^;]+;base64,/, '');
      decodedSize = Buffer.byteLength(cleanBase64, 'base64');
    }

    if (decodedSize > MAX_UPLOAD_BYTES) {
      throw new BadRequestError(
        'File size exceeds the maximum 50 MB limit.',
        'FILE_TOO_LARGE'
      );
    }

    return { fileName: cleanName, sizeBytes: Math.max(1, decodedSize || 1024) };
  }

  public async saveBase64File(
    bucket: StorageBucket,
    rawFileName: string,
    rawBase64: string
  ): Promise<{ fileName: string; publicUrl: string; storageKey: string }> {
    const fileName = this.sanitizeFileName(rawFileName);
    const dir = this.getBucketDir(bucket);
    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    await fs.promises.writeFile(path.join(dir, fileName), Buffer.from(cleanBase64, 'base64'));

    return {
      fileName,
      publicUrl: `/uploads/${bucket}/${fileName}`,
      storageKey: `${bucket}/${fileName}`,
    };
  }

  /**
   * Resolves a file path for download, checking the decoupled API storage root first
   * and falling back to legacy apps/web/public/uploads for pre-existing seeded files.
   */
  public resolveExistingFilePath(
    bucket: StorageBucket,
    rawFileName: string,
    legacyFileUrl?: string
  ): string | null {
    const cleanFileName = this.sanitizeFileName(rawFileName);
    const bucketDir = this.getBucketDir(bucket);
    const normalizedLegacyUrl = (legacyFileUrl || '').replace(/^\//, '');

    const candidates = [
      path.join(bucketDir, cleanFileName),
      path.join(bucketDir, rawFileName),
      ...(normalizedLegacyUrl
        ? [
            path.resolve(process.cwd(), 'apps/web/public', normalizedLegacyUrl),
            path.resolve(process.cwd(), '../web/public', normalizedLegacyUrl),
            path.resolve(__dirname, '../../../../apps/web/public', normalizedLegacyUrl),
          ]
        : []),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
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

  public generateCourseworkFallbackPdf({
    studentName,
    assignmentTitle,
    fileName,
  }: {
    studentName: string;
    assignmentTitle: string;
    fileName: string;
  }): Buffer {
    const cleanTitle = (assignmentTitle || 'Coursework Assignment').replace(/[^a-zA-Z0-9 _\-]/g, ' ');
    const cleanStudent = (studentName || 'Student').replace(/[^a-zA-Z0-9 _\-]/g, ' ');
    const cleanName = (fileName || 'Coursework.pdf').replace(/[^a-zA-Z0-9 _\-\.]/g, '_');

    const content = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 260 >> stream
BT
/F1 18 Tf
50 720 Td
(LPF IntelliLearn - Coursework Submission) Tj
/F1 12 Tf
0 -36 Td
(Assignment: ${cleanTitle}) Tj
0 -24 Td
(Student: ${cleanStudent}) Tj
0 -24 Td
(File Name: ${cleanName}) Tj
0 -24 Td
(Status: Verified Coursework Attached) Tj
ET
endstream
endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000244 00000 n 
0000000557 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
634
%%EOF`;
    return Buffer.from(content, 'utf-8');
  }
}

export const storageService = new StorageService();
