import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import { ScanPage } from '../types/scan';

export async function pagesToPdf(pages: ScanPage[]): Promise<string> {
    if (pages.length === 0) throw new Error('No pages to convert');
    const imgTags = await Promise.all(
        pages.map(async (page) => {
            const base64 = await FileSystem.readAsStringAsync(page.uri, {
                encoding: FileSystem.EncodingType.Base64,
            });
            const filterCss =
                page.filter === 'grayscale'
                    ? 'filter:grayscale(1);'
                    : page.filter === 'blackAndWhite'
                        ? 'filter:grayscale(1) contrast(10);'
                        : '';
            const mime = page.mimeType ?? 'image/jpeg';
            return `<div class="page"><img src="data:${mime};base64,${base64}" style="width:100%;height:100%;object-fit:contain;${filterCss}"/></div>`;
        })
    );

    const html = `<!DOCTYPE html><html><head><style>
        @page { margin: 0; }
        body { margin: 0; padding: 0; }
        .page {
            width: 210mm;
            height: 297mm;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .page:not(:last-child) { page-break-after: always; }
        img { max-width: 100%; max-height: 100%; }
    </style></head><body>${imgTags.join('\n')}</body></html>`;

    const { uri } = await Print.printToFileAsync({ html, base64: false });
    return uri;
}
