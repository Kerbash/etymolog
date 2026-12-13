/**
 * Download Helper Functions
 * --------------------------
 * Utilities for triggering browser downloads and generating filenames.
 */

/**
 * Trigger browser download of a blob.
 *
 * @param blob - The blob to download
 * @param filename - The filename for the download
 */
export function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Generate a filename from a phrase.
 * Sanitizes the phrase and adds a timestamp.
 *
 * @param phrase - The phrase to use for the filename
 * @param extension - File extension ('svg' or 'png')
 * @returns Sanitized filename with timestamp
 *
 * @example
 * generateFilename('Hello World', 'svg')
 * // Returns: 'hello-world-1234567890.svg'
 */
export function generateFilename(
    phrase: string,
    extension: 'svg' | 'png'
): string {
    // Sanitize phrase: lowercase, replace non-alphanumeric with dashes, limit length
    const sanitized = phrase
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .substring(0, 50);

    const timestamp = Date.now();
    const baseName = sanitized || 'translation';

    return `${baseName}-${timestamp}.${extension}`;
}
