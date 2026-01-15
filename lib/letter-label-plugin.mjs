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

export const LETTER_TO_PART = Object.fromEntries(
    Object.entries(PART_LETTERS).map(([part, letter]) => [letter, part.replace('simon.', '')])
);

const letterTitleMacro = function (config, { Point, points, scale, store, part, log, complete }) {
    if (!complete && !config.force) return;

    const partName = part.name;
    const letter = PART_LETTERS[partName] || '?';

    store.set(['partLetters', partName], letter);

    const mc = {
        scale: (config.scale || 1) * scale,
        at: config.at || new Point(0, 0),
        rotation: config.rotation || 0,
        id: config.id || 'title',
    };

    const transform =
        `matrix(${mc.scale}, 0, 0, ${mc.scale}, ` +
        `${mc.at.x - mc.scale * mc.at.x}, ` +
        `${mc.at.y - mc.scale * mc.at.y}) ` +
        `rotate(${mc.rotation} ${mc.at.x} ${mc.at.y})`;

    const letterId = `_letterLabel_${partName}`;
    points[letterId] = mc.at
        .clone()
        .attr('data-text', letter, true)
        .attr('data-text-class', 'text-4xl fill-note font-bold center')
        .attr('data-text-transform', transform)
        .attr('data-render-always', 1);

    store.storeMacroIds(mc.id, { points: { letter: letterId } });

    return store.getMacroIds(mc.id);
};

const rmLetterTitle = (id = 'title', { store, part }) => {
    store.removeMacroNodes(id, 'title', part);
};

export const letterLabelPlugin = {
    name: 'letterLabelPlugin',
    version: '1.0.0',
    macros: {
        title: letterTitleMacro,
        rmtitle: rmLetterTitle,
    },
};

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

    processed = processed.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    processed = processed.replace(/<defs>[\s\S]*?<\/defs>/gi, '');
    processed = processed.replace(/<use[^>]*>[\s\S]*?<\/use>/gi, '');
    processed = processed.replace(/<use[^>]*\/>/gi, '');

    if (config.removeText) {
        processed = processed.replace(/<text[^>]*>[\s\S]*?<\/text>/gi, '');
        processed = processed.replace(/<textPath[^>]*>[\s\S]*?<\/textPath>/gi, '');
    }

    processed = processed.replace(/<path[^>]*class="[^"]*hidden[^"]*"[^>]*\/>/gi, '');
    processed = processed.replace(/<path[^>]*class="[^"]*hidden[^"]*"[^>]*>[^<]*<\/path>/gi, '');

    processed = processed.replace(/<path\s+/gi, '<path fill="none" ');
    processed = processed.replace(/fill\s*=\s*"[^"]*"/gi, 'fill="none"');

    processed = processed.replace(/<path\s+fill="none"\s+(?!.*stroke=)/gi,
        `<path fill="none" stroke="${config.strokeColor}" stroke-width="${config.strokeWidth}" `);

    processed = processed.replace(/stroke\s*=\s*"[^"]*"/gi, `stroke="${config.strokeColor}"`);
    processed = processed.replace(/stroke-width\s*=\s*"[^"]*"/gi, `stroke-width="${config.strokeWidth}"`);

    processed = processed.replace(/<circle[^>]*\/>/gi, '');
    processed = processed.replace(/<circle[^>]*>[^<]*<\/circle>/gi, '');

    if (config.backgroundColor !== 'none') {
        processed = processed.replace(
            /(<svg[^>]*>)/i,
            `$1\n<rect width="100%" height="100%" fill="${config.backgroundColor}"/>`
        );
    }

    return processed;
}

export function extractPartInfo(pattern) {
    const parts = {};
    const setStores = pattern.setStores;

    if (setStores && setStores[0]) {
        const store = setStores[0];

        for (const [stackName, stack] of Object.entries(pattern.stacks || {})) {
            const partName = stack?.parts?.[0]?.name;
            if (!partName) continue;

            const letter = PART_LETTERS[partName];
            if (!letter) continue;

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
