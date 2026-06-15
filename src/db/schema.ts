import { customType, integer, serial, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { pgTable } from 'drizzle-orm/pg-core';

// Custom pgvector type mapping (1536 dimensions for OpenAI text-embedding-3-small)
const vector = customType<{ data: number[]; driverData: string }>({
  dataType() { return 'vector(1536)'; },
  fromDriver(value: string): number[] {
    return value.slice(1, -1).split(',').map(Number);
  },
  toDriver(value: number[]): string {
    return '[' + value.join(',') + ']';
  }
});

// Table to store scraped text chunks and their matching mathematical vector embeddings
export const byuhChunks = pgTable('byuh_chunks', {
  id: serial('id').primaryKey(),
  url: text('url').notNull(),
  title: text('title').notNull().default(''),
  content: text('content').notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  embedding: vector('embedding'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Table to track anonymous visitor sessions
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Table to group individual chat message threads
export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('session_id').notNull().references(() => sessions.id),
  title: text('title').notNull().default('New conversation'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Table to store every single message exchange within a thread
export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  role: text('role').notNull(), // 'user' or 'assistant'
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
