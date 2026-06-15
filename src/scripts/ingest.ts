import axios from 'axios';
import * as cheerio from 'cheerio';
import { db } from '../db';
import { byuhChunks } from '../db/schema';
import { openai } from '@ai-sdk/openai';
import { embed } from 'ai';
import { config } from 'dotenv';
import pLimit from 'p-limit';

config({ path: '.env' });

const START_URL = 'https://admissions.byuh.edu/';
const MAX_DEPTH = 2;

function splitIntoChunks(text: string, chunkSize = 1000, overlap = 200): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let i = 0;
  while (i < words.length) {
    const chunkWords = words.slice(i, i + chunkSize);
    chunks.push(chunkWords.join(' '));
    i += chunkSize - overlap;
    if (chunkWords.length < chunkSize) break;
  }
  return chunks;
}

async function scrapeAndIngest() {
  console.log('Starting web scraper and ingestion pipeline...');
  const visited = new Set<string>();
  const queue: { url: string; depth: number }[] = [{ url: START_URL, depth: 0 }];
  const limit = pLimit(3);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.url) || current.depth > MAX_DEPTH) continue;
    visited.add(current.url);

    try {
      console.log(`Scraping: ${current.url} (Depth: ${current.depth})`);
      const { data } = await axios.get(current.url, { timeout: 10000 });
      const $ = cheerio.load(data);

      $('script, style, nav, footer, header').remove();
      const title = $('title').text().trim() || 'BYU-Hawaii Admissions Page';
      const bodyText = $('body').text().replace(/\s+/g, ' ').trim();

      $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        if (href && href.startsWith('/') && !href.startsWith('//')) {
          const absoluteUrl = new URL(href, START_URL).toString();
          if (!visited.has(absoluteUrl)) {
            queue.push({ url: absoluteUrl, depth: current.depth + 1 });
          }
        }
      });

      const textChunks = splitIntoChunks(bodyText, 1000, 200);
      console.log(`Extracted ${textChunks.length} chunks from ${title}`);

      const tasks = textChunks.map((chunk, idx) => 
        limit(async () => {
          try {
            const { embedding } = await embed({
              model: openai.embedding('text-embedding-3-small'),
              value: chunk,
            });
            await db.insert(byuhChunks).values({
              url: current.url,
              title,
              content: chunk,
              chunkIndex: idx,
              embedding,
            });
          } catch (err) {
            console.error(`Error processing chunk ${idx}:`, err);
          }
        })
      );
      await Promise.all(tasks);
    } catch (error) {
      console.error(`Failed to crawl url ${current.url}:`, error);
    }
  }
  console.log('Ingestion pipeline execution complete!');
  process.exit(0);
}

scrapeAndIngest().catch((err) => {
  console.error('Fatal ingestion error:', err);
  process.exit(1);
});