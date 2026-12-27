import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/ai/status', (_req, res) => {
  const configured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  res.json({
    available: configured,
    provider: 'server-side',
    mode: configured ? 'live_intent_parser' : 'unconfigured',
  });
});

app.post('/api/ai/parse-goal', async (req, res) => {
  const { goalText } = req.body as { goalText?: string };
  if (!goalText || typeof goalText !== 'string' || !goalText.trim()) {
    return res.status(400).json({ error: 'Please enter a campaign goal sentence.' });
  }

  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'AI language parser is not configured on this server. You can continue using the rule-based parser in Demo Mode.',
    });
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are the intent-extraction layer for Spend It Right, an Instagram creator campaign planner. ' +
        'Extract structured campaign constraints from the user goal in plain JSON. ' +
        'NEVER invent creator names, metrics, views, likes, prices, or accuracy scores. ' +
        'Convert Indian currency expressions accurately (e.g., "10 lakh" = 1000000, "6L" = 600000, "1.5 crore" = 15000000). ' +
        'Only set clarifyingQuestion if an essential piece of information (like budget or core niche) is genuinely missing and would materially change the plan; otherwise return an empty string.',
      input: `Campaign goal from manager: "${goalText.trim()}"`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            campaignName: { type: 'string' },
            budgetInr: { type: 'number', description: 'Budget in INR. Use 0 if omitted.' },
            niche: { type: 'string', description: 'Primary category such as skincare, fitness, tech, fashion, lifestyle, or food.' },
            targetAudience: { type: 'string' },
            region: { type: 'string' },
            objective: {
              type: 'string',
              enum: ['engagement', 'awareness', 'product_launch', 'trust_building'],
            },
            prioritizeEngagementOverFollowers: { type: 'boolean' },
            strictBrandSafety: { type: 'boolean' },
            inferredTopics: {
              type: 'array',
              items: { type: 'string' },
            },
            avoidTerms: {
              type: 'array',
              items: { type: 'string' },
            },
            clarifyingQuestion: { type: 'string' },
            summaryNote: { type: 'string', description: 'One short sentence confirming what constraints were extracted. Do not cite numeric predictions.' },
          },
          required: [
            'campaignName',
            'budgetInr',
            'niche',
            'targetAudience',
            'region',
            'objective',
            'prioritizeEngagementOverFollowers',
            'strictBrandSafety',
            'inferredTopics',
            'avoidTerms',
            'clarifyingQuestion',
            'summaryNote',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return res.status(502).json({ error: 'The language parser returned an empty response.' });
    }
    const parsed = JSON.parse(raw);
    return res.json({ parsed, source: 'gemini-server' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream language model error.';
    return res.status(502).json({ error: message });
  }
});

app.post('/api/ai/pushback', async (req, res) => {
  const { message, currentConstraints, availableCreatorCodes } = req.body as {
    message?: string;
    currentConstraints?: Record<string, unknown>;
    availableCreatorCodes?: string[];
  };

  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Please enter a pushback question or instruction.' });
  }

  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'AI language interpreter is not configured on this server. You can apply this change with the local deterministic parser.',
    });
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You translate a marketing manager\'s plain-language pushback into structured campaign plan updates. ' +
        'NEVER invent performance numbers, prices, ROI, or model accuracy. ' +
        'Only reference creator codes from the provided list when matching include/exclude/inspect requests. ' +
        'Convert INR amounts carefully (e.g. "6 lakh" = 600000).',
      input: JSON.stringify({
        managerMessage: message.trim(),
        currentConstraints,
        availableCreatorCodes: availableCreatorCodes ?? [],
      }),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            actionType: {
              type: 'string',
              enum: ['rebudget', 'prioritize_engagement', 'remove_flagged', 'exclude_creator', 'include_creator', 'explain_creator', 'update_region', 'general_clarify'],
            },
            newBudgetInr: { type: 'number', description: 'Set > 0 only if budget should change, otherwise 0.' },
            prioritizeEngagementOverFollowers: { type: 'boolean' },
            strictBrandSafety: { type: 'boolean' },
            targetCreatorCode: { type: 'string', description: 'Anonymized creator code if mentioned, else empty string.' },
            newRegion: { type: 'string' },
            acknowledgement: { type: 'string', description: 'One concise sentence acknowledging the manager\'s change with zero invented performance metrics.' },
          },
          required: [
            'actionType',
            'newBudgetInr',
            'prioritizeEngagementOverFollowers',
            'strictBrandSafety',
            'targetCreatorCode',
            'newRegion',
            'acknowledgement',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return res.status(502).json({ error: 'The language interpreter returned an empty response.' });
    }
    const update = JSON.parse(raw);
    return res.json({ update, source: 'gemini-server' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upstream language model error.';
    return res.status(502).json({ error: msg });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Spend It Right server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
