import { NextRequest } from "next/server";
import { LLMConfig } from "@/types";
import { streamChat, getProviderDefaults } from "@/lib/llm";

function sseChunk(data: object): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: NextRequest) {
  const { systemPrompt, conversationHistory, userMessage, llmConfig } =
    (await req.json()) as {
      systemPrompt: string;
      conversationHistory: string;
      userMessage: string;
      llmConfig: LLMConfig;
    };

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(sseChunk(data)));
      };

      const config: LLMConfig = {
        ...llmConfig,
        baseUrl:
          llmConfig.baseUrl || getProviderDefaults(llmConfig.provider).baseUrl,
      };

      const messages: Array<{
        role: "system" | "user" | "assistant";
        content: string;
      }> = [
        { role: "system", content: systemPrompt },
        ...(conversationHistory
          ? [{ role: "user" as const, content: conversationHistory }]
          : []),
        { role: "user", content: userMessage },
      ];

      try {
        await streamChat(
          config,
          messages,
          (text) => send({ text }),
          () => send({ done: true }),
          (err) => send({ error: err }),
        );
      } catch (err) {
        send({
          error: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
