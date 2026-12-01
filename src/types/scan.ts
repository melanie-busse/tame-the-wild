export type ScanFilter = 'color' | 'grayscale' | 'blackAndWhite';

export interface ScanPage {
    id: string;
    uri: string;
    filter: ScanFilter;
    mimeType?: string;
}
