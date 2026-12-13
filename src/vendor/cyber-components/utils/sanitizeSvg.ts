/**
 * Sanitizes SVG strings by removing dangerous elements and attributes
 * that could be used for XSS attacks.
 */

const ALLOWED_SVG_ELEMENTS = new Set([
    'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
    'rect', 'text', 'tspan', 'textpath', 'defs', 'clippath', 'mask',
    'pattern', 'image', 'use', 'symbol', 'marker', 'lineargradient',
    'radialgradient', 'stop', 'filter', 'fegaussianblur', 'feoffset',
    'feblend', 'fecolormatrix', 'fecomponenttransfer', 'fecomposite',
    'feconvolvematrix', 'fediffuselighting', 'fedisplacementmap',
    'feflood', 'feimage', 'femerge', 'femergenode', 'femorphology',
    'fespecularlighting', 'fetile', 'feturbulence', 'title', 'desc',
    'metadata',
    // NOTE: <animate>, <animatetransform>, <animatemotion>, <set> are intentionally
    // excluded — they can animate href to javascript: at runtime (SVG XSS vector)
]);

const DANGEROUS_ATTRIBUTES_PATTERN = /^on/i;
const DANGEROUS_URL_PATTERN = /^\s*(javascript|data)\s*:/i;

/**
 * Sanitizes an SVG string by parsing it and removing potentially dangerous
 * elements (script, foreignObject, etc.) and event handler attributes.
 *
 * @param svgString - Raw SVG markup string
 * @returns Sanitized SVG string safe for dangerouslySetInnerHTML
 */
export default function sanitizeSvg(svgString: string): string {
    if (!svgString) return '';

    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, 'image/svg+xml');

    // Check for parse errors
    const parseError = doc.querySelector('parsererror');
    if (parseError) return '';

    // Sanitize the root <svg> element's own attributes first
    sanitizeAttributes(doc.documentElement);
    sanitizeChildren(doc.documentElement);

    return doc.documentElement.outerHTML;
}

/** Remove dangerous attributes (on* handlers, javascript:/data: URIs) from an element. */
function sanitizeAttributes(el: Element): void {
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
        if (DANGEROUS_ATTRIBUTES_PATTERN.test(attr.name)) {
            el.removeAttribute(attr.name);
        } else if (
            (attr.name === 'href' || attr.name === 'xlink:href') &&
            DANGEROUS_URL_PATTERN.test(attr.value)
        ) {
            el.removeAttribute(attr.name);
        }
    }
}

function sanitizeChildren(node: Element): void {
    const children = Array.from(node.children);
    for (const child of children) {
        const tagName = child.tagName.toLowerCase();

        if (!ALLOWED_SVG_ELEMENTS.has(tagName)) {
            child.remove();
            continue;
        }

        sanitizeAttributes(child);
        sanitizeChildren(child);
    }
}
