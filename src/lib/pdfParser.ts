import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Extracts readable plain text from an uploaded PDF or text/markdown resume file.
 */
export async function extractTextFromResumeFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    return (await file.text()).trim();
  }

  if (!lower.endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new Error('Unsupported file format. Please upload a PDF, TXT, or MD file.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let lastY: number | null = null;

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const textItem = item as { str: string; transform?: number[] };
      const y = textItem.transform?.[5] ?? null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        lines.push('\n');
      } else if (lines.length > 0 && !lines[lines.length - 1].endsWith('\n')) {
        lines.push(' ');
      }
      lines.push(textItem.str);
      lastY = y;
    }

    pageTexts.push(lines.join('').replace(/[ \t]+\n/g, '\n').trim());
  }

  const extracted = pageTexts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!extracted) {
    throw new Error(
      'Could not extract selectable text from this PDF. Please paste your resume text directly.'
    );
  }
  return extracted;
}
