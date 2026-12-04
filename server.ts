import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleGeminiError(res: express.Response, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return res.status(403).json({
      error: 'GEMINI_API_KEY_INVALID',
      message: 'APIキーが無効または権限がありません。AI Studio の Settings > Secrets パネルで GEMINI_API_KEY を確認してください。',
    });
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error: 'GEMINI_QUOTA_EXCEEDED',
      message: 'APIの利用上限（レート制限）に達しました。少し時間をおいて再試行してください。',
    });
  }
  return res.status(500).json({
    error: 'GEMINI_REQUEST_FAILED',
    message: 'AI生成処理中にエラーが発生しました。入力内容を確認して再試行してください。',
  });
}

// ============================================================================
// In-Memory Multi-Device Shared Rooms (Polls, Live Quizzes, Assignment Dropboxes)
// ============================================================================

interface PollOptionRoom {
  id: string;
  label: string;
  votes: number;
}

interface PollRoom {
  code: string;
  teacherSecret: string;
  question: string;
  allowMultiple: boolean;
  status: 'open' | 'closed';
  options: PollOptionRoom[];
  voterTokens: Set<string>;
  createdAt: string;
}

type QuestionType = '4択' | '2択' | '○×' | '記述' | '穴埋め' | '複数選択';

interface QuizQuestionRoom {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswers: string[];
  explanation: string;
  points: number;
  imageDataUrl?: string;
}

interface QuizAnswerDetail {
  questionId: string;
  answer: string | string[];
  isCorrect: boolean | null; // null means pending teacher review (記述)
  earnedPoints: number;
  maxPoints: number;
  teacherReviewed: boolean;
}

interface QuizResponseRoom {
  id: string;
  nickname: string;
  submittedAt: string;
  totalScore: number;
  maxScore: number;
  hasPendingEssay: boolean;
  details: QuizAnswerDetail[];
}

interface QuizRoom {
  code: string;
  teacherSecret: string;
  title: string;
  description: string;
  timeLimitMinutes: number;
  status: 'open' | 'closed';
  questions: QuizQuestionRoom[];
  responses: QuizResponseRoom[];
  createdAt: string;
}

interface AssignmentSubmissionRoom {
  id: string;
  studentName: string;
  attendanceNumber: string;
  textContent: string;
  fileName?: string;
  fileMimeType?: string;
  fileSize?: number;
  fileDataUrl?: string;
  submittedAt: string;
}

interface AssignmentRoom {
  code: string;
  teacherSecret: string;
  assignmentId: string;
  title: string;
  description: string;
  dueDate: string;
  className: string;
  status: 'open' | 'closed';
  submissions: AssignmentSubmissionRoom[];
  createdAt: string;
}

const pollRooms = new Map<string, PollRoom>();
const quizRooms = new Map<string, QuizRoom>();
const assignmentRooms = new Map<string, AssignmentRoom>();

// WebSocket room subscriptions: key = `${roomType}:${code}`
const wsSubscriptions = new Map<string, Set<WebSocket>>();

function broadcastRoom(roomType: string, code: string, event: string, payload: unknown) {
  const key = `${roomType}:${code.toUpperCase()}`;
  const clients = wsSubscriptions.get(key);
  if (!clients) return;
  const message = JSON.stringify({ event, payload, timestamp: new Date().toISOString() });
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}

function sanitizePollPublic(room: PollRoom) {
  return {
    code: room.code,
    question: room.question,
    allowMultiple: room.allowMultiple,
    status: room.status,
    options: room.options,
    totalVoters: room.voterTokens.size,
    createdAt: room.createdAt,
  };
}

function sanitizeQuizPublic(room: QuizRoom) {
  return {
    code: room.code,
    title: room.title,
    description: room.description,
    timeLimitMinutes: room.timeLimitMinutes,
    status: room.status,
    questions: room.questions.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      points: q.points,
      imageDataUrl: q.imageDataUrl,
    })),
    responseCount: room.responses.length,
    createdAt: room.createdAt,
  };
}

function sanitizeAssignmentPublic(room: AssignmentRoom) {
  return {
    code: room.code,
    title: room.title,
    description: room.description,
    dueDate: room.dueDate,
    className: room.className,
    status: room.status,
    submissionCount: room.submissions.length,
    createdAt: room.createdAt,
  };
}

function normalizeAnswerStr(v: string): string {
  return v.trim().replace(/\s+/g, ' ').toLowerCase();
}

// ============================================================================
// Validation Schemas
// ============================================================================

const createPollSchema = z.object({
  code: z.string().min(4).max(16),
  teacherSecret: z.string().min(8).max(128),
  question: z.string().min(1).max(300),
  allowMultiple: z.boolean().optional().default(false),
  options: z.array(z.object({ id: z.string().min(1), label: z.string().min(1).max(120) })).min(2).max(12),
});

const votePollSchema = z.object({
  optionIds: z.array(z.string().min(1)).min(1).max(12),
  voterToken: z.string().min(4).max(128),
});

const createQuizSchema = z.object({
  code: z.string().min(4).max(16),
  teacherSecret: z.string().min(8).max(128),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional().default(''),
  timeLimitMinutes: z.number().int().min(0).max(180).optional().default(0),
  questions: z.array(z.object({
    id: z.string().min(1),
    type: z.enum(['4択', '2択', '○×', '記述', '穴埋め', '複数選択']),
    prompt: z.string().min(1).max(1000),
    options: z.array(z.string().max(300)).max(10),
    correctAnswers: z.array(z.string().max(500)).max(10),
    explanation: z.string().max(1000).optional().default(''),
    points: z.number().int().min(1).max(100),
    imageDataUrl: z.string().max(2_000_000).optional(),
  })).min(1).max(100),
});

const submitQuizSchema = z.object({
  nickname: z.string().trim().min(1).max(60),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
});

const createAssignmentRoomSchema = z.object({
  code: z.string().min(4).max(16),
  teacherSecret: z.string().min(8).max(128),
  assignmentId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().default(''),
  dueDate: z.string().max(40).optional().default(''),
  className: z.string().max(100).optional().default(''),
});

const ALLOWED_SUBMISSION_EXTS = new Set(['pdf', 'docx', 'pptx', 'xlsx', 'png', 'jpg', 'jpeg', 'txt']);

const submitAssignmentSchema = z.object({
  studentName: z.string().trim().min(1).max(80),
  attendanceNumber: z.string().trim().max(20).optional().default(''),
  textContent: z.string().max(10000).optional().default(''),
  fileName: z.string().max(200).optional(),
  fileMimeType: z.string().max(120).optional(),
  fileSize: z.number().int().min(0).max(3 * 1024 * 1024).optional(),
  fileDataUrl: z.string().max(4_500_000).optional(),
});

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  app.use(express.json({ limit: '8mb' }));

  // WebSocket Server
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
    // Let Vite HMR or other paths pass/ignore cleanly
  });

  wss.on('connection', (ws, request) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    const roomType = reqUrl.searchParams.get('roomType') || '';
    const code = (reqUrl.searchParams.get('code') || '').toUpperCase();
    if (!roomType || !code) {
      ws.close();
      return;
    }
    const key = `${roomType}:${code}`;
    if (!wsSubscriptions.has(key)) {
      wsSubscriptions.set(key, new Set());
    }
    wsSubscriptions.get(key)!.add(ws);

    ws.on('close', () => {
      const set = wsSubscriptions.get(key);
      if (set) {
        set.delete(ws);
        if (set.size === 0) wsSubscriptions.delete(key);
      }
    });
  });

  // --------------------------------------------------------------------------
  // Health & AI Status
  // --------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'local-hybrid' });
  });

  app.get('/api/ai/status', (_req, res) => {
    const client = getGeminiClient();
    res.json({
      available: Boolean(client),
      model: GEMINI_MODEL,
      message: client
        ? 'Gemini API が利用可能です。'
        : '環境変数 GEMINI_API_KEY が未設定のため、AI生成機能は利用できません。',
    });
  });

  // --------------------------------------------------------------------------
  // AI Teaching Assistant Endpoints
  // --------------------------------------------------------------------------
  app.post('/api/ai/lesson-plan', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'GEMINI_API_KEY が設定されていないため、AI授業案生成を利用できません。',
      });
    }
    const schema = z.object({
      subject: z.string().min(1).max(80),
      grade: z.string().min(1).max(40),
      unit: z.string().min(1).max(160),
      durationMinutes: z.number().int().min(10).max(180),
      objective: z.string().max(400).optional().default(''),
      understandingLevel: z.string().max(80).optional().default('標準'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '入力項目を確認してください。' });
    }
    const { subject, grade, unit, durationMinutes, objective, understandingLevel } = parsed.data;
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `教科: ${subject}\n学年: ${grade}\n単元: ${unit}\n授業時間: ${durationMinutes}分\n授業目標: ${objective || '単元の本質的な理解'}\n生徒の理解度: ${understandingLevel}\n\n上記の条件で、日本の学校現場でそのまま使える実践的な授業指導案を日本語で作成してください。時間配分の合計は${durationMinutes}分に合わせてください。`,
        config: {
          systemInstruction: 'あなたは日本の高校・中学・小学の授業設計に精通した熟練の教育コンサルタントです。先生が生徒の主体性を引き出せる具体的な授業案を作成してください。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
              intro: { type: Type.STRING },
              development: { type: Type.STRING },
              activity: { type: Type.STRING },
              summary: { type: Type.STRING },
              materials: { type: Type.ARRAY, items: { type: Type.STRING } },
              timeAllocation: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    phase: { type: Type.STRING },
                    minutes: { type: Type.INTEGER },
                    detail: { type: Type.STRING },
                  },
                },
              },
              evaluationMethod: { type: Type.STRING },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  app.post('/api/ai/worksheet', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'GEMINI_API_KEY が設定されていないため、AIプリント作成を利用できません。',
      });
    }
    const schema = z.object({
      subject: z.string().min(1).max(80),
      grade: z.string().min(1).max(40),
      unit: z.string().min(1).max(160),
      questionCount: z.number().int().min(1).max(20),
      difficulty: z.enum(['基礎', '標準', '応用']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '入力項目を確認してください。' });
    }
    const { subject, grade, unit, questionCount, difficulty } = parsed.data;
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `教科: ${subject} / 学年: ${grade} / 単元: ${unit} / 問題数: ${questionCount}問 / 難易度: ${difficulty}\n授業用ワークシート（プリント）の問題と、別冊の解答・解説を日本語で生成してください。`,
        config: {
          systemInstruction: 'あなたは正確な教材を作成するベテラン教員です。数学・理科の計算や国語・英語・社会の知識に誤りがないよう慎重に作成してください。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              instructions: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    prompt: { type: Type.STRING },
                    hint: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  app.post('/api/ai/quiz', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'GEMINI_API_KEY が設定されていないため、AI問題生成を利用できません。',
      });
    }
    const schema = z.object({
      sourceText: z.string().min(10).max(8000),
      questionCount: z.number().int().min(1).max(15),
      preferredType: z.enum(['ミックス', '4択', '2択', '○×', '穴埋め', '記述']).optional().default('ミックス'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '教材テキストは10文字以上入力してください。' });
    }
    const { sourceText, questionCount, preferredType } = parsed.data;
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `以下の教材テキストから理解度確認クイズを${questionCount}問生成してください。形式希望: ${preferredType}。\n\n【教材テキスト】\n${sourceText}`,
        config: {
          systemInstruction: 'typeは必ず "4択", "2択", "○×", "記述", "穴埋め" のいずれかにしてください。"○×"のoptionsは["○","×"]、"4択"は4つの選択肢、"2択"は2つの選択肢、"穴埋め"と"記述"はoptionsを空配列[]にしてください。correctAnswersは配列で正解文字列を入れてください。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    explanation: { type: Type.STRING },
                    points: { type: Type.INTEGER },
                  },
                },
              },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  app.post('/api/ai/presentation', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'GEMINI_API_KEY が設定されていないため、AIスライド構成生成を利用できません。',
      });
    }
    const schema = z.object({
      subject: z.string().min(1).max(80),
      topic: z.string().min(1).max(200),
      slideCount: z.number().int().min(3).max(15),
      audience: z.string().max(60).optional().default('高校生'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '入力項目を確認してください。' });
    }
    const { subject, topic, slideCount, audience } = parsed.data;
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `教科: ${subject} / テーマ: ${topic} / 対象: ${audience} / スライド枚数: ${slideCount}枚\nプロジェクター投影で見やすい授業用スライド構成を作成してください。`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    slideNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                    diagramIdea: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    summary: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  app.post('/api/ai/explain', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'GEMINI_API_KEY が設定されていないため、AI解説生成を利用できません。',
      });
    }
    const schema = z.object({
      concept: z.string().min(2).max(3000),
      targetLevel: z.string().max(60).optional().default('高校生'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '解説したい内容を入力してください。' });
    }
    const { concept, targetLevel } = parsed.data;
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `対象: ${targetLevel}\n以下の難しい概念・文章を、授業でそのまま説明できる分かりやすい言葉と身近な例えに噛み砕いて解説してください。\n\n${concept}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              simpleExplanation: { type: Type.STRING },
              analogy: { type: Type.STRING },
              stepByStep: { type: Type.ARRAY, items: { type: Type.STRING } },
              commonMisconception: { type: Type.STRING },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  app.post('/api/ai/writing', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'GEMINI_API_KEY が設定されていないため、AI文章支援を利用できません。',
      });
    }
    const schema = z.object({
      mode: z.enum(['授業案の改善', '問題文の修正', '教材の文章作成', 'プリントの文章作成']),
      draft: z.string().min(2).max(6000),
      instruction: z.string().max(400).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '文章を入力してください。' });
    }
    const { mode, draft, instruction } = parsed.data;
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `作業種別: ${mode}\n追加指示: ${instruction || 'より明確で生徒に伝わりやすい表現に整えてください。'}\n\n【元の文章・テーマ】\n${draft}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              revisedText: { type: Type.STRING },
              improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              teacherNote: { type: Type.STRING },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // Classroom Poll Endpoints
  // --------------------------------------------------------------------------
  app.post('/api/rooms/polls', (req, res) => {
    const parsed = createPollSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '投票データの形式が正しくありません。' });
    }
    const code = parsed.data.code.toUpperCase();
    const existing = pollRooms.get(code);
    if (existing && existing.teacherSecret !== parsed.data.teacherSecret) {
      return res.status(409).json({ error: 'ROOM_CONFLICT', message: '同じ参加コードが既に使用されています。' });
    }
    const room: PollRoom = {
      code,
      teacherSecret: parsed.data.teacherSecret,
      question: parsed.data.question,
      allowMultiple: parsed.data.allowMultiple,
      status: 'open',
      options: parsed.data.options.map((o) => ({ id: o.id, label: o.label, votes: 0 })),
      voterTokens: new Set(),
      createdAt: new Date().toISOString(),
    };
    pollRooms.set(code, room);
    const pub = sanitizePollPublic(room);
    broadcastRoom('poll', code, 'poll:updated', pub);
    res.json(pub);
  });

  app.get('/api/rooms/polls/:code', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = pollRooms.get(code);
    if (!room) {
      return res.status(404).json({ error: 'NOT_FOUND', message: '指定された投票ルームが見つかりません。' });
    }
    res.json(sanitizePollPublic(room));
  });

  app.post('/api/rooms/polls/:code/vote', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = pollRooms.get(code);
    if (!room) {
      return res.status(404).json({ error: 'NOT_FOUND', message: '投票ルームが見つかりません。' });
    }
    if (room.status !== 'open') {
      return res.status(400).json({ error: 'POLL_CLOSED', message: 'この投票は締め切られています。' });
    }
    const parsed = votePollSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '選択肢を選んでください。' });
    }
    if (room.voterTokens.has(parsed.data.voterToken)) {
      return res.status(409).json({ error: 'ALREADY_VOTED', message: 'この端末からは既に投票済みです。' });
    }
    const selectedIds = room.allowMultiple ? Array.from(new Set(parsed.data.optionIds)) : [parsed.data.optionIds[0]];
    const validIds = new Set(room.options.map((o) => o.id));
    for (const id of selectedIds) {
      if (!validIds.has(id)) {
        return res.status(400).json({ error: 'INVALID_OPTION', message: '無効な選択肢です。' });
      }
    }
    room.voterTokens.add(parsed.data.voterToken);
    for (const opt of room.options) {
      if (selectedIds.includes(opt.id)) {
        opt.votes += 1;
      }
    }
    const pub = sanitizePollPublic(room);
    broadcastRoom('poll', code, 'poll:updated', pub);
    res.json(pub);
  });

  app.patch('/api/rooms/polls/:code/status', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = pollRooms.get(code);
    if (!room) {
      return res.status(404).json({ error: 'NOT_FOUND', message: '投票ルームが見つかりません。' });
    }
    const secret = req.header('X-Teacher-Secret');
    if (!secret || secret !== room.teacherSecret) {
      return res.status(403).json({ error: 'FORBIDDEN', message: '先生用の操作権限がありません。' });
    }
    const action = req.body?.action;
    if (action === 'close') room.status = 'closed';
    else if (action === 'open') room.status = 'open';
    else if (action === 'reset') {
      room.options.forEach((o) => { o.votes = 0; });
      room.voterTokens.clear();
      room.status = 'open';
    }
    const pub = sanitizePollPublic(room);
    broadcastRoom('poll', code, 'poll:updated', pub);
    res.json(pub);
  });

  // --------------------------------------------------------------------------
  // Quiz Live Room Endpoints
  // --------------------------------------------------------------------------
  app.post('/api/rooms/quizzes', (req, res) => {
    const parsed = createQuizSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'テストデータの形式を確認してください。' });
    }
    const code = parsed.data.code.toUpperCase();
    const existing = quizRooms.get(code);
    if (existing && existing.teacherSecret !== parsed.data.teacherSecret) {
      return res.status(409).json({ error: 'ROOM_CONFLICT', message: '同じ参加コードが既に使用されています。' });
    }
    const room: QuizRoom = {
      code,
      teacherSecret: parsed.data.teacherSecret,
      title: parsed.data.title,
      description: parsed.data.description,
      timeLimitMinutes: parsed.data.timeLimitMinutes,
      status: 'open',
      questions: parsed.data.questions,
      responses: existing ? existing.responses : [],
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };
    quizRooms.set(code, room);
    broadcastRoom('quiz', code, 'quiz:updated', sanitizeQuizPublic(room));
    res.json(sanitizeQuizPublic(room));
  });

  app.get('/api/rooms/quizzes/:code', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = quizRooms.get(code);
    if (!room) {
      return res.status(404).json({ error: 'NOT_FOUND', message: '指定されたクイズルームが見つかりません。' });
    }
    res.json(sanitizeQuizPublic(room));
  });

  app.post('/api/rooms/quizzes/:code/submit', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = quizRooms.get(code);
    if (!room) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'クイズが見つかりません。' });
    }
    if (room.status !== 'open') {
      return res.status(400).json({ error: 'QUIZ_CLOSED', message: 'このテスト・クイズは受付を終了しています。' });
    }
    const parsed = submitQuizSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'ニックネームを入力してください。' });
    }

    let totalScore = 0;
    let maxScore = 0;
    let hasPendingEssay = false;

    const details: QuizAnswerDetail[] = room.questions.map((q) => {
      maxScore += q.points;
      const rawAns = parsed.data.answers[q.id];
      if (q.type === '記述') {
        hasPendingEssay = true;
        return {
          questionId: q.id,
          answer: typeof rawAns === 'string' ? rawAns : '',
          isCorrect: null,
          earnedPoints: 0,
          maxPoints: q.points,
          teacherReviewed: false,
        };
      }
      if (q.type === '複数選択') {
        const userSet = new Set((Array.isArray(rawAns) ? rawAns : []).map(normalizeAnswerStr));
        const correctSet = new Set(q.correctAnswers.map(normalizeAnswerStr));
        const isCorrect =
          correctSet.size > 0 &&
          userSet.size === correctSet.size &&
          Array.from(correctSet).every((item) => userSet.has(item));
        const earned = isCorrect ? q.points : 0;
        totalScore += earned;
        return {
          questionId: q.id,
          answer: Array.isArray(rawAns) ? rawAns : [],
          isCorrect,
          earnedPoints: earned,
          maxPoints: q.points,
          teacherReviewed: true,
        };
      }
      // 4択, 2択, ○×, 穴埋め
      const ansStr = typeof rawAns === 'string' ? rawAns : '';
      const normUser = normalizeAnswerStr(ansStr);
      const isCorrect = q.correctAnswers.some((ca) => normalizeAnswerStr(ca) === normUser);
      const earned = isCorrect ? q.points : 0;
      totalScore += earned;
      return {
        questionId: q.id,
        answer: ansStr,
        isCorrect,
        earnedPoints: earned,
        maxPoints: q.points,
        teacherReviewed: true,
      };
    });

    const responseObj: QuizResponseRoom = {
      id: `resp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      nickname: parsed.data.nickname,
      submittedAt: new Date().toISOString(),
      totalScore,
      maxScore,
      hasPendingEssay,
      details,
    };
    room.responses.push(responseObj);
    broadcastRoom('quiz', code, 'quiz:response_added', { responseCount: room.responses.length });

    // Return graded summary + explanations for the student
    res.json({
      response: responseObj,
      reviewQuestions: room.questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        type: q.type,
        correctAnswers: q.correctAnswers,
        explanation: q.explanation,
        points: q.points,
      })),
    });
  });

  app.get('/api/rooms/quizzes/:code/analytics', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = quizRooms.get(code);
    if (!room) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'クイズルームが見つかりません。' });
    }
    const secret = req.header('X-Teacher-Secret');
    if (!secret || secret !== room.teacherSecret) {
      return res.status(403).json({ error: 'FORBIDDEN', message: '先生用の操作権限がありません。' });
    }
    res.json({
      code: room.code,
      title: room.title,
      status: room.status,
      questions: room.questions,
      responses: room.responses,
    });
  });

  app.patch('/api/rooms/quizzes/:code/responses/:responseId/grade', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = quizRooms.get(code);
    if (!room) return res.status(404).json({ error: 'NOT_FOUND', message: 'ルームが見つかりません。' });
    const secret = req.header('X-Teacher-Secret');
    if (!secret || secret !== room.teacherSecret) {
      return res.status(403).json({ error: 'FORBIDDEN', message: '先生用の操作権限がありません。' });
    }
    const resp = room.responses.find((r) => r.id === req.params.responseId);
    if (!resp) return res.status(404).json({ error: 'NOT_FOUND', message: '回答が見つかりません。' });

    const schema = z.object({
      questionId: z.string().min(1),
      earnedPoints: z.number().int().min(0).max(100),
      isCorrect: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'VALIDATION_ERROR', message: '採点値が不正です。' });

    const detail = resp.details.find((d) => d.questionId === parsed.data.questionId);
    if (!detail) return res.status(404).json({ error: 'NOT_FOUND', message: '問題が見つかりません。' });

    detail.earnedPoints = Math.min(detail.maxPoints, parsed.data.earnedPoints);
    detail.isCorrect = parsed.data.isCorrect;
    detail.teacherReviewed = true;
    resp.totalScore = resp.details.reduce((sum, d) => sum + d.earnedPoints, 0);
    resp.hasPendingEssay = resp.details.some((d) => !d.teacherReviewed);

    broadcastRoom('quiz', code, 'quiz:response_added', { responseCount: room.responses.length });
    res.json(resp);
  });

  app.patch('/api/rooms/quizzes/:code/status', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = quizRooms.get(code);
    if (!room) return res.status(404).json({ error: 'NOT_FOUND', message: 'ルームが見つかりません。' });
    const secret = req.header('X-Teacher-Secret');
    if (!secret || secret !== room.teacherSecret) {
      return res.status(403).json({ error: 'FORBIDDEN', message: '先生用の操作権限がありません。' });
    }
    room.status = req.body?.status === 'closed' ? 'closed' : 'open';
    broadcastRoom('quiz', code, 'quiz:updated', sanitizeQuizPublic(room));
    res.json(sanitizeQuizPublic(room));
  });

  // --------------------------------------------------------------------------
  // Assignment Dropbox Endpoints
  // --------------------------------------------------------------------------
  app.post('/api/rooms/assignments', (req, res) => {
    const parsed = createAssignmentRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '課題公開データの形式が正しくありません。' });
    }
    const code = parsed.data.code.toUpperCase();
    const existing = assignmentRooms.get(code);
    if (existing && existing.teacherSecret !== parsed.data.teacherSecret) {
      return res.status(409).json({ error: 'ROOM_CONFLICT', message: '同じ参加コードが既に使用されています。' });
    }
    const room: AssignmentRoom = {
      code,
      teacherSecret: parsed.data.teacherSecret,
      assignmentId: parsed.data.assignmentId,
      title: parsed.data.title,
      description: parsed.data.description,
      dueDate: parsed.data.dueDate,
      className: parsed.data.className,
      status: 'open',
      submissions: existing ? existing.submissions : [],
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };
    assignmentRooms.set(code, room);
    res.json(sanitizeAssignmentPublic(room));
  });

  app.get('/api/rooms/assignments/:code', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = assignmentRooms.get(code);
    if (!room) return res.status(404).json({ error: 'NOT_FOUND', message: '課題提出ページが見つかりません。' });
    res.json(sanitizeAssignmentPublic(room));
  });

  app.post('/api/rooms/assignments/:code/submit', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = assignmentRooms.get(code);
    if (!room) return res.status(404).json({ error: 'NOT_FOUND', message: '課題提出ページが見つかりません。' });
    if (room.status !== 'open') {
      return res.status(400).json({ error: 'ASSIGNMENT_CLOSED', message: 'この課題の提出受付は終了しています。' });
    }
    const parsed = submitAssignmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: '氏名を入力し、ファイルサイズは3MB以内にしてください。' });
    }
    if (!parsed.data.textContent.trim() && !parsed.data.fileName) {
      return res.status(400).json({ error: 'EMPTY_SUBMISSION', message: '文章入力またはファイル添付のいずれかを入力してください。' });
    }
    if (parsed.data.fileName) {
      const ext = parsed.data.fileName.split('.').pop()?.toLowerCase() || '';
      if (!ALLOWED_SUBMISSION_EXTS.has(ext)) {
        return res.status(400).json({ error: 'INVALID_FILE_TYPE', message: '許可されていないファイル形式です。' });
      }
    }
    const submission: AssignmentSubmissionRoom = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      studentName: parsed.data.studentName,
      attendanceNumber: parsed.data.attendanceNumber,
      textContent: parsed.data.textContent,
      fileName: parsed.data.fileName,
      fileMimeType: parsed.data.fileMimeType,
      fileSize: parsed.data.fileSize,
      fileDataUrl: parsed.data.fileDataUrl,
      submittedAt: new Date().toISOString(),
    };
    room.submissions.push(submission);
    broadcastRoom('assignment', code, 'assignment:submitted', { submissionCount: room.submissions.length });
    res.json({ ok: true, id: submission.id, submittedAt: submission.submittedAt });
  });

  app.get('/api/rooms/assignments/:code/submissions', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = assignmentRooms.get(code);
    if (!room) return res.status(404).json({ error: 'NOT_FOUND', message: '課題ルームが見つかりません。' });
    const secret = req.header('X-Teacher-Secret');
    if (!secret || secret !== room.teacherSecret) {
      return res.status(403).json({ error: 'FORBIDDEN', message: '先生用の閲覧権限がありません。' });
    }
    res.json({ submissions: room.submissions, status: room.status });
  });

  // --------------------------------------------------------------------------
  // Vite / Static Frontend Serving
  // --------------------------------------------------------------------------
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ClassFlow server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ClassFlow server:', err);
  process.exit(1);
});
