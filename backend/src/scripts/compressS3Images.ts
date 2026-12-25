/**
 * Compress existing oversized / non-WebP images in AWS S3, rewrite all MongoDB
 * references to the new WebP keys, and (optionally) delete the old S3 objects.
 *
 * Industry-standard safety guarantees:
 *  - Dry-run by default (no S3 writes, no DB writes, no deletes).
 *  - Never overwrites an existing S3 key in place (avoids CloudFront stale cache).
 *  - Verifies the new object exists in S3 (HeadObject) before updating MongoDB.
 *  - Rewrites every string field across every MongoDB collection (recursively).
 *  - Only deletes an old S3 object when --delete-old is passed AND a post-update
 *    scan confirms 0 remaining MongoDB references to the old key.
 *  - Writes a timestamped JSON audit manifest of every change.
 *
 * Usage:
 *   npm run s3:compress                          # dry-run report only
 *   npm run s3:compress -- --apply               # upload new WebP + update DB (keep old files)
 *   npm run s3:compress -- --apply --delete-old  # upload + update DB + delete verified-unused old files
 */

import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import {
  isS3Configured,
  getS3Client,
  getS3Config,
  listAllS3Objects,
  uploadToS3,
  deleteFromS3,
} from '../config/s3.js';

const RASTER_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_WIDTH = 1920;
const WEBP_QUALITY = 84;
const WEBP_SIZE_THRESHOLD_BYTES = 300 * 1024; // Only re-compress existing .webp if > 300 KB

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const DELETE_OLD = args.includes('--delete-old');

if (DELETE_OLD && !APPLY) {
  console.error('Refusing --delete-old without --apply.');
  process.exit(1);
}

function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function downloadS3Buffer(bucket: string, key: string): Promise<Buffer> {
  const res = await getS3Client().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!res.Body) throw new Error(`Empty S3 body for ${key}`);
  const chunks: Buffer[] = [];
  for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function s3ObjectExists(bucket: string, key: string): Promise<boolean> {
  try {
    await getS3Client().send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Recursively replace exact occurrences of `oldKey` inside any string value
 * (preserves whatever host prefix the DB stored — CloudFront, S3, or relative `/uploads/...`).
 */
function replaceInValue(value: any, oldKey: string, newKey: string): { value: any; changed: boolean } {
  if (typeof value === 'string') {
    if (value.includes(oldKey)) {
      return { value: value.split(oldKey).join(newKey), changed: true };
    }
    return { value, changed: false };
  }
  if (Array.isArray(value)) {
    let changed = false;
    const out = value.map((item) => {
      const r = replaceInValue(item, oldKey, newKey);
      if (r.changed) changed = true;
      return r.value;
    });
    return { value: changed ? out : value, changed };
  }
  if (value && typeof value === 'object' && value.constructor === Object) {
    let changed = false;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      const r = replaceInValue(v, oldKey, newKey);
      if (r.changed) changed = true;
      out[k] = r.value;
    }
    return { value: changed ? out : value, changed };
  }
  return { value, changed: false };
}

function valueContainsKey(value: any, needle: string): boolean {
  if (typeof value === 'string') return value.includes(needle);
  if (Array.isArray(value)) return value.some((v) => valueContainsKey(v, needle));
  if (value && typeof value === 'object' && value.constructor === Object) {
    return Object.values(value).some((v) => valueContainsKey(v, needle));
  }
  return false;
}

async function rewriteKeyAcrossDb(
  db: mongoose.mongo.Db,
  collectionNames: string[],
  oldKey: string,
  newKey: string
): Promise<number> {
  let updatedDocs = 0;
  for (const name of collectionNames) {
    const col = db.collection(name);
    const cursor = col.find({});
    for await (const doc of cursor) {
      const { value: updated, changed } = replaceInValue(doc, oldKey, newKey);
      if (changed) {
        const { _id, ...rest } = updated;
        await col.replaceOne({ _id: doc._id }, rest);
        updatedDocs++;
      }
    }
  }
  return updatedDocs;
}

async function countReferencesInDb(
  db: mongoose.mongo.Db,
  collectionNames: string[],
  needle: string
): Promise<number> {
  let count = 0;
  for (const name of collectionNames) {
    const col = db.collection(name);
    const cursor = col.find({});
    for await (const doc of cursor) {
      if (valueContainsKey(doc, needle)) count++;
    }
  }
  return count;
}

async function main() {
  if (!isS3Configured()) {
    console.error('AWS S3 is not configured in .env');
    process.exit(1);
  }
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is not set in .env');
    process.exit(1);
  }

  // @ts-ignore
  const sharpMod: any = await import('sharp');
  const sharp = sharpMod.default || sharpMod;

  const s3Config = getS3Config();
  console.log(`\n=== S3 Image Compression (${APPLY ? (DELETE_OLD ? 'APPLY + DELETE OLD' : 'APPLY (keep old)') : 'DRY RUN'}) ===`);
  console.log(`Bucket: ${s3Config.bucketName}`);

  await mongoose.connect(mongoUri);
  const db = mongoose.connection.db!;
  const collectionNames = (await db.listCollections().toArray())
    .map((c) => c.name)
    .filter((n) => !n.startsWith('system.'));

  const allObjects = await listAllS3Objects('uploads/');
  const existingKeys = new Set(allObjects.map((o) => o.key));

  // Pick candidates: all jpg/jpeg/png, plus webp > 300 KB
  const candidates = allObjects.filter((obj) => {
    const ext = path.extname(obj.key).toLowerCase();
    if (!RASTER_EXTS.has(ext)) return false;
    if (ext === '.webp') return obj.size > WEBP_SIZE_THRESHOLD_BYTES;
    return true;
  });

  console.log(`Total S3 objects under uploads/: ${allObjects.length}`);
  console.log(`Image candidates to compress:    ${candidates.length}`);

  const manifest: Array<{
    oldKey: string;
    newKey: string;
    oldSize: number;
    newSize: number;
    dbDocsUpdated: number;
    deletedOld: boolean;
    status: string;
  }> = [];

  let totalOldBytes = 0;
  let totalNewBytes = 0;
  let compressedCount = 0;
  let deletedCount = 0;
  let skippedCount = 0;

  for (const obj of candidates) {
    const ext = path.extname(obj.key).toLowerCase();
    const dir = path.posix.dirname(obj.key);
    const stem = path.posix.basename(obj.key, ext);

    // Choose a fresh key so CloudFront never serves a stale cached object
    let newFilename = ext === '.webp' ? `${stem}_opt.webp` : `${stem}.webp`;
    let newKey = `${dir}/${newFilename}`;
    if (existingKeys.has(newKey) && newKey !== obj.key) {
      newFilename = `${stem}_opt_${Date.now()}.webp`;
      newKey = `${dir}/${newFilename}`;
    }

    if (!APPLY) {
      const refs = await countReferencesInDb(db, collectionNames, obj.key);
      console.log(`  [DRY] ${obj.key} (${fmtBytes(obj.size)}, DB refs: ${refs}) -> ${newKey}`);
      totalOldBytes += obj.size;
      continue;
    }

    try {
      const originalBuf = await downloadS3Buffer(s3Config.bucketName, obj.key);
      const webpBuf = await sharp(originalBuf)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY, alphaQuality: 90, effort: 4 })
        .toBuffer();

      // Never replace with a larger file
      if (webpBuf.length >= obj.size) {
        console.log(`  [SKIP] ${obj.key}: WebP (${fmtBytes(webpBuf.length)}) >= original (${fmtBytes(obj.size)})`);
        skippedCount++;
        manifest.push({
          oldKey: obj.key,
          newKey,
          oldSize: obj.size,
          newSize: webpBuf.length,
          dbDocsUpdated: 0,
          deletedOld: false,
          status: 'skipped_not_smaller',
        });
        continue;
      }

      // 1. Upload new compressed WebP with immutable 1-year Cache-Control
      await uploadToS3({
        buffer: webpBuf,
        filename: newFilename,
        mimetype: 'image/webp',
        folder: dir,
      });
      existingKeys.add(newKey);

      // 2. Verify new object exists in S3 before touching DB
      const exists = await s3ObjectExists(s3Config.bucketName, newKey);
      if (!exists) {
        throw new Error(`Verification failed: ${newKey} not found in S3 after upload`);
      }

      // 3. Rewrite all DB references from oldKey -> newKey
      const dbDocsUpdated = await rewriteKeyAcrossDb(db, collectionNames, obj.key, newKey);

      // 4. Optionally delete old S3 object ONLY if 0 DB references remain
      let deletedOld = false;
      if (DELETE_OLD) {
        const remainingRefs = await countReferencesInDb(db, collectionNames, obj.key);
        if (remainingRefs === 0) {
          deletedOld = await deleteFromS3(obj.key);
          if (deletedOld) deletedCount++;
        } else {
          console.warn(`  [KEEP] ${obj.key}: still has ${remainingRefs} DB ref(s), not deleting`);
        }
      }

      const pct = (((obj.size - webpBuf.length) / obj.size) * 100).toFixed(1);
      console.log(
        `  [OK] ${obj.key} (${fmtBytes(obj.size)}) -> ${newKey} (${fmtBytes(webpBuf.length)}, -${pct}%) | DB docs: ${dbDocsUpdated} | old deleted: ${deletedOld}`
      );

      totalOldBytes += obj.size;
      totalNewBytes += webpBuf.length;
      compressedCount++;
      manifest.push({
        oldKey: obj.key,
        newKey,
        oldSize: obj.size,
        newSize: webpBuf.length,
        dbDocsUpdated,
        deletedOld,
        status: 'compressed',
      });
    } catch (err: any) {
      console.error(`  [ERR] ${obj.key}: ${err?.message || err}`);
      manifest.push({
        oldKey: obj.key,
        newKey,
        oldSize: obj.size,
        newSize: 0,
        dbDocsUpdated: 0,
        deletedOld: false,
        status: `error: ${err?.message || err}`,
      });
    }
  }

  console.log('\n=== Summary ===');
  if (!APPLY) {
    console.log(`Candidates: ${candidates.length} | Combined current size: ${fmtBytes(totalOldBytes)}`);
    console.log('Re-run with --apply (or --apply --delete-old) to execute.');
  } else {
    const saved = totalOldBytes - totalNewBytes;
    console.log(`Compressed: ${compressedCount} | Skipped: ${skippedCount} | Old deleted: ${deletedCount}`);
    console.log(`Size: ${fmtBytes(totalOldBytes)} -> ${fmtBytes(totalNewBytes)} (saved ${fmtBytes(saved)})`);
    const manifestPath = path.resolve(`s3-compress-manifest-${Date.now()}.json`);
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    console.log(`Audit manifest saved: ${manifestPath}`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
