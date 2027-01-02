import { readRequest, reply } from './_gemini.js';

// Pictures come from Cloudflare Workers AI (free daily allowance); Gemini writes the concepts.
export async function onRequestPost(context) {
  const input = await readRequest(context);
  if (input.fail) return input.fail;
  const prompt = `${input.style} YouTube thumbnail background: ${input.prompt}. Eye-catching, high contrast, one clear subject in the centre, no text, no letters, no logos.`;
  try {
    const result = await context.env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
      prompt: prompt.slice(0, 2048),
      steps: 4,
    });
    if (!result?.image) throw new Error('No image came back. Try again.');
    return reply({ image: `data:image/jpeg;base64,${result.image}` });
  } catch (error) {
    return reply({ error: error.message }, 502);
  }
}
