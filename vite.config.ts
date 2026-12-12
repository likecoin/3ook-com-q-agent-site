import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import title from './src/titles/q-agent/title.json';

const SITE = 'https://qagent.3ook.com/';

// One static page per sticker pack. Link previews are read without running scripts,
// so each pack needs its own HTML for its own title, image and address.
function packPages(): Plugin {
  return {
    name: 'pack-pages',
    apply: 'build',
    closeBundle() {
      const home = readFileSync('dist/index.html', 'utf8');
      for (const pack of title.stickerPacks) {
        let html = home;
        const set = (pattern: RegExp, value: string) => {
          if (!pattern.test(html)) throw new Error(`pack-pages: ${pattern} not found`);
          html = html.replace(pattern, (_, before: string, after: string) => before + value + after);
        };
        const url = `${SITE}${pack.path}/`;
        set(/(<html[^>]*)(>)/, ` data-pack="${pack.path}" data-root="../"`);
        set(/(<title>)[^<]*(<)/, pack.shareTitle);
        set(/(name="description" content=")[^"]*(")/, pack.shareDescription);
        set(/(rel="canonical" href=")[^"]*(")/, url);
        set(/(property="og:url" content=")[^"]*(")/, url);
        set(/(property="og:title" content=")[^"]*(")/, pack.shareTitle);
        set(/(property="og:description" content=")[^"]*(")/, pack.shareDescription);
        set(/(property="og:image" content=")[^"]*(")/, SITE + pack.shareImage);
        set(/(property="og:image:alt" content=")[^"]*(")/, pack.shareImageAlt);
        html = html.replaceAll('="./', '="../');
        mkdirSync(`dist/${pack.path}`, { recursive: true });
        writeFileSync(`dist/${pack.path}/index.html`, html);
      }
    },
  };
}

// Relative base: the same build works under github.io/<repo>/ and on a custom domain.
export default defineConfig({ base: './', plugins: [packPages()] });
