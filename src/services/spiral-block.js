'use strict';

const { formatDateYMD, addDaysYMD, parseYMD } = require('../utils/date');
const { SpiralEmbedController } = require('./spiral-embed');

const SPIRAL_BLOCK_LANG = 'wellshome-spiral';
const YMD_RE = /\d{4}-\d{2}-\d{2}/;

/**
 * 解析代码块内容,返回 YYYY-MM-DD。
 * 支持: `date: 2026-11-30` / `2026-11-30` / today / yesterday / tomorrow / +N / -N;
 * 为空时优先取笔记文件名中的日期,否则取今天。
 */
function resolveSpiralBlockDate(source, sourcePath, todayYMD) {
  const today = YMD_RE.test(todayYMD || '') ? todayYMD : formatDateYMD(new Date());
  const lines = String(source || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  let value = '';
  for (const line of lines) {
    const m = line.match(/^(?:date|日期)\s*[:：]\s*(.+)$/i);
    if (m) {
      value = m[1].trim();
      break;
    }
    if (!value && !/^[\w\u4e00-\u9fa5-]+\s*[:：]/.test(line)) value = line;
  }
  const v = value.toLowerCase();
  if (v) {
    if (v === 'today' || v === '今天' || v === '今日') return today;
    if (v === 'yesterday' || v === '昨天') return addDaysYMD(today, -1);
    if (v === 'tomorrow' || v === '明天') return addDaysYMD(today, 1);
    if (/^[+-]\d+$/.test(v)) return addDaysYMD(today, parseInt(v, 10));
    const ymd = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (ymd) {
      const norm = `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
      if (parseYMD(norm)) return norm;
    }
    return null;
  }
  const base = String(sourcePath || '').split('/').pop() || '';
  const fm = base.match(YMD_RE);
  return fm && parseYMD(fm[0]) ? fm[0] : today;
}

function registerSpiralBlock(plugin, obsidian) {
  const { MarkdownRenderChild, Notice } = obsidian;

  plugin.registerMarkdownCodeBlockProcessor(SPIRAL_BLOCK_LANG, (source, el, ctx) => {
    const date = resolveSpiralBlockDate(source, ctx.sourcePath);
    const wrap = el.createDiv({ cls: 'ch-spiral-block ch-spiral-shell' });
    if (!date) {
      wrap.createDiv({
        cls: 'ch-spiral-status',
        text: '日期无法识别,请使用 date: YYYY-MM-DD / today / yesterday / +N / -N',
      });
      return;
    }
    const app = plugin.app;
    let controller = null;
    const child = new MarkdownRenderChild(el);
    const mount = () => {
      if (!controller) return;
      const res = controller.ensure();
      if (res.status === 'ready') {
        if (res.hostEl.parentElement !== wrap) {
          wrap.replaceChildren();
          wrap.createDiv({ cls: 'ch-spiral-block-title', text: date });
          wrap.appendChild(res.hostEl);
        }
        controller.sync({ force: true });
      } else if (res.status === 'loading') {
        wrap.replaceChildren();
        wrap.createDiv({ cls: 'ch-spiral-status', text: '螺旋日程加载中…' });
      } else {
        wrap.replaceChildren();
        wrap.createDiv({ cls: 'ch-spiral-status', text: '未启用螺旋日程插件 (Nautilus Spiral)' });
      }
    };
    controller = new SpiralEmbedController(app, () => date, () => true, mount);
    child.onload = mount;
    child.onunload = () => {
      controller?.destroy();
      controller = null;
    };
    ctx.addChild(child);
  });

  plugin.addCommand({
    id: 'insert-spiral-block',
    name: '插入螺旋图代码块(今日)',
    editorCallback: (editor) => {
      editor.replaceSelection('```' + SPIRAL_BLOCK_LANG + '\ndate: today\n```\n');
    },
  });
}

module.exports = { SPIRAL_BLOCK_LANG, resolveSpiralBlockDate, registerSpiralBlock };
