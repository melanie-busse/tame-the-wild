import { ScanPage } from '../types/scan';

let _pages: ScanPage[] = [];

export function setScanPages(pages: ScanPage[]): void {
    _pages = pages;
}

export function getScanPages(): ScanPage[] {
    return _pages;
}

export function clearScanPages(): void {
    _pages = [];
}
