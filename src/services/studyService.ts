import type { Question, QuestionType, ImportRow } from '../types';
import { api } from '../api/client';
import { buildPaper as compose, parseQuestions as parse } from '../shared/questions.js';

export function buildPaper(questions: Question[], counts: Record<QuestionType, number>, mode: 'weak' | 'random'):
  { questions: Question[]; shortages: Record<QuestionType, number>; available: Record<QuestionType, number> } {
  return compose(questions, counts, mode);
}

export function parseQuestions(text: string): ImportRow[] {
  return parse(text);
}

export const importQuestions = api.importQuestions;

export async function extractPdfText(file: File): Promise<string> {
  if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('请选择非空且不超过 25 MB 的 PDF。');
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWasm: false,
    disableFontFace: true
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 200) throw new Error('一次最多解析 200 页，请拆分 PDF。');
    const pages: string[] = [];
    let length = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { items } = await page.getTextContent();
      let text = '';
      let baseline: number | undefined;
      for (const item of items) {
        if (!('str' in item)) continue;
        // Some generators omit EOL. Avoid splitting superscripts into new questions.
        const y = item.transform[5];
        if (baseline !== undefined && Math.abs(y - baseline) > Math.max(3, item.height * 0.8)) {
          text += '\n';
        }
        text += item.str;
        if (item.hasEOL) text += '\n';
        baseline = item.hasEOL ? undefined : y;
      }
      page.cleanup();
      length += text.length + 1;
      if (length > 1_000_000) throw new Error('文档文字过多，请拆分后再导入。');
      pages.push(text.trim());
    }
    const text = pages.join('\n').trim();
    if (!text) throw new Error('未检测到可提取的文字。扫描件请先做 OCR，或作为单题 PDF 附件添加。');
    return text;
  } catch (error) {
    if (error instanceof Error && error.name === 'PasswordException') throw new Error('请先解锁 PDF 再导入。');
    if (error instanceof Error && error.name === 'InvalidPDFException') throw new Error('PDF 文件损坏或格式不正确。');
    throw error;
  } finally {
    await task.destroy();
  }
}
