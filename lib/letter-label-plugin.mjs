/**
 * Custom Letter Labeling Plugin for FreeSewing
 * 
 * This plugin overrides the default title macro to use letter labels (A, B, C...)
 * instead of numbers. It also generates clean SVG output with minimal annotations.
 * 
 * Part Letter Mapping:
 *   A - Back
 *   B - Front Right  
 *   C - Front Left
 *   D - Yoke
 *   E - Collar
 *   F - Collar Stand
 *   G - Sleeve
 *   H - Cuff
 *   I - Sleeve Placket Overlap
 *   J - Sleeve Placket Underlap
 *   K - Button Placket
 *   L - Buttonhole Placket
 */

// Part name to letter mapping
export const PART_LETTERS = {
    'simon.back': 'A',
    'simon.frontRight': 'B',
    'simon.frontLeft': 'C',
    'simon.yoke': 'D',
    'simon.collar': 'E',
    'simon.collarStand': 'F',
    'simon.sleeve': 'G',
    'simon.cuff': 'H',
    'simon.sleevePlacketOverlap': 'I',
    'simon.sleevePlacketUnderlap': 'J',
    'simon.buttonPlacket': 'K',
    'simon.buttonholePlacket': 'L',
};

// Reverse mapping for JSON output
export const LETTER_TO_PART = Object.fromEntries(
    Object.entries(PART_LETTERS).map(([part, letter]) => [letter, part.replace('simon.', '')])
);

/**
 * Custom title macro that uses letters instead of numbers
 */
const letterTitleMacro = function (config, { Point, points, scale, store, part, log, complete }) {
    // Skip if complete is false and not forced
    if (!complete && !config.force) return;

    const partName = part.name;
    const letter = PART_LETTERS[partName] || '?';

    // Store the letter mapping
    store.set(['partLetters', partName], letter);

    // Default config
    const mc = {
        scale: (config.scale || 1) * scale,
        at: config.at || new Point(0, 0),
        rotation: config.rotation || 0,
        id: config.id || 'title',
    };

    // Calculate transform
    const transform =
        `matrix(${mc.scale}, 0, 0, ${mc.scale}, ` +
        `${mc.at.x - mc.scale * mc.at.x}, ` +
        `${mc.at.y - mc.scale * mc.at.y}) ` +
        `rotate(${mc.rotation} ${mc.at.x} ${mc.at.y})`;

    // Create single letter label - large, bold, centered
    const letterId = `_letterLabel_${partName}`;
    points[letterId] = mc.at
        .clone()
        .attr('data-text', letter, true)
        .attr('data-text-class', 'text-4xl fill-note font-bold center')
        .attr('data-text-transform', transform)
        .attr('data-render-always', 1);

    // Store IDs for potential removal
    store.storeMacroIds(mc.id, { points: { letter: letterId } });

    return store.getMacroIds(mc.id);
};

/**
 * Remove letter title macro
 */
const rmLetterTitle = (id = 'title', { store, part }) => {
    store.removeMacroNodes(id, 'title', part);
};

/**
 * Custom FreeSewing Plugin for Letter Labels
 */
export const letterLabelPlugin = {
    name: 'letterLabelPlugin',
    version: '1.0.0',
    macros: {
        title: letterTitleMacro,
        rmtitle: rmLetterTitle,
    },
};

/**
 * Clean SVG processing - removes unnecessary elements, keeps only outlines
 */
export function processCleanSvg(svg, options = {}) {
    const config = {
        strokeColor: options.strokeColor || '#000000',
        strokeWidth: options.strokeWidth || 0.5,
        backgroundColor: options.backgroundColor || '#FFFFFF',
        removeText: options.removeText !== false,
        removeDimensions: options.removeDimensions !== false,
        removeLogos: options.removeLogos !== false,
        ...options,
    };

    let processed = svg;

    // Remove style blocks (they contain fill rules for .fabric class)
    processed = processed.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');

    // Remove defs section (contains button, notch definitions with fills)
    processed = processed.replace(/<defs>[\s\S]*?<\/defs>/gi, '');

    // Remove all use elements (buttons, notches, logos)
    processed = processed.replace(/<use[^>]*>[\s\S]*?<\/use>/gi, '');
    processed = processed.replace(/<use[^>]*\/>/gi, '');

    // Remove all text elements
    if (config.removeText) {
        processed = processed.replace(/<text[^>]*>[\s\S]*?<\/text>/gi, '');
        processed = processed.replace(/<textPath[^>]*>[\s\S]*?<\/textPath>/gi, '');
    }

    // Remove hidden paths (data annotations)
    processed = processed.replace(/<path[^>]*class="[^"]*hidden[^"]*"[^>]*\/>/gi, '');
    processed = processed.replace(/<path[^>]*class="[^"]*hidden[^"]*"[^>]*>[^<]*<\/path>/gi, '');

    // CRITICAL: Add fill="none" to ALL path elements
    // Handles paths with class="fabric" that have implicit fills from CSS
    processed = processed.replace(/<path\s+/gi, '<path fill="none" ');

    // Replace any existing fill attributes with none
    processed = processed.replace(/fill\s*=\s*"[^"]*"/gi, 'fill="none"');

    // Set stroke on all paths
    processed = processed.replace(/<path\s+fill="none"\s+(?!.*stroke=)/gi,
        `<path fill="none" stroke="${config.strokeColor}" stroke-width="${config.strokeWidth}" `);

    // Update existing strokes
    processed = processed.replace(/stroke\s*=\s*"[^"]*"/gi, `stroke="${config.strokeColor}"`);
    processed = processed.replace(/stroke-width\s*=\s*"[^"]*"/gi, `stroke-width="${config.strokeWidth}"`);

    // Remove circles (notch markers)
    processed = processed.replace(/<circle[^>]*\/>/gi, '');
    processed = processed.replace(/<circle[^>]*>[^<]*<\/circle>/gi, '');

    // Add white background
    if (config.backgroundColor !== 'none') {
        processed = processed.replace(
            /(<svg[^>]*>)/i,
            `$1\n<rect width="100%" height="100%" fill="${config.backgroundColor}"/>`
        );
    }

    return processed;
}

/**
 * Extract part information from pattern for JSON output
 */
export function extractPartInfo(pattern) {
    const parts = {};
    const setStores = pattern.setStores;

    // Get pattern parts info
    if (setStores && setStores[0]) {
        const store = setStores[0];

        // Iterate through all stacks to find part info
        for (const [stackName, stack] of Object.entries(pattern.stacks || {})) {
            const partName = stack?.parts?.[0]?.name;
            if (!partName) continue;

            const letter = PART_LETTERS[partName];
            if (!letter) continue;

            // Get bounding box for dimensions
            const bbox = stack.topLeft && stack.bottomRight ? {
                width: Math.round(stack.bottomRight.x - stack.topLeft.x),
                height: Math.round(stack.bottomRight.y - stack.topLeft.y),
            } : { width: 0, height: 0 };

            parts[letter] = {
                name: partName.replace('simon.', ''),
                displayName: LETTER_TO_PART[letter].replace(/([A-Z])/g, ' $1').trim(),
                ...bbox,
            };
        }
    }

    return parts;
}

/**
 * Generate JSON mapping file
 */
export function generatePartMapping(pattern, measurements, options = {}) {
    return {
        patternName: 'Simon Shirt',
        generatedAt: new Date().toISOString(),
        style: options.styleName || 'default',
        measurements: { ...measurements },
        parts: extractPartInfo(pattern),
        letterMap: LETTER_TO_PART,
    };
}
