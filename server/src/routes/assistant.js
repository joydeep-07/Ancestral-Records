import express from 'express';
import rateLimit from 'express-rate-limit';
import { env, hasAiConfig } from '../config/env.js';
import { Person } from '../models/Person.js';
import { serializePersonForUser } from '../lib/privacy.js';
import { buildAssistantContext } from '../lib/familyGraph.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many assistant messages. Please wait a moment and try again.' },
});

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(
      (msg) =>
        msg &&
        (msg.role === 'user' || msg.role === 'assistant') &&
        typeof msg.content === 'string' &&
        msg.content.trim().length > 0
    )
    .slice(-6)
    .map((msg) => ({
      role: msg.role,
      content: msg.content.trim().slice(0, 500),
    }));
}

function extractReferencedPeople(reply, candidates) {
  if (!reply || !Array.isArray(candidates) || candidates.length === 0) return [];
  const lowerReply = reply.toLowerCase();
  const matches = [];

  for (const person of candidates) {
    const name = String(person.fullName || '').trim();
    if (name.length < 2) continue;
    const idx = lowerReply.indexOf(name.toLowerCase());
    if (idx !== -1) {
      matches.push({ _id: person._id, fullName: name, idx });
    }
  }

  return matches
    .sort((a, b) => a.idx - b.idx)
    .slice(0, 8)
    .map(({ _id, fullName }) => ({ _id, fullName }));
}

function getProviderLabel(provider) {
  if (provider === 'xai') return 'Grok (xAI)';
  if (provider === 'groq') return 'Groq';
  return null;
}

// GET /api/assistant/status
router.get('/status', async (_req, res, next) => {
  try {
    const configured = hasAiConfig();
    const peopleCount = await Person.countDocuments();
    return res.json({
      configured,
      provider: configured ? env.ai.provider : null,
      providerLabel: configured ? getProviderLabel(env.ai.provider) : null,
      model: configured ? env.ai.model : null,
      peopleCount,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/assistant/chat
router.post('/chat', chatLimiter, async (req, res, next) => {
  try {
    const question = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!question) {
      return res.status(400).json({ error: 'Please enter a question for the Family Assistant.' });
    }
    if (question.length > 2000) {
      return res.status(400).json({ error: 'Question is too long. Please keep it under 2,000 characters.' });
    }

    if (!hasAiConfig()) {
      return res.status(503).json({
        error:
          'AI assistant is not configured on the server yet. Add XAI_API_KEY (or GROK_API_KEY / GROQ_API_KEY) to server/.env and restart the backend.',
      });
    }

    // Fetch fresh family tree records directly from MongoDB on every request
    const docs = await Person.find().sort({ generationHint: 1, fullName: 1 }).lean();
    const people = docs.map((doc) => serializePersonForUser(doc, req.user));

    if (people.length === 0) {
      return res.json({
        reply:
          'There are currently no family members recorded in your database. Add yourself or a relative first, and I will be able to trace and answer questions about your family tree.',
        provider: env.ai.provider,
        providerLabel: getProviderLabel(env.ai.provider),
        model: env.ai.model,
        stats: { totalPeople: 0, totalGenerations: 0, minGen: 0, maxGen: 0 },
        referencedPeople: [],
      });
    }

    const history = sanitizeHistory(req.body?.history);
    const subjectId = req.user.personId ? String(req.user.personId) : people[0]?._id || null;

    async function callProvider({ compactMode, trimmedHistory, maxTokens }) {
      const ctx = buildAssistantContext({
        question,
        history: trimmedHistory,
        people,
        subjectId,
        user: req.user,
        compactMode,
      });

      const messages = [
        { role: 'system', content: ctx.systemPrompt },
        ...trimmedHistory,
        { role: 'user', content: question },
      ];

      const res = await fetch(env.ai.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.ai.apiKey}`,
        },
        body: JSON.stringify({
          model: env.ai.model,
          messages,
          temperature: 0.1,
          max_tokens: maxTokens,
        }),
        signal: AbortSignal.timeout(30000),
      });

      const rawBody = await res.text();
      let payload = null;
      try {
        payload = rawBody ? JSON.parse(rawBody) : null;
      } catch {
        payload = null;
      }

      return { ok: res.ok, status: res.status, payload, rawBody, ctx };
    }

    let attempt;
    try {
      attempt = await callProvider({
        compactMode: false,
        trimmedHistory: history,
        maxTokens: 1024,
      });

      // If provider rejects due to request size / TPM budget (413), retry automatically in ultra-compact mode
      const errMsg = attempt.payload?.error?.message || attempt.payload?.message || '';
      const isTooLarge =
        attempt.status === 413 || /request too large|tokens per minute|\btpm\b|context_length/i.test(errMsg);

      if (!attempt.ok && isTooLarge) {
        console.info('[Assistant] Retrying in ultra-compact context mode due to token budget...');
        attempt = await callProvider({
          compactMode: true,
          trimmedHistory: history.slice(-2),
          maxTokens: 700,
        });
      }
    } catch (fetchErr) {
      if (fetchErr?.name === 'TimeoutError' || fetchErr?.name === 'AbortError') {
        return res.status(504).json({
          error: 'The AI assistant took too long to respond. Please try again.',
        });
      }
      console.error('[Assistant] Network error calling LLM API:', fetchErr.message);
      return res.status(502).json({
        error: 'Could not reach the AI service right now. Please try again shortly.',
      });
    }

    const { ok, status, payload, rawBody, ctx } = attempt;

    if (!ok) {
      const upstreamMsg = payload?.error?.message || payload?.message || '';
      console.warn(
        `[Assistant] Upstream LLM error (${status}) from ${env.ai.provider}:`,
        upstreamMsg || rawBody.slice(0, 200)
      );

      if (status === 401 || status === 403) {
        return res.status(502).json({
          error: `AI provider rejected the API key (${getProviderLabel(env.ai.provider)}). Verify your key in server/.env.`,
        });
      }
      if (status === 413 || /request too large|tokens per minute|\btpm\b/i.test(upstreamMsg)) {
        return res.status(413).json({
          error:
            'Your family archive exceeded the AI model token limit for a single request. Try starting a new chat or asking a more specific question.',
        });
      }
      if (status === 429) {
        return res.status(429).json({
          error: 'AI rate limit reached. Please wait a few seconds and try again.',
        });
      }
      return res.status(502).json({
        error: upstreamMsg || 'The AI assistant returned an unexpected error.',
      });
    }

    const reply = String(payload?.choices?.[0]?.message?.content || '').trim();
    if (!reply) {
      return res.status(502).json({
        error: 'The AI assistant returned an empty response. Please try rephrasing your question.',
      });
    }

    const referencedPeople = extractReferencedPeople(reply, ctx.referencedCandidates);

    return res.json({
      reply,
      provider: env.ai.provider,
      providerLabel: getProviderLabel(env.ai.provider),
      model: payload?.model || env.ai.model,
      stats: ctx.stats,
      referencedPeople,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
