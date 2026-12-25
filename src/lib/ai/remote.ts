import type {
  Citation,
  GeneratedDraft,
  GeneratedTone,
  NoticeExtraction,
  PolicyAnswer,
  SourceChunk,
  SourceDocument,
} from '../../types';
import { searchChunks } from './localPolicy';
import { getGeminiKey, subscribeGeminiKey } from './byok';
import { uid, truncate } from '../utils';
import { STATIC_DEMO } from '../deployment';
import { useAppStore } from '../../store/useAppStore';

export type AiTask = 'docGenerate' | 'policyAsk' | 'noticeExtract' | 'briefingGenerate';

export interface AiStatus {
  configured: boolean;
  mode: 'remote' | 'local';
  model: string;
  tasks: string[];
  provider?: string;
  requiresUserKey?: boolean;
  keyPresent?: boolean;
  serverAvailable?: boolean;
}

export interface AiUsage {
  tokensIn: number;
  tokensOut: number;
}

export interface AiEvidence {
  sourceId: string;
  title: string;
  clause?: string;
  page?: number;
  text: string;
}

export interface RemoteResult<T> {
  data: T;
  usage: AiUsage;
  model: string;
  provider: string;
}

export class RemoteAiError extends Error {
  code: string;
  status: number;
  retryable: boolean;

  constructor(code: string, message: string, status = 0, retryable = false) {
    super(message);
    this.name = 'RemoteAiError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

const LOCAL_STATUS: AiStatus = {
  configured: false,
  mode: 'local',
  model: 'local-rule-v1',
  tasks: [],
  provider: 'local',
  requiresUserKey: true,
  keyPresent: false,
  serverAvailable: false,
};

interface ServerAiCapability {
  available: boolean;
  provider: string;
  model: string;
  requiresUserKey: boolean;
  tasks: string[];
}

let capability: ServerAiCapability | null = null;
let capabilityFailed = false;
let capabilityPromise: Promise<AiStatus> | null = null;
let statusCache: AiStatus | null = null;
const statusListeners = new Set<(status: AiStatus) => void>();

function currentUserUid(): string | null {
  return useAppStore.getState().session?.uid ?? null;
}

function buildEffectiveStatus(): AiStatus {
  if (STATIC_DEMO) return LOCAL_STATUS;
  const keyPresent = Boolean(getGeminiKey(currentUserUid()));
  const serverAvailable = Boolean(capability?.available) && !capabilityFailed;
  const configured = serverAvailable && keyPresent;
  return {
    configured,
    mode: configured ? 'remote' : 'local',
    model: serverAvailable && capability ? capability.model : 'local-rule-v1',
    tasks: capability?.tasks ?? [],
    provider: serverAvailable && capability ? capability.provider : 'local',
    requiresUserKey: true,
    keyPresent,
    serverAvailable,
  };
}

function publishStatus(next: AiStatus): AiStatus {
  statusCache = next;
  for (const listener of statusListeners) listener(next);
  return next;
}

function publishCurrent(): AiStatus {
  return publishStatus(buildEffectiveStatus());
}

subscribeGeminiKey(() => {
  if (statusCache || capability) publishCurrent();
});

export function subscribeAiStatus(listener: (status: AiStatus) => void): () => void {
  statusListeners.add(listener);
  listener(getCachedAiStatus());
  return () => statusListeners.delete(listener);
}

export function getCachedAiStatus(): AiStatus {
  return statusCache ?? buildEffectiveStatus();
}

export function markRemoteUnavailable(): void {
  capabilityFailed = true;
  publishCurrent();
}

export async function getAiStatus(force = false): Promise<AiStatus> {
  if (STATIC_DEMO) return LOCAL_STATUS;
  if (!force && capability && !capabilityFailed) return publishCurrent();
  if (!force && capabilityPromise) return capabilityPromise;
  capabilityPromise = (async () => {
    try {
      const response = await fetch('/api/ai', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('status unavailable');
      const payload = (await response.json()) as Partial<ServerAiCapability>;
      capability = {
        available: Boolean(payload.available),
        provider: typeof payload.provider === 'string' ? payload.provider : 'gemini',
        model: typeof payload.model === 'string' ? payload.model : 'gemini-3.5-flash-lite',
        requiresUserKey: payload.requiresUserKey !== false,
        tasks: Array.isArray(payload.tasks) ? payload.tasks : [],
      };
      capabilityFailed = false;
      return publishCurrent();
    } catch {
      capabilityFailed = true;
      return publishCurrent();
    } finally {
      capabilityPromise = null;
    }
  })();
  return capabilityPromise;
}

export async function verifyGeminiApiKey(apiKey: string): Promise<{ ok: boolean; model: string }> {
  if (STATIC_DEMO) {
    throw new RemoteAiError('AI_STATIC_DEMO', '정적 데모에서는 원격 AI를 사용하지 않습니다.', 0, false);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let response: Response;
  try {
    response = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-byok-gemini-key': apiKey.trim() },
      body: JSON.stringify({ task: 'verifyKey' }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new RemoteAiError('AI_TIMEOUT', '연결 확인 시간이 초과되었어요.', 504, true);
    }
    throw new RemoteAiError('AI_UNAVAILABLE', 'AI 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 503, true);
  } finally {
    clearTimeout(timer);
  }
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; model?: string; error?: { code?: string; message?: string; retryable?: boolean } }
    | null;
  if (!response.ok) {
    const error = payload?.error;
    throw new RemoteAiError(
      error?.code ?? 'AI_FAILED',
      error?.message ?? 'Gemini API 키를 확인하지 못했어요.',
      response.status,
      Boolean(error?.retryable),
    );
  }
  return {
    ok: Boolean(payload?.ok),
    model: typeof payload?.model === 'string' ? payload.model : 'gemini-3.5-flash-lite',
  };
}

export function remoteFailureNotice(
  error: unknown,
  fallbackMessage: string,
): { title: string; message: string } {
  if (error instanceof RemoteAiError) {
    if (error.code === 'AI_AUTH' || error.code === 'AI_KEY_REQUIRED' || error.code === 'AI_KEY_INVALID') {
      return {
        title: 'Gemini API 키를 확인해 주세요',
        message: `${error.message} ${fallbackMessage}`,
      };
    }
    if (error.code === 'AI_BUSY' || error.code === 'AI_RATE_LIMIT') {
      return {
        title: 'Gemini 요청 한도에 도달했어요',
        message: `${error.message} ${fallbackMessage}`,
      };
    }
  }
  return { title: '원격 AI가 잠시 불안정합니다', message: fallbackMessage };
}

export async function remoteRequest<T>(task: AiTask, input: unknown): Promise<RemoteResult<T>> {
  if (STATIC_DEMO) {
    throw new RemoteAiError('AI_STATIC_DEMO', '정적 데모에서는 원격 AI를 사용하지 않습니다.', 0, false);
  }
  const apiKey = getGeminiKey(currentUserUid());
  if (!apiKey) {
    throw new RemoteAiError('AI_KEY_REQUIRED', '설정 → AI 사용량에서 Gemini API 키를 먼저 연결해 주세요.', 401, false);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 130000);
  let response: Response;
  try {
    response = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-byok-gemini-key': apiKey,
      },
      body: JSON.stringify({ task, input }),
      signal: controller.signal,
    });
  } catch (error) {
    markRemoteUnavailable();
    if (error instanceof Error && error.name === 'AbortError') {
      throw new RemoteAiError('AI_TIMEOUT', '문서를 읽는 데 시간이 걸리고 있어요.', 504, true);
    }
    throw new RemoteAiError('AI_UNAVAILABLE', 'AI 데스크에 연결하지 못했습니다.', 503, true);
  } finally {
    clearTimeout(timer);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string; retryable?: boolean } } | null)?.error;
    if (response.status === 503 || error?.code === 'AI_UNAVAILABLE') {
      markRemoteUnavailable();
    }
    throw new RemoteAiError(
      error?.code ?? 'AI_FAILED',
      error?.message ?? 'AI가 응답하지 못했습니다.',
      response.status,
      Boolean(error?.retryable),
    );
  }
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    throw new RemoteAiError('AI_BAD_JSON', 'AI 응답을 이해하지 못했습니다.', 502, true);
  }
  const result = payload as { data: T; usage?: Partial<AiUsage>; model?: string; provider?: string };
  return {
    data: result.data,
    usage: {
      tokensIn: Number(result.usage?.tokensIn ?? 0),
      tokensOut: Number(result.usage?.tokensOut ?? 0),
    },
    model: typeof result.model === 'string' ? result.model : 'unknown',
    provider: typeof result.provider === 'string' ? result.provider : 'gemini',
  };
}

export function buildEvidence(
  query: string,
  chunks: SourceChunk[],
  sources: SourceDocument[],
  limit = 6,
): AiEvidence[] {
  return searchChunks(query, chunks, sources, limit).map((item) => ({
    sourceId: item.source.id,
    title: item.source.title,
    clause: item.chunk.clause,
    page: item.chunk.page,
    text: truncate(item.chunk.text, 2400),
  }));
}

interface RemoteDraftData {
  titleOptions?: string[];
  title?: string;
  topic?: string;
  contentMarkdown?: string;
  schedule?: Array<{ date: string; item: string; note?: string }>;
  budget?: Array<{ item: string; amount: number; note?: string }>;
  attachments?: string[];
  citations?: Array<{ sourceId: string; title?: string; clause?: string; page?: number; quote: string }>;
  checklist?: Array<{ label: string; required?: boolean }>;
  notes?: string[];
  toneVariants?: Array<{ tone: 'formal' | 'concise' | 'warm'; label: string; body: string }>;
}

export interface GenerateDraftRemoteInput {
  type: 'plan' | 'report' | 'draft' | 'letter' | 'notice';
  templateTitle: string;
  requiredSections: string[];
  schoolName: string;
  teacherName?: string;
  memo: string;
  sensitivity: 'green' | 'yellow' | 'red';
  tone?: 'formal' | 'concise' | 'warm';
  evidence: AiEvidence[];
}

export async function generateDraftRemote(input: GenerateDraftRemoteInput): Promise<RemoteResult<GeneratedDraft>> {
  const response = await remoteRequest<RemoteDraftData>('docGenerate', input);
  const data = response.data;
  const titleOptions = (data.titleOptions ?? []).filter(Boolean);
  const title = data.title ?? titleOptions[0] ?? input.templateTitle;
  const citations: Citation[] = (data.citations ?? []).map((item) => ({
    sourceId: item.sourceId,
    title: item.title ?? '',
    clause: item.clause,
    page: item.page,
    quote: item.quote,
  }));
  const tones: GeneratedTone[] | undefined = data.toneVariants?.map((tone) => ({
    tone: tone.tone,
    label: tone.label,
    body: tone.body,
  }));
  const draft: GeneratedDraft = {
    titleOptions: titleOptions.length ? titleOptions.slice(0, 3) : [title],
    title,
    topic: data.topic ?? input.templateTitle,
    contentMarkdown: data.contentMarkdown ?? `# ${title}\n`,
    schedule: (data.schedule ?? []).map((item) => ({ date: item.date, item: item.item, note: item.note })),
    budget: (data.budget ?? []).map((item) => ({ item: item.item, amount: item.amount, note: item.note })),
    attachments: data.attachments ?? [],
    citations,
    checklist: (data.checklist ?? []).map((item) => ({
      id: uid('chk'),
      label: item.label,
      checked: false,
      required: Boolean(item.required),
    })),
    notes: data.notes ?? [],
    toneVariants: tones,
  };
  return { ...response, data: draft };
}

export interface AskPolicyRemoteInput {
  question: string;
  sensitivity?: 'green' | 'yellow' | 'red';
  evidence: AiEvidence[];
}

export async function askPolicyRemote(input: AskPolicyRemoteInput): Promise<RemoteResult<PolicyAnswer>> {
  const response = await remoteRequest<PolicyAnswer>('policyAsk', {
    question: input.question,
    sensitivity: input.sensitivity ?? 'green',
    evidence: input.evidence,
  });
  return response;
}

export interface ExtractNoticeRemoteInput {
  title: string;
  publisher?: string;
  receivedAt?: string;
  rawText: string;
  sensitivity: 'green' | 'yellow' | 'red';
  dateCandidates: Array<{ date: string; time?: string; quote?: string }>;
}

interface RemoteNoticeData {
  noticeTitle?: string;
  publisher?: string;
  receivedAt?: string;
  tasks?: Array<{
    title: string;
    dueDate: string;
    dueTime?: string;
    submissionTo?: string;
    format?: string;
    requiredDocuments?: string[];
    priority: 'high' | 'medium' | 'low';
    sourceQuote: string;
  }>;
  ambiguities?: string[];
}

export async function extractNoticeRemote(
  input: ExtractNoticeRemoteInput,
  base: { receivedAt: string; publisher: string; dateCandidates: NoticeExtraction['dateCandidates'] },
): Promise<RemoteResult<NoticeExtraction>> {
  const response = await remoteRequest<RemoteNoticeData>('noticeExtract', input);
  const data = response.data;
  return {
    ...response,
    data: {
      noticeTitle: data.noticeTitle ?? input.title,
      publisher: data.publisher ?? base.publisher,
      receivedAt: data.receivedAt ?? base.receivedAt,
      tasks: (data.tasks ?? []).map((task) => ({
        title: task.title,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        submissionTo: task.submissionTo,
        format: task.format,
        requiredDocuments: task.requiredDocuments ?? [],
        priority: task.priority,
        sourceQuote: task.sourceQuote,
      })),
      dateCandidates: base.dateCandidates,
      ambiguities: data.ambiguities ?? [],
    },
  };
}

export interface BriefingRemoteInput {
  weekLabel: string;
  dueThisWeek: Array<{ title: string; dueDate: string; dueTime?: string; owner?: string }>;
  delayed: Array<{ title: string; dueDate: string; owner?: string }>;
  nextWeek: Array<{ title: string; dueDate: string; owner?: string }>;
  docsMissing: Array<{ title: string; dueDate: string; owner?: string }>;
  byOwner: Array<{ name: string; count: number; high: number }>;
}

export async function generateBriefingRemote(input: BriefingRemoteInput): Promise<RemoteResult<{ narrative: string; highlights?: string[] }>> {
  return remoteRequest('briefingGenerate', input);
}

export function isRemoteSettingActive(aiProvider: 'auto' | 'local' | undefined, status: AiStatus): boolean {
  return (aiProvider ?? 'auto') !== 'local' && status.configured;
}

export function shouldFallbackToLocal(error: unknown): boolean {
  if (!(error instanceof RemoteAiError)) return true;
  return !['AI_SENSITIVITY_BLOCKED'].includes(error.code);
}
