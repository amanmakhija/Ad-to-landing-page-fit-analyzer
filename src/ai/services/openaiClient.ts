import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { aiAnalysisSchema, type AiAnalysis } from "@/ai/schemas/analysis";
import { SYSTEM_INSTRUCTIONS, buildUserContent } from "./promptBuilder";
import type { AnalysisContext } from "./contextBuilder";

const MODEL = process.env.OPENAI_MODEL ?? "gpt-4.1";

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured on the server.");
  }
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

export interface StreamAnalysisResult {
  /** Async iterable of raw JSON text deltas, useful for live "thinking" UI. */
  textStream: AsyncGenerator<string>;
  /** Resolves once the stream completes, with the schema-validated analysis. */
  final: Promise<AiAnalysis>;
}

/**
 * Streams the comparison analysis from the OpenAI Responses API.
 * The model's raw JSON text streams to the caller (for a live progress
 * indicator); the fully assembled object is validated against
 * aiAnalysisSchema before being trusted anywhere downstream.
 */
export function streamAnalysis(ctx: AnalysisContext): StreamAnalysisResult {
  const openai = getClient();

  const responseStream = openai.responses.stream({
    model: MODEL,
    instructions: SYSTEM_INSTRUCTIONS,
    input: [
      {
        role: "user",
        content: buildUserContent(ctx) as never,
      },
    ],
    text: {
      format: zodTextFormat(aiAnalysisSchema, "fit_analysis"),
    },
  });

  async function* textStream(): AsyncGenerator<string> {
    for await (const event of responseStream) {
      if (event.type === "response.output_text.delta") {
        yield event.delta;
      }
      if (event.type === "error") {
        throw new Error(event.message ?? "The model returned an error.");
      }
    }
  }

  const final = (async (): Promise<AiAnalysis> => {
    const response = await responseStream.finalResponse();
    const parsed = response.output_parsed;
    if (!parsed) {
      throw new Error("The model did not return a parseable analysis.");
    }
    // Belt-and-suspenders: re-validate even though output_parsed already
    // went through the zod text format.
    return aiAnalysisSchema.parse(parsed);
  })();

  return { textStream: textStream(), final };
}
