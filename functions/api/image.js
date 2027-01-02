import { gemini, readRequest, reply } from './_gemini.js';

export async function onRequestPost(context) {
  const input = await readRequest(context);
  if (input.fail) return input.fail;
  const text = `Create a ${input.style} YouTube thumbnail background: ${input.prompt}
Eye-catching, high contrast, one clear subject, with clean space for a headline. No text, letters or logos.
${input.parts.length ? 'Use the attached image as the reference for the subject.' : ''}`;
  try {
    const parts = await gemini(context.env, context.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3',
      [{ text }, ...input.parts], { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: input.ratio } });
    const image = parts.find((p) => p.inlineData && !p.thought)?.inlineData;
    if (!image) throw new Error('Gemini did not return an image. Try a different description.');
    return reply({ image: `data:${image.mimeType};base64,${image.data}` });
  } catch (error) {
    return reply({ error: error.message }, 502);
  }
}
