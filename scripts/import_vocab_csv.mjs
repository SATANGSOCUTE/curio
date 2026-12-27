#!/usr/bin/env node
/**
 * Curio Bulk Vocab Importer (Enriched CSV -> Supabase upsert)
 *
 * Usage:
 *   set -a && source .env.local && set +a
 *   node scripts/import_vocab_csv.mjs curio_vocab_50_enriched.csv --batch-size 25 --dry-run
 *   node scripts/import_vocab_csv.mjs curio_vocab_50_enriched.csv --batch-size 25
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const args = process.argv.slice(2);
const csvPath = args.find((a) => !a.startsWith('--')) || 'curio_vocab_50_enriched.csv';
const dryRun = args.includes('--dry-run');
const batchFlagIdx = args.indexOf('--batch-size');
const batchSize = batchFlagIdx >= 0 ? Math.max(1, Number(args[batchFlagIdx + 1]) || 25) : 25;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in environment.');
  process.exit(1);
}

function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function parseCsv(rawText) {
  const text = rawText.replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (vals[idx] ?? '').trim();
    });
    return row;
  });
}

function buildNodes(row) {
  const nodes = [];
  if (row.trap_word) {
    nodes.push({
      word: row.trap_word,
      thai: 'คำแฝด/ตัวลวงที่มักสับสน',
      relation: 'trap',
    });
  }
  nodes.push({
    word: row.word,
    thai: row.thai,
    relation: 'family',
  });
  return nodes;
}

function buildRootTree(row) {
  const rootToken = row.word.replace(/\s+/g, '-').toLowerCase();
  return {
    root: rootToken,
    meaning_th: row.thai,
    relatives: [
      { word: row.word, thai: row.thai },
      ...(row.trap_word ? [{ word: row.trap_word, thai: 'คู่เทียบคำลวง (ตรวจความหมายเพิ่ม)' }] : []),
    ],
  };
}

function buildCloze(row, allRows) {
  const csvOptions = [row.opt_1, row.opt_2, row.opt_3, row.opt_4]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  if (row.cloze_sentence && csvOptions.length === 4) {
    const idx = Number(row.answer_index);
    return {
      sentence: row.cloze_sentence,
      options: csvOptions,
      answer_index: Number.isInteger(idx) && idx >= 0 && idx <= 3 ? idx : 0,
      explanation_th: row.exp_th || row.trap_pair || `คำตอบที่ถูกต้องคือ ${row.word}`,
      explanation_en: row.exp_en || row.trap_pair || `Correct answer is ${row.word}.`,
    };
  }

  // Fallback for rows that have not filled enriched cloze columns yet
  const distractors = allRows
    .filter((r) => r.word.toLowerCase() !== row.word.toLowerCase())
    .map((r) => r.word);
  const picked = [row.trap_word, ...distractors]
    .filter(Boolean)
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i)
    .slice(0, 3);
  const options = [row.word, ...picked].sort((a, b) => a.localeCompare(b));
  const answerIndex = options.findIndex((o) => o.toLowerCase() === row.word.toLowerCase());

  return {
    sentence: `Exam context (${row.exam}): Choose the best fit for "_______" — ${row.thai}.`,
    options,
    answer_index: Math.max(0, answerIndex),
    explanation_th: row.trap_pair || `คำตอบที่ถูกต้องคือ ${row.word}`,
    explanation_en: row.trap_pair || `Correct answer is ${row.word}.`,
  };
}

async function main() {
  const absPath = path.resolve(process.cwd(), csvPath);
  const raw = fs.readFileSync(absPath, 'utf8');
  const rows = parseCsv(raw);
  if (rows.length === 0) {
    console.error('No rows found in CSV:', absPath);
    process.exit(1);
  }

  const records = rows.map((row) => ({
    id: row.id,
    exam: row.exam,
    tier: row.tier === 'pro' ? 'pro' : 'free',
    word: row.word,
    pos: row.pos || 'n.',
    ipa: row.ipa || '',
    thai: row.thai,
    trap_pair: row.trap_pair || '',
    nodes: buildNodes(row),
    root_tree: buildRootTree(row),
    cloze: buildCloze(row, rows),
  }));

  console.log(`Prepared ${records.length} records from ${csvPath} (batchSize=${batchSize}, dryRun=${dryRun}).`);

  if (dryRun) {
    console.log('Sample payload[0]:', JSON.stringify(records[0], null, 2));
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  for (let i = 0; i < records.length; i += batchSize) {
    const chunk = records.slice(i, i + batchSize);
    const { error } = await supabase
      .from('vocab_items')
      .upsert(chunk, { onConflict: 'id' });

    if (error) {
      console.error(`Batch ${Math.floor(i / batchSize) + 1} failed:`, error.message);
      process.exit(1);
    }
    console.log(`Upserted batch ${Math.floor(i / batchSize) + 1} (${chunk.length} items).`);
  }

  console.log('Done! All vocab items upserted to Supabase.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
