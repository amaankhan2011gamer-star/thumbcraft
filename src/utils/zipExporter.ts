import JSZip from 'jszip';
import { STUDIO_TEMPLATES } from '../data/templates';
import gitignoreRaw from '../../.gitignore?raw';
import deployWorkflowRaw from '../../.github/workflows/deploy.yml?raw';
import selfRaw from './zipExporter.ts?raw';

/**
 * Bundles the complete static ThumbCraft project directly in the browser using
 * Vite `?raw` module imports for source/config files and binary fetches for the
 * bundled template images. Works identically on GitHub Pages without a backend.
 */
const TEXT_FILE_LOADERS = import.meta.glob<string>(
  [
    '/index.html',
    '/package.json',
    '/tsconfig.json',
    '/vite.config.ts',
    '/README.md',
    '/public/404.html',
    '/src/**/*.{ts,tsx,css}',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: false,
  }
);

export async function buildSourceProjectZip(): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder('thumbcraft');
  if (!root) {
    throw new Error('Could not initialize ZIP archive.');
  }

  // 1. Add dotfiles and this exporter module explicitly (globs skip dotfiles & self)
  root.file('.gitignore', gitignoreRaw);
  root.file('.github/workflows/deploy.yml', deployWorkflowRaw);
  root.file('src/utils/zipExporter.ts', selfRaw);

  // 2. Add all remaining source and configuration files verbatim
  const entries = Object.entries(TEXT_FILE_LOADERS);
  await Promise.all(
    entries.map(async ([rawPath, loader]) => {
      const content = await loader();
      const relativePath = rawPath.replace(/^\/+/, '');
      root.file(relativePath, content);
    })
  );

  // 2. Fetch and embed the 6 bundled studio images as binary files
  await Promise.all(
    STUDIO_TEMPLATES.map(async (tpl) => {
      const response = await fetch(tpl.imageUrl);
      if (!response.ok) {
        throw new Error(`Failed to package image asset: ${tpl.assetFileName}`);
      }
      const buffer = await response.arrayBuffer();
      root.file(`src/assets/images/${tpl.assetFileName}`, buffer);
    })
  );

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function downloadSourceProjectZip(): Promise<number> {
  const blob = await buildSourceProjectZip();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'thumbcraft-github-pages.zip';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return blob.size;
}
