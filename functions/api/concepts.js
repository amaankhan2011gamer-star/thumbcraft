import { gemini, readRequest, reply } from './_gemini.js';

const LAYOUTS = ['split-left', 'center-impact', 'editorial-lower'];

export async function onRequestPost(context) {
  const input = await readRequest(context);
  if (input.fail) return input.fail;
  const text = `Return a JSON array of 3 YouTube thumbnail concepts. Style: ${input.style}. Aspect ratio: ${input.ratio}. Video: ${JSON.stringify(input.prompt)}.
${input.parts.length ? 'Base them on the attached image.' : ''}
Each object has: title, headline (2-4 words), subline, badgeText (short, uppercase), primaryColor, secondaryColor, textColor, accentColor (all #RRGGBB), compositionNote, visualPrompt (describes the background picture only, no words in it), layoutPreset (one of ${LAYOUTS.join(', ')}, each used once).`;
  try {
    // If one model is busy or out of quota, try the next.
    const models = [context.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
    let parts;
    let lastError;
    for (const model of models) {
      try {
        parts = await gemini(context.env, model, [{ text }, ...input.parts], { responseMimeType: 'application/json' });
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!parts) throw lastError;
    const list = JSON.parse(parts.map((p) => p.text || '').join(''));
    if (!Array.isArray(list) || !list.length) throw new Error('Gemini returned no concepts.');
    const concepts = list.slice(0, 3).map((c, i) => ({
      title: '', headline: 'Watch this', subline: '', badgeText: '', compositionNote: '', visualPrompt: '',
      primaryColor: '#4F46E5', secondaryColor: '#0EA5E9', textColor: '#FFFFFF', accentColor: '#A5B4FC',
      ...c,
      id: `gemini-${Date.now()}-${i}`,
      layoutPreset: LAYOUTS.includes(c.layoutPreset) ? c.layoutPreset : LAYOUTS[i],
    }));
    return reply({ concepts });
  } catch (error) {
    return reply({ error: error.message }, 502);
  }
}
