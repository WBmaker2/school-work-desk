export interface AiEvidenceInput {
  sourceId: string;
  title: string;
  clause?: string;
  page?: number;
  text: string;
}

export function redSignalsFor(text: string): string[];
export function maskForRemote(input: string): { text: string; changed: boolean };
export function policyGuard(question: string): any;
export function quoteInEvidence(quote: string, text: string): boolean;
export function sanitizeCitations(
  citations: unknown[],
  evidence: AiEvidenceInput[],
  options?: { fillTitle?: boolean },
): any[];
export function sanitizeDocResult(data: Record<string, unknown>, input: Record<string, unknown>): any;
export function sanitizePolicyResult(data: Record<string, unknown>, input: Record<string, unknown>): any;
export function sanitizeNoticeResult(data: Record<string, unknown>, input: Record<string, unknown>): any;
export function handleAiRequest(req: unknown, res: unknown): Promise<void>;
