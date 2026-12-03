import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

async function main() {
  const root = join(process.cwd(), 'drizzle');
  const files = (await readdir(root)).filter((file) => /^\d{4}_.+\.sql$/.test(file)).sort();
  if (files.length === 0) throw new Error('No SQL migrations found.');

  const numbers = files.map((file) => Number(file.slice(0, 4)));
  numbers.forEach((number, index) => {
    if (index > 0 && number !== numbers[index - 1] + 1) {
      throw new Error(`Migration sequence gap: expected ${String(numbers[index - 1] + 1).padStart(4, '0')}, found ${String(number).padStart(4, '0')}.`);
    }
  });

  const journal = JSON.parse(await readFile(join(root, 'meta/_journal.json'), 'utf8')) as {
    entries?: Array<{ idx: number; tag: string; when: number }>;
  };
  const entries = journal.entries ?? [];
  if (entries.length !== files.length) {
    throw new Error(`Drizzle journal mismatch: found ${entries.length} journal entries for ${files.length} SQL migrations.`);
  }
  files.forEach((file, index) => {
    const expectedTag = file.slice(0, -4);
    const entry = entries[index];
    if (!entry || entry.idx !== index || entry.tag !== expectedTag) {
      throw new Error(`Drizzle journal mismatch at ${file}: expected idx ${index} and tag ${expectedTag}.`);
    }
    if (index > 0 && entry.when <= entries[index - 1].when) {
      throw new Error(`Drizzle journal timestamps are not strictly increasing at ${file}.`);
    }
  });

  const migration = await readFile(join(root, files[files.length - 1]), 'utf8');
  for (const required of ['is_admin', 'users_email_lower_unique', 'storage_cleanup_tasks', 'platform_reviews', 'status']) {
    if (!migration.includes(required)) throw new Error(`Latest migration is missing required remediation marker: ${required}`);
  }

  const migrationChunks = migration.split('--> statement-breakpoint');
  const requiredIndexes = [
    'storage_cleanup_tasks_created_idx',
    'contact_messages_created_idx',
    'platform_reviews_status_created_idx',
  ];
  for (const indexName of requiredIndexes) {
    const containingChunks = migrationChunks.filter((chunk) => chunk.includes(indexName));
    if (containingChunks.length !== 1) {
      throw new Error(`Migration statement boundary missing or duplicated for index: ${indexName}. Each Neon HTTP migration statement must be separated by a statement-breakpoint.`);
    }
  }

  const schema = await readFile(join(process.cwd(), 'src/db/schema.ts'), 'utf8');
  for (const required of ['is_admin', 'storageCleanupTasks', 'platformReviews']) {
    if (!schema.includes(required)) throw new Error(`Schema is missing required contract: ${required}`);
  }

  const vercelConfig = JSON.parse(
    await readFile(join(process.cwd(), 'vercel.json'), 'utf8'),
  ) as { framework?: string; buildCommand?: string; builds?: unknown };

  if (vercelConfig.framework !== 'express') {
    throw new Error('Vercel deployment must use the Express framework preset.');
  }

  if (!vercelConfig.buildCommand?.includes('npm run db:migrate')) {
    throw new Error('Vercel production build must execute npm run db:migrate.');
  }

  if (vercelConfig.builds !== undefined) {
    throw new Error('Legacy Vercel builds configuration must not be present because it bypasses buildCommand.');
  }

  console.log(`Migration/deployment contract verified: ${files.join(', ')}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
