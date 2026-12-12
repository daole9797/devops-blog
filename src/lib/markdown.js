'use strict';
/**
 * Markdown → HTML an toàn.
 *  - highlight code phía server (highlight.js) → trang nhanh, không cần JS highlight
 *  - sanitize-html chặn XSS
 *  - ảnh /uploads → <img> responsive (srcset, width/height, lazy)
 *  - video YouTube: dòng riêng dạng  ::youtube[URL_hoặc_ID]  hoặc dán thẳng link YouTube
 *    → "facade" (ảnh bìa + nút play), chỉ tải iframe khi bấm (xem public/js/yt.js)
 *  - h2/h3 tự có id + mục lục (toc)
 *  - tính số từ / thời gian đọc / text thuần để tìm kiếm
 */
const { Marked } = require('marked');
const { markedHighlight } = require('marked-highlight');
const hljs = require('highlight.js/lib/core');
const sanitizeHtml = require('sanitize-html');
const { escapeHtml, decodeEntities, slugify } = require('./text');
const { responsiveImg } = require('./images');

// Chỉ đăng ký các ngôn ngữ cần cho blog DevOps → bundle gọn
const LANGS = {
  bash: require('highlight.js/lib/languages/bash'),
  yaml: require('highlight.js/lib/languages/yaml'),
  dockerfile: require('highlight.js/lib/languages/dockerfile'),
  nginx: require('highlight.js/lib/languages/nginx'),
  json: require('highlight.js/lib/languages/json'),
  javascript: require('highlight.js/lib/languages/javascript'),
  typescript: require('highlight.js/lib/languages/typescript'),
  python: require('highlight.js/lib/languages/python'),
  sql: require('highlight.js/lib/languages/sql'),
  ini: require('highlight.js/lib/languages/ini'),
  xml: require('highlight.js/lib/languages/xml'),
  diff: require('highlight.js/lib/languages/diff'),
  go: require('highlight.js/lib/languages/go'),
  markdown: require('highlight.js/lib/languages/markdown'),
  plaintext: require('highlight.js/lib/languages/plaintext'),
};
for (const [name, def] of Object.entries(LANGS)) hljs.registerLanguage(name, def);
hljs.registerAliases(['sh', 'shell', 'zsh', 'console'], { languageName: 'bash' });
hljs.registerAliases(['yml'], { languageName: 'yaml' });
hljs.registerAliases(['js'], { languageName: 'javascript' });
hljs.registerAliases(['ts'], { languageName: 'typescript' });
hljs.registerAliases(['systemd', 'conf', 'env'], { languageName: 'ini' }); // systemd/conf/.env ≈ ini
hljs.registerAliases(['html'], { languageName: 'xml' });

const WORDS_PER_MINUTE = 200;
const SECONDS_PER_IMAGE = 12;

const marked = new Marked(
  markedHighlight({
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      const language = (lang || '').trim().split(/\s+/)[0];
      if (language && hljs.getLanguage(language)) {
        return hljs.highlight(code, { language, ignoreIllegals: true }).value;
      }
      return escapeHtml(code);
    },
  }),
  {
    gfm: true,
    breaks: false,
    renderer: {
      image({ href, text }) {
        return responsiveImg(href, { alt: text, sizes: '(max-width: 760px) 100vw, 760px' });
      },
    },
  }
);

// ---- YouTube ----
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
function parseYoutubeId(input) {
  const s = String(input || '').trim();
  if (YT_ID.test(s)) return s;
  const m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/.exec(s);
  return m ? m[1] : null;
}

const YT_DIRECTIVE = /^\s*::youtube\[([^\]]+)\]\s*$/;
const YT_BARE_URL = /^\s*(https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\/\S+)\s*$/;
const TOKEN_RE = /<p>YTEMBED([A-Za-z0-9_-]{11})ENDYT<\/p>/g;

/** Thay dòng YouTube bằng token (bỏ qua nội dung trong khối code). */
function preprocess(md) {
  let inFence = false;
  return String(md)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      if (inFence) return line;
      const m = YT_DIRECTIVE.exec(line) || YT_BARE_URL.exec(line);
      const id = m && parseYoutubeId(m[1]);
      return id ? `\nYTEMBED${id}ENDYT\n` : line;
    })
    .join('\n');
}

function youtubeEmbed(id) {
  return (
    `<div class="yt" data-yt="${id}">` +
    `<a class="yt-play" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener noreferrer" aria-label="Phát video YouTube">` +
    `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" decoding="async" width="480" height="360">` +
    `<span class="yt-btn" aria-hidden="true"></span></a></div>`
  );
}

// ---- Sanitize ----
const SANITIZE = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'details', 'summary']),
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'decoding', 'fetchpriority', 'class'],
    code: ['class'],
    pre: ['class'],
    span: ['class'],
    th: ['align'],
    td: ['align'],
    ol: ['start'],
    details: ['open'],
  },
  allowedClasses: {
    code: ['hljs', 'language-*'],
    pre: ['hljs'],
    span: ['hljs-*'],
    img: ['*'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['https'] },
  allowProtocolRelative: false,
  // Ảnh chỉ được lấy từ /uploads/ (ảnh đã tối ưu của blog) hoặc https:// — loại bỏ src tương đối lạ
  exclusiveFilter: (frame) => frame.tag === 'img' && !/^(https:\/\/|\/uploads\/)/i.test(frame.attribs.src || ''),
  transformTags: {
    a: (tagName, attribs) => {
      const external = /^https?:\/\//i.test(attribs.href || '');
      const out = { ...attribs };
      if (external) {
        out.target = '_blank';
        out.rel = 'noopener noreferrer';
      }
      return { tagName, attribs: out };
    },
  },
};

// ---- Heading id + TOC ----
function addHeadingIds(html) {
  const used = new Map();
  const toc = [];
  const out = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_m, level, inner) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, '')).trim();
    let id = slugify(text, 60) || 'muc';
    const n = used.get(id) || 0;
    used.set(id, n + 1);
    if (n) id += `-${n}`;
    toc.push({ level: Number(level), id, text });
    return `<h${level} id="${id}">${inner}<a class="anchor" href="#${id}" aria-label="Liên kết tới mục này">#</a></h${level}>`;
  });
  return { html: out, toc };
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<a class="anchor"[^>]*>#<\/a>/g, '')
      .replace(/<\/(p|h[1-6]|li|div|blockquote|tr|figure|pre)>/g, '$& ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @returns {{html:string, text:string, toc:Array, wordCount:number, readingMinutes:number, imageCount:number}}
 */
function renderMarkdown(md) {
  const raw = marked.parse(preprocess(md || ''));
  let html = sanitizeHtml(raw, SANITIZE).replace(/<p>\s*<\/p>\n?/g, '');
  html = html.replace(TOKEN_RE, (_m, id) => youtubeEmbed(id));
  const withIds = addHeadingIds(html);

  const imageCount = (withIds.html.match(/<img /g) || []).length - (withIds.html.match(/class="yt-play"/g) || []).length;
  const videoCount = (withIds.html.match(/class="yt"/g) || []).length;
  const text = htmlToText(withIds.html);
  const wordCount = text ? text.split(/\s+/).length : 0;
  const seconds = (wordCount / WORDS_PER_MINUTE) * 60 + Math.max(0, imageCount) * SECONDS_PER_IMAGE + videoCount * 20;

  return {
    html: withIds.html,
    toc: withIds.toc,
    text,
    wordCount,
    readingMinutes: Math.max(1, Math.ceil(seconds / 60)),
    imageCount: Math.max(0, imageCount),
  };
}

module.exports = { renderMarkdown, parseYoutubeId };
