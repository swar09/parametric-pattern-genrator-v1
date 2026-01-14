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

    strokeColor: '#000000',        // Black outlines
    strokeWidth: 0.3,              // Thin lines for precision
    backgroundColor: '#FFFFFF',    // White background

    // What to remove from SVG
    removeText: true,              // Remove all text except letters
    removeDimensions: true,        // Remove dimension annotations
    removeLogos: true,             // Remove FreeSewing logo
    removeCutlist: true,           // Remove cut instructions
    keepLetterLabels: true,        // Keep our letter labels

    // Pattern options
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
        // Core measurements - direct from YAML, converted to mm (×10)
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

        // Use direct measurements if available, otherwise estimate
        biceps: (body.biceps || body.bust * 0.30) * 10,
        neck: (body.neck_circumference || body.neck_w * Math.PI) * 10,
        wrist: (body.wrist_circumference || body.wrist * Math.PI) * 10,
        highBust: (body.underbust || body.bust * 0.85) * 10,
    };
}

/**
 * Get measurement quality report
 */
function checkMeasurementQuality(body) {
    const issues = [];

    if (!body.biceps) {
        issues.push('biceps: estimated from bust × 0.30');
    }
    if (!body.neck_circumference) {
        issues.push('neck: estimated from neck_w × π');
    }
    if (!body.wrist_circumference) {
        issues.push('wrist: estimated from wrist × π');
    }

    return issues;
}


function generatePattern(measurements, options = {}) {
    const pattern = new Simon({
        measurements,
        options: { ...CONFIG.defaultStyle, ...options },
    });

    // Draft the pattern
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
    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║         PARAMETRIC PATTERN GENERATOR - Simon Shirt          ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    // Determine input file
    const inputFile = process.argv[2] || '00000.yaml';
    const inputPath = inputFile.includes('/') || inputFile.includes('\\')
        ? inputFile
        : path.join('./sample_measurements', inputFile).replace(/\\/g, '/');

    // Check if file exists, fallback to root
    let finalPath = inputPath;
    if (!fs.existsSync(finalPath)) {
        finalPath = `./${inputFile}`;
    }
    if (!fs.existsSync(finalPath)) {
        console.error(`❌ Measurement file not found: ${inputFile}`);
        console.log('\nAvailable files:');
        console.log('  - 00000.yaml (default)');
        if (fs.existsSync('./sample_measurements')) {
            fs.readdirSync('./sample_measurements').forEach(f => {
                if (f.endsWith('.yaml')) console.log(`  - ${f}`);
            });
        }
        process.exit(1);
    }

    console.log(`📏 Loading measurements from: ${finalPath}`);

    // Load measurements
    const yamlContent = fs.readFileSync(finalPath, 'utf8');
    const data = yaml.parse(yamlContent);
    const body = data.body;

    // Check measurement quality
    const issues = checkMeasurementQuality(body);
    if (issues.length > 0) {
        console.log('\n⚠️  Measurement estimates (for accuracy, add these to YAML):');
        issues.forEach(issue => console.log(`   • ${issue}`));
    }

    // Convert measurements
    const measurements = convertMeasurements(body);
    console.log('\n📐 Body measurements (converted to mm):');
    console.log(`   Chest: ${measurements.chest}mm | Waist: ${measurements.waist}mm | Hips: ${measurements.hips}mm`);
    console.log(`   Height: ${body.height}cm | Shoulder: ${measurements.shoulderToShoulder}mm`);

    // Generate pattern
    console.log('\n🧵 Generating pattern...');
    const pattern = generatePattern(measurements);

    // Render clean SVG
    console.log('✏️  Rendering clean SVG...');
    const svg = renderCleanSvg(pattern);

    // Extract part information
    const parts = extractPartDimensions(pattern);

    // Create output directory
    const outputDir = './output_patterns/clean';
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate output filename from input
    const baseName = path.basename(finalPath, '.yaml');

    // Save SVG
    const svgPath = path.join(outputDir, `${baseName}_pattern.svg`);
    fs.writeFileSync(svgPath, svg);
    console.log(`\n✅ SVG saved: ${svgPath}`);

    // Generate and save JSON mapping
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
    console.log(`✅ JSON saved: ${jsonPath}`);

    // Print part summary
    console.log('\n📋 Pattern Parts:');
    console.log('   ┌────────┬──────────────────────────┬─────────────────────┐');
    console.log('   │ Letter │ Part Name                │ Dimensions (mm)     │');
    console.log('   ├────────┼──────────────────────────┼─────────────────────┤');

    const sortedParts = Object.entries(parts).sort(([a], [b]) => a.localeCompare(b));
    for (const [letter, info] of sortedParts) {
        const name = info.displayName.padEnd(24);
        const dims = `${info.widthMm} × ${info.heightMm}`.padEnd(19);
        console.log(`   │   ${letter}    │ ${name} │ ${dims} │`);
    }
    console.log('   └────────┴──────────────────────────┴─────────────────────┘');

    console.log('\n🎉 Pattern generation complete!\n');

    return { svgPath, jsonPath, parts };
}

// Run
main().catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
});
