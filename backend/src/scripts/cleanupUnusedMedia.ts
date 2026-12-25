import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { DeleteObjectsCommand } from '@aws-sdk/client-s3';

dotenv.config();

import { connectDB } from '../config/db.js';
import { getS3Client, getS3Config, isS3Configured, listAllS3Objects } from '../config/s3.js';

/**
 * Finds S3 media under uploads/ that no database document references.
 *
 * Usage:
 *   npm run media:cleanup                      -> dry run, only prints the report
 *   npm run media:cleanup -- --delete          -> deletes the unreferenced objects
 *   npm run media:cleanup -- --min-age-days=30 -> only consider objects older than 30 days
 *
 * Objects are matched by filename without extension, so a .png and its converted
 * .webp twin are both kept while either one is still referenced.
 */

const UPLOAD_PATH_PATTERN = /uploads\/[^\s"'<>()\\?#]+/gi;

const args = process.argv.slice(2);
const shouldDelete = args.includes('--delete');
const minAgeArg = args.find((a) => a.startsWith('--min-age-days='));
const minAgeDays = minAgeArg ? Math.max(0, Number(minAgeArg.split('=')[1]) || 0) : 7;

const fileStem = (value: string): string => {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // keep raw value
  }
  const base = path.posix.basename(decoded).toLowerCase();
  return base.replace(/\.[a-z0-9]+$/, '');
};

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    out.push(value);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (value instanceof Date || Buffer.isBuffer(value) || value instanceof mongoose.Types.ObjectId) return;
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return;
  }
  for (const item of Object.values(value as Record<string, unknown>)) collectStrings(item, out);
}

async function collectReferences() {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is not ready');

  const referencedStems = new Set<string>();
  const localReferences = new Map<string, number>();
  const s3Config = getS3Config();
  const cdnHost = s3Config.customDomain.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  for (const { name } of collections) {
    if (name.startsWith('system.')) continue;
    const cursor = db.collection(name).find({});
    for await (const doc of cursor) {
      const strings: string[] = [];
      collectStrings(doc, strings);
      for (const str of strings) {
        if (!str.includes('uploads/')) continue;
        for (const match of str.match(UPLOAD_PATH_PATTERN) || []) {
          referencedStems.add(fileStem(match));
        }
        for (const url of str.match(/https?:\/\/[^\s"'<>()]+\/uploads\/[^\s"'<>()]+/gi) || []) {
          const host = url.replace(/^https?:\/\//, '').split('/')[0];
          const isCloud = (cdnHost && host === cdnHost) || host.endsWith('amazonaws.com');
          if (!isCloud) localReferences.set(host, (localReferences.get(host) || 0) + 1);
        }
      }
    }
  }

  return { referencedStems, localReferences };
}

async function main() {
  console.log('----------------------------------------------------');
  console.log('Labdhi Herbs - Unused S3 Media Report');
  console.log(`Mode: ${shouldDelete ? 'DELETE' : 'DRY RUN (no files are removed)'}`);
  console.log(`Ignoring objects newer than ${minAgeDays} day(s)`);
  console.log('----------------------------------------------------');

  if (!isS3Configured()) {
    console.error('AWS S3 is not configured in .env, nothing to scan.');
    process.exit(1);
  }

  await connectDB();
  const { referencedStems, localReferences } = await collectReferences();
  console.log(`Referenced media filenames in database: ${referencedStems.size}`);

  if (localReferences.size > 0) {
    console.log('\nDatabase URLs still pointing at server-local /uploads (not on CDN):');
    for (const [host, count] of localReferences) console.log(`  ${host}: ${count}`);
  }

  const objects = await listAllS3Objects('uploads/');
  const cutoff = Date.now() - minAgeDays * 24 * 60 * 60 * 1000;
  const unused = objects.filter(
    (obj) => obj.lastModified.getTime() < cutoff && !referencedStems.has(fileStem(obj.key))
  );
  const unusedBytes = unused.reduce((sum, obj) => sum + obj.size, 0);

  console.log(`\nS3 objects under uploads/: ${objects.length}`);
  console.log(`Unreferenced (older than ${minAgeDays}d): ${unused.length} (${(unusedBytes / 1024 / 1024).toFixed(2)} MB)`);
  for (const obj of unused) {
    console.log(`  ${obj.key}  ${(obj.size / 1024).toFixed(0)} KB  ${obj.lastModified.toISOString().slice(0, 10)}`);
  }

  if (!shouldDelete) {
    console.log('\nDry run only. Re-run with --delete to remove the files listed above.');
  } else if (unused.length > 0) {
    const { bucketName } = getS3Config();
    for (let i = 0; i < unused.length; i += 1000) {
      const batch = unused.slice(i, i + 1000);
      const result = await getS3Client().send(
        new DeleteObjectsCommand({
          Bucket: bucketName,
          Delete: { Objects: batch.map((obj) => ({ Key: obj.key })), Quiet: true },
        })
      );
      for (const err of result.Errors || []) {
        console.error(`  Failed to delete ${err.Key}: ${err.Message}`);
      }
    }
    console.log(`\nDeleted ${unused.length} unreferenced object(s).`);
  }

  await mongoose.connection.close();
}

main().catch(async (err) => {
  console.error('Media cleanup failed:', err);
  await mongoose.connection.close().catch(() => undefined);
  process.exit(1);
});
