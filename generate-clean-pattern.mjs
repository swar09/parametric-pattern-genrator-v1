import { Simon } from '@freesewing/simon';
import * as fs from 'fs';
import * as yaml from 'yaml';
import * as path from 'path';
import {
    letterLabelPlugin,
    processCleanSvg,
    generatePartMapping,
    PART_LETTERS,
    LETTER_TO_PART
} from './lib/letter-label-plugin.mjs';

const CONFIG = {
    strokeColor: '#000000',
    strokeWidth: 0.3,
    backgroundColor: '#FFFFFF',
    removeText: true,
    removeDimensions: true,
    removeLogos: true,
    removeCutlist: true,
    keepLetterLabels: true,

    defaultStyle: {
        sleevestyle: 'long',
        cuffStyle: 'angledBarrelCuff',
        hemStyle: 'straight',
        collarAngle: 85,
        chestEase: 0.12,
        waistEase: 0.12,
        hipsEase: 0.12,
        lengthBonus: 0.20,
    },
};


function convertMeasurements(body) {
    return {
        chest: body.bust * 10,
        waist: body.waist * 10,
        hips: body.hips * 10,
        shoulderToShoulder: body.shoulder_w * 10,
        shoulderToWrist: body.arm_length * 10,
        waistToHips: body.hips_line * 10,
        waistToArmpit: body.armscye_depth * 10,
        hpsToWaistBack: body.waist_line * 10,
        hpsToBust: body.bust_line * 10,
        shoulderSlope: body.shoulder_incl,
        biceps: (body.biceps || body.bust * 0.30) * 10,
        neck: (body.neck_circumference || body.neck_w * Math.PI) * 10,
        wrist: (body.wrist_circumference || body.wrist * Math.PI) * 10,
        highBust: (body.underbust || body.bust * 0.85) * 10,
    };
}

function generatePattern(measurements, options = {}) {
    const pattern = new Simon({
        measurements,
        options: { ...CONFIG.defaultStyle, ...options },
    });

    pattern.draft();
    return pattern;
}


function renderCleanSvg(pattern) {
    let svg = pattern.render();
    svg = processCleanSvg(svg, CONFIG);
    return svg;
}


function extractPartDimensions(pattern) {
    const parts = {};

    for (const [stackName, stack] of Object.entries(pattern.stacks || {})) {
        const partInfo = stack?.parts?.[0];
        if (!partInfo) continue;

        const partName = partInfo.name;
        const letter = PART_LETTERS[partName];
        if (!letter) continue;

        let width = 0, height = 0;
        if (stack.topLeft && stack.bottomRight) {
            width = Math.round((stack.bottomRight.x - stack.topLeft.x) * 10) / 10;
            height = Math.round((stack.bottomRight.y - stack.topLeft.y) * 10) / 10;
        }

        parts[letter] = {
            name: partName.replace('simon.', ''),
            displayName: formatPartName(partName),
            widthMm: width,
            heightMm: height,
        };
    }

    return parts;
}


function formatPartName(partName) {
    return partName
        .replace('simon.', '')
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, str => str.toUpperCase())
        .trim();
}


async function main() {
    const inputFile = process.argv[2] || '00000.yaml';
    const inputPath = inputFile.includes('/') || inputFile.includes('\\')
        ? inputFile
        : path.join('./sample_measurements', inputFile).replace(/\\/g, '/');

    let finalPath = inputPath;
    if (!fs.existsSync(finalPath)) {
        finalPath = `./${inputFile}`;
    }
    if (!fs.existsSync(finalPath)) {
        process.exit(1);
    }

    const yamlContent = fs.readFileSync(finalPath, 'utf8');
    const data = yaml.parse(yamlContent);
    const body = data.body;

    const measurements = convertMeasurements(body);
    const pattern = generatePattern(measurements);
    const svg = renderCleanSvg(pattern);
    const parts = extractPartDimensions(pattern);

    const outputDir = './output_patterns/clean';
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const baseName = path.basename(finalPath, '.yaml');

    const svgPath = path.join(outputDir, `${baseName}_pattern.svg`);
    fs.writeFileSync(svgPath, svg);

    const jsonData = {
        patternName: 'Simon Shirt',
        sourceFile: finalPath,
        generatedAt: new Date().toISOString(),
        bodyType: {
            height: body.height,
            chest: body.bust,
            waist: body.waist,
            hips: body.hips,
        },
        measurements: measurements,
        measurementUnit: 'mm',
        parts: parts,
        letterMap: LETTER_TO_PART,
    };

    const jsonPath = path.join(outputDir, `${baseName}_parts.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(jsonData, null, 2));

    console.log(svgPath);
    console.log(jsonPath);

    return { svgPath, jsonPath, parts };
}

main().catch(err => {
    process.exit(1);
});
