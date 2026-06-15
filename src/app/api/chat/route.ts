import { db } from '@/db';
import { chatMessages, conversations, byuhChunks } from '@/db/schema';
import { openai } from '@ai-sdk/openai';
import { streamText, embed } from 'ai';
import { sql, eq } from 'drizzle-orm';

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const { prompt, conversationId } = await req.json();

    if (!prompt || !conversationId) {
      return new Response('Missing required prompt or conversationId', { status: 400 });
    }

    // 1. Generate a vector embedding for the user's latest search prompt
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-3-small'),
      value: prompt,
    });

    // 2. Perform a mathematical Cosine Similarity search against our scraped chunks
    // The `<->` operator measures distance, so 1 - distance = similarity match score
    const similarityThreshold = 0.5; 
    const matchingChunks = await db
      .select({
        content: byuhChunks.content,
        title: byuhChunks.title,
        url: byuhChunks.url,
        similarity: sql<number>`1 - (${byuhChunks.embedding} <=> ${sql`array[${sql.raw(embedding.join(','))}]::vector`})`
      })
      .from(byuhChunks)
      .where(sql`1 - (${byuhChunks.embedding} <=> ${sql`array[${sql.raw(embedding.join(','))}]::vector`}) > ${similarityThreshold}`)
      .orderBy(sql`${byuhChunks.embedding} <=> ${sql`array[${sql.raw(embedding.join(','))}]::vector`}`)
      .limit(5);

    // 3. Construct the dynamic system instruction prompt injected with the retrieved context
    const contextText = matchingChunks.length > 0 
      ? matchingChunks.map(c => `[Source: ${c.title} (${c.url})]\n${c.content}`).join('\n\n')
      : "No direct reference found on the official site.";

    const systemPrompt = `You are an official, highly accurate AI Admissions Assistant for Brigham Young University-Hawaii (BYU-Hawaii). 
Your objective is to assist prospective students, applicants, and visitors with clear, encouraging, and accurate answers grounded strictly in official data.

CRITICAL INSTRUCTIONS:
- Answer the user's question using ONLY the provided official context blocks below.
- If the answer cannot be found or reasonably inferred from the context, state politely that you don't have that specific information and guide them to contact the Admissions Office directly.
- Formulate answers beautifully using clean Markdown styling (bullet points, bold text, clean spacing).
- Always maintain a warm, welcoming spirit representing BYU-Hawaii.

OFFICIAL RETRIEVED ADMISSIONS CONTEXT:
${contextText}`;

    // 4. Save the user's incoming message to the relational chat history table
    await db.insert(chatMessages).values({
      conversationId,
      role: 'user',
      content: prompt,
    });

    // 5. Use the Vercel AI SDK to stream the response back to the client in real time
    const result = streamText({
      model: openai('gpt-4o-mini'), // Highly cost-efficient, lightning-fast processing
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      onFinish: async (event) => {
        try {
          // Save the completed assistant response to our chat database history
          await db.insert(chatMessages).values({
            conversationId,
            role: 'assistant',
            content: event.text,
          });
        } catch (dbErr) {
          console.error('Failed to log AI response stream to database:', dbErr);
        }
      }
    });

    return result.toTextStreamResponse();

  } catch (error) {
    console.error('Critical Chat API Route Error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}