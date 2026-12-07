import crypto from 'crypto';
import type { Request, Response } from 'express';
import { addFeedbackRecord } from '../src/lib/integrations/localStore.ts';

export async function handleFeedbackRequest(req: Request, res: Response) {
  const body = req.body as {
    userId?: unknown;
    conversationId?: unknown;
    messageId?: unknown;
    rating?: unknown;
    comment?: unknown;
  };

  const rating = body?.rating === 'needs_review' ? 'needs_review' : body?.rating === 'helpful' ? 'helpful' : null;
  if (!rating) {
    return res.status(400).json({ error: 'Valid rating ("helpful" or "needs_review") is required.', code: 'INVALID_RATING' });
  }

  const comment = typeof body?.comment === 'string' ? body.comment.trim().slice(0, 1500) : undefined;
  const userId = typeof body?.userId === 'string' && body.userId.trim() ? body.userId.trim().slice(0, 128) : 'guest';
  const conversationId = typeof body?.conversationId === 'string' ? body.conversationId.trim().slice(0, 128) : undefined;
  const messageId = typeof body?.messageId === 'string' ? body.messageId.trim().slice(0, 128) : undefined;

  const saved = await addFeedbackRecord({
    id: `fb-${crypto.randomUUID().slice(0, 12)}`,
    userId,
    conversationId,
    messageId,
    rating,
    comment,
    status: 'open',
    createdAt: new Date().toISOString(),
  });

  return res.status(201).json({ feedback: saved });
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  }
  return handleFeedbackRequest(req, res);
}
