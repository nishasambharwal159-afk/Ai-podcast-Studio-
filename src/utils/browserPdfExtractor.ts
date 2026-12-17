import type { ExtractedDocument } from '../types/podcast.ts';
import { countWords, formatExtractedPdfPages } from './podcastUtils.ts';

/**
 * Extracts text from text-based PDFs directly in the browser using unpdf.
 * Returns null if the PDF contains negligible text (e.g. scanned/image-only PDF)
 * so the caller can fall back to server-side Gemini multimodal OCR.
 */
export async function extractPdfTextInBrowser(
  file: File
): Promise<ExtractedDocument | null> {
  if (file.size === 0) {
    throw new Error('The uploaded PDF file is empty.');
  }

  const { extractText, getDocumentProxy } = await import('unpdf');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;

  try {
    pdf = await getDocumentProxy(bytes);
    const pageCount = pdf.numPages || 1;
    const result = await extractText(pdf, { mergePages: false });
    const pages = Array.isArray(result.text)
      ? result.text
      : [String(result.text ?? '')];
    const effectivePages = result.totalPages || pageCount || pages.length;
    const combinedText = formatExtractedPdfPages(pages, effectivePages);

    if (combinedText.trim().length < 15) {
      return null;
    }

    return {
      text: combinedText,
      pageCount: Math.max(effectivePages, 1),
      wordCount: countWords(combinedText),
      charCount: combinedText.length,
      fileName: file.name,
      extractionMethod: 'pdf-text',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('password')) {
      throw new Error('This PDF is password-protected. Please upload an unlocked PDF.');
    }
    return null;
  } finally {
    if (pdf?.loadingTask) {
      await pdf.loadingTask.destroy().catch(() => {});
    }
  }
}
