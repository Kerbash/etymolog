/**
 * Helper function to parse simple HTML-like text safely and convert it to plain HTML string
 * Supports common HTML tags and entities while maintaining security
 * Processing order: Tags first, then entities (to prevent entity-based bypasses)
 */
export const parseSimpleHTML = (text: string): string => {
    if (!text) {
        return '';
    }

    let processedText = text;

    // STEP 1: Handle HTML tags first (security-first approach)

    // Define allowed container tags (opening and closing pairs)
    const allowedContainerTags = ['strong', 'b', 'em', 'i', 'span', 'p', 'div', 'small', 'mark', 'del', 'ins', 'sub', 'sup', 'code', 'kbd', 'samp'];

    // Process container tags - normalize and clean
    allowedContainerTags.forEach(tag => {
        // Convert semantic equivalents (b->strong, i->em)
        const targetTag = tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag;

        // Replace opening tags (strip any attributes for security)
        const openingRegex = new RegExp(`<${tag}(\\s[^>]*)?>`, 'gi');
        processedText = processedText.replace(openingRegex, `<${targetTag}>`);

        // Replace closing tags
        const closingRegex = new RegExp(`</${tag}>`, 'gi');
        processedText = processedText.replace(closingRegex, `</${targetTag}>`);
    });

    // Handle self-closing tags
    processedText = processedText
        .replace(/<br\s*\/?>/gi, '<br>') // Normalize <br>, <br/>, <br />
        .replace(/<hr\s*\/?>/gi, '<hr>'); // Normalize <hr>, <hr/>, <hr />

    // Remove any remaining HTML tags that aren't in our allowed list
    const allowedTagsPattern = 'br|hr|strong|em|span|p|div|small|mark|del|ins|sub|sup|code|kbd|samp';
    processedText = processedText.replace(
        new RegExp(`<(?!\\/?(?:${allowedTagsPattern})\\b)[^>]*>`, 'gi'),
        ''
    );

    // Remove dangerous attributes and protocols (in case any slipped through).
    // The regex handles quoted ("val", 'val') AND unquoted (val) attribute values.
    processedText = processedText
        .replace(/on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '') // Remove event handlers
        .replace(/(javascript|vbscript|data):/gi, ''); // Remove dangerous protocols

    // STEP 2: Decode HTML entities AFTER tag processing (security)

    // Common HTML entities mapping
    const htmlEntities: Record<string, string> = {
        '&amp;': '&',
        '&lt;': '<',
        '&gt;': '>',
        '&quot;': '"',
        '&#39;': "'",
        '&apos;': "'",
        '&nbsp;': ' ',
        '&laquo;': '«',
        '&raquo;': '»',
        '&ldquo;': '"',
        '&rdquo;': '"',
        '&lsquo;': '\'',
        '&rsquo;': '\'',
        '&ndash;': '–',
        '&mdash;': '—',
        '&hellip;': '…',
        '&copy;': '©',
        '&reg;': '®',
        '&trade;': '™',
        '&euro;': '€',
        '&pound;': '£',
        '&yen;': '¥',
        '&sect;': '§',
        '&para;': '¶',
        '&bull;': '•',
        '&larr;': '←',
        '&uarr;': '↑',
        '&rarr;': '→',
        '&darr;': '↓',
        '&harr;': '↔'
    };

    // Decode named HTML entities
    Object.entries(htmlEntities).forEach(([entity, replacement]) => {
        processedText = processedText.replace(new RegExp(entity, 'gi'), replacement);
    });

    // Handle numeric HTML entities (&#123; format)
    processedText = processedText.replace(/&#(\d+);/g, (match, num) => {
        const charCode = parseInt(num, 10);
        // Only allow safe character codes (printable characters)
        if (charCode >= 32 && charCode <= 126 || charCode >= 160 && charCode <= 255) {
            return String.fromCharCode(charCode);
        }
        return match; // Keep original if not safe
    });

    // Handle hexadecimal HTML entities (&#x1A; format)
    processedText = processedText.replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => {
        const charCode = parseInt(hex, 16);
        // Only allow safe character codes
        if (charCode >= 32 && charCode <= 126 || charCode >= 160 && charCode <= 255) {
            return String.fromCharCode(charCode);
        }
        return match; // Keep original if not safe
    });

    // STEP 3: Post-decode safety pass — re-strip any tags/attributes that entity decoding
    // may have introduced. Critically, allowed tags are RECONSTRUCTED without attributes
    // (matching Step 1's behavior) rather than preserved as-is. This prevents entity-encoded
    // event handlers like &#60;span onclick=alert(1)&#62; from surviving through decoding.
    const allowedTagSet = new Set(['br', 'hr', 'strong', 'em', 'span', 'p', 'div', 'small', 'mark', 'del', 'ins', 'sub', 'sup', 'code', 'kbd', 'samp']);
    processedText = processedText.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g, (match, tagName) => {
        const normalizedTag = tagName.toLowerCase();
        if (!allowedTagSet.has(normalizedTag)) return '';
        // Reconstruct clean tag without any attributes — never preserve raw match
        return match.startsWith('</') ? `</${normalizedTag}>` : `<${normalizedTag}>`;
    });

    // STEP 4: Final cleanup
    processedText = processedText.trim();

    return processedText;
};

/**
 * Alternative function that converts simple HTML to plain text
 * Useful when you want to strip all HTML and just get the text content
 */
export const htmlToPlainText = (html: string): string => {
    if (!html) {
        return '';
    }

    return html
        .replace(/<br\s*\/?>/gi, '\n') // Convert <br> to newlines
        .replace(/<\/p>/gi, '\n\n') // Convert </p> to double newlines
        .replace(/<[^>]*>/g, '') // Remove all HTML tags
        .replace(/&nbsp;/gi, ' ') // Convert &nbsp; to spaces
        .replace(/&amp;/gi, '&') // Convert &amp; to &
        .replace(/&lt;/gi, '<') // Convert &lt; to <
        .replace(/&gt;/gi, '>') // Convert &gt; to >
        .replace(/&quot;/gi, '"') // Convert &quot; to "
        .replace(/&#39;/gi, "'") // Convert &#39; to '
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim();
};