import { NextFunction, Request, Response } from 'express';
import { FILE_UPLOAD_LIMITS } from '@lpf/shared';
import { BadRequestError } from '../core/AppError';
import type { UploadedMultipartFile } from '../core/ports';

export type { UploadedMultipartFile };

declare global {
  namespace Express {
    interface Request {
      uploadedFiles?: UploadedMultipartFile[];
    }
  }
}

const DEFAULT_MAX_MULTIPART_BYTES = 55 * 1024 * 1024; // 50 MB upload + multipart envelope

function parseContentDisposition(headerLine: string): {
  fieldName?: string;
  fileName?: string;
} {
  const nameMatch = headerLine.match(/name="([^"]+)"/i);
  const fileMatch = headerLine.match(/filename="([^"]*)"/i);
  return {
    fieldName: nameMatch?.[1],
    fileName: fileMatch?.[1],
  };
}

/**
 * Parses raw `multipart/form-data` buffers into scalar fields (`req.body`)
 * and uploaded file buffers (`req.uploadedFiles`).
 */
export function parseMultipartPayloadBuffer(
  rawBody: Buffer,
  boundary: string,
  maxFiles: number = FILE_UPLOAD_LIMITS.MAX_BATCH_COUNT
): { fields: Record<string, string>; files: UploadedMultipartFile[] } {
  const fields: Record<string, string> = {};
  const files: UploadedMultipartFile[] = [];

  const delimiter = Buffer.from(`--${boundary}`);
  const headerSeparator = Buffer.from('\r\n\r\n');

  let pos = rawBody.indexOf(delimiter);
  while (pos !== -1) {
    pos += delimiter.length;
    if (rawBody.subarray(pos, pos + 2).toString('utf8') === '--') {
      break;
    }
    if (rawBody.subarray(pos, pos + 2).toString('utf8') === '\r\n') {
      pos += 2;
    }

    const nextBoundaryIdx = rawBody.indexOf(delimiter, pos);
    if (nextBoundaryIdx === -1) break;

    let partEnd = nextBoundaryIdx;
    if (partEnd >= 2 && rawBody.subarray(partEnd - 2, partEnd).toString('utf8') === '\r\n') {
      partEnd -= 2;
    }

    const part = rawBody.subarray(pos, partEnd);
    const headerEnd = part.indexOf(headerSeparator);
    if (headerEnd !== -1) {
      const headersText = part.subarray(0, headerEnd).toString('utf8');
      const bodySlice = part.subarray(headerEnd + headerSeparator.length);

      let fieldName = '';
      let fileName: string | undefined;
      let mimeType = 'application/octet-stream';

      for (const line of headersText.split('\r\n')) {
        const lower = line.toLowerCase();
        if (lower.startsWith('content-disposition:')) {
          const parsed = parseContentDisposition(line);
          fieldName = parsed.fieldName || '';
          fileName = parsed.fileName;
        } else if (lower.startsWith('content-type:')) {
          mimeType = line.slice('content-type:'.length).trim() || mimeType;
        }
      }

      if (fieldName) {
        if (fileName !== undefined) {
          if (files.length >= maxFiles) {
            throw new BadRequestError(
              `Upload batch exceeds the maximum limit of ${maxFiles} files.`,
              'TOO_MANY_FILES'
            );
          }
          files.push({
            fieldName,
            fileName: fileName || 'upload.bin',
            mimeType,
            buffer: bodySlice,
            sizeBytes: bodySlice.length,
          });
        } else {
          fields[fieldName] = bodySlice.toString('utf8');
        }
      }
    }

    pos = nextBoundaryIdx;
  }

  return { fields, files };
}

/**
 * Optional Express middleware enabling streaming `multipart/form-data` uploads
 * alongside existing JSON/base64 upload requests without breaking backward compatibility.
 */
export function createMultipartUploadMiddleware(options?: {
  maxTotalBytes?: number;
  maxFiles?: number;
}) {
  const maxTotalBytes = options?.maxTotalBytes ?? DEFAULT_MAX_MULTIPART_BYTES;
  const maxFiles = options?.maxFiles ?? FILE_UPLOAD_LIMITS.MAX_BATCH_COUNT;

  return (req: Request, _res: Response, next: NextFunction): void => {
    const contentType = String(req.headers['content-type'] || '');
    if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
      next();
      return;
    }

    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
    const boundary = boundaryMatch?.[1] || boundaryMatch?.[2];
    if (!boundary) {
      next(new BadRequestError('Malformed multipart/form-data boundary.', 'INVALID_MULTIPART'));
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxTotalBytes) {
        aborted = true;
        chunks.length = 0;
        req.resume();
        next(
          new BadRequestError(
            'Multipart upload exceeds the maximum allowed payload size.',
            'FILE_TOO_LARGE'
          )
        );
        return;
      }
      chunks.push(chunk);
    });

    req.on('aborted', () => {
      aborted = true;
      chunks.length = 0;
    });

    req.on('end', () => {
      if (aborted || req.destroyed) {
        chunks.length = 0;
        return;
      }
      try {
        const rawBody = Buffer.concat(chunks);
        chunks.length = 0;
        const { fields, files } = parseMultipartPayloadBuffer(rawBody, boundary, maxFiles);

        const hydratedBody: Record<string, unknown> = {
          ...(typeof req.body === 'object' && req.body ? req.body : {}),
        };

        for (const [key, val] of Object.entries(fields)) {
          if ((key === 'files' || key === 'metadata') && val.trim().startsWith('[')) {
            try {
              hydratedBody[key] = JSON.parse(val);
              continue;
            } catch {
              // Keep raw string when JSON parse fails so schema validation rejects it cleanly
            }
          }
          hydratedBody[key] = val;
        }

        // Map uploaded file metadata into req.body for seamless Zod validation
        if (files.length > 0) {
          if (!Array.isArray(hydratedBody.files) && files.some((f) => f.fieldName === 'files')) {
            hydratedBody.files = files
              .filter((f) => f.fieldName === 'files')
              .map((f) => ({
                fileName: f.fileName,
                fileSizeBytes: f.sizeBytes,
                mimeType: f.mimeType,
              }));
          }

          if (files.length === 1 && !hydratedBody.fileName) {
            hydratedBody.fileName = files[0].fileName;
          }
          if (files.length === 1 && !hydratedBody.fileSize) {
            hydratedBody.fileSize = files[0].sizeBytes;
          }
        }

        req.body = hydratedBody;
        req.uploadedFiles = files;
        next();
      } catch (err) {
        next(err);
      }
    });

    req.on('error', (err) => {
      if (!aborted) {
        aborted = true;
        chunks.length = 0;
        next(err);
      }
    });
  };
}
