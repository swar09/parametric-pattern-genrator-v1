/**
 * Clean Pattern Generator for Fit Styles (Relaxed & Regular)
 * 
 * Generates Simon Button-Down Shirt patterns with:
 * - Clean SVG output (borders only, no fills)
 * - JSON mapping file (letter → part name with dimensions)
 * - Two fit styles: Relaxed and Regular
 * 
 * Usage:
 *   node generate-fit-styles-clean.mjs                    # Uses default 00000.yaml
 *   node generate-fit-styles-clean.mjs male_slim_175.yaml # Uses specific measurement file
 */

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

// ============================================
// CONFIGURATION
// ============================================
const CONFIG = {
    // Output styling
    strokeColor: '#000000',        // Black outlines
    strokeWidth: 0.3,              // Thin lines for precision
    backgroundColor: '#FFFFFF',    // White background

    // What to remove from SVG
    removeText: true,              // Remove all text except letters
    removeDimensions: true,        // Remove dimension annotations
    removeLogos: true,             // Remove FreeSewing logo
    removeCutlist: true,           // Remove cut instructions
    keepLetterLabels: true,        // Keep our letter labels
};

// ============================================
// FIT STYLES - RELAXED AND REGULAR
// ============================================
const FIT_STYLES = {
    fit_relaxed: {
        name: 'fit_relaxed',
        description: 'Relaxed Fit - Simon Button-Down Shirt',
        options: {
            // Relaxed ease values (22% ease for comfort)
            chestEase: 0.22,
            waistEase: 0.22,
            hipsEase: 0.22,
            bicepsEase: 0.22,

            // Default shirt options
            sleevestyle: 'long',
            cuffStyle: 'angledBarrelCuff',
            hemStyle: 'straight',
            collarAngle: 85,
            lengthBonus: 0.20,
        }
    },
    fit_regular: {
        name: 'fit_regular',
        description: 'Regular Fit - Simon Button-Down Shirt',
        options: {
            // Regular ease values (15% ease for standard fit)
            chestEase: 0.15,
            waistEase: 0.15,
            hipsEase: 0.15,
            bicepsEase: 0.15,

            // Default shirt options
            sleevestyle: 'long',
            cuffStyle: 'angledBarrelCuff',
            hemStyle: 'straight',
            collarAngle: 85,
            lengthBonus: 0.20,
        }
    }
};

// ============================================
// MEASUREMENT CONVERSION FORMULAS
// ============================================

/**
 * Convert YAML body measurements to FreeSewing format (mm)
 * 
 * Formula breakdown:
 *   - All linear measurements: value × 10 (cm to mm)
 *   - Neck circumference: neck_width × π × 10 (estimate if not provided)
 *   - Wrist circumference: wrist × π × 10 (estimate if not provided)
 *   - Biceps: bust × 0.30 × 10 (estimate from bust if not provided)
 *   - High bust: underbust × 10 or bust × 0.85 × 10
 */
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

// ============================================
// PATTERN GENERATION
// ============================================

/**
 * Generate pattern from measurements with specific fit style
 */
function generatePattern(measurements, fitStyle) {
    const pattern = new Simon({
        measurements,
        options: fitStyle.options,
    });

    // Draft the pattern
    pattern.draft();

    return pattern;
}

/**
 * Render pattern to clean SVG (outlines only, no fills)
 */
function renderCleanSvg(pattern) {
    // Render to SVG
    let svg = pattern.render();

    // Process for clean output
    svg = processCleanSvg(svg, CONFIG);

    return svg;
}

/**
 * Extract bounding box dimensions from each pattern part
 */
function extractPartDimensions(pattern) {
    const parts = {};

    // Access the stacks which contain rendered parts
    for (const [stackName, stack] of Object.entries(pattern.stacks || {})) {
        const partInfo = stack?.parts?.[0];
        if (!partInfo) continue;

        const partName = partInfo.name;
        const letter = PART_LETTERS[partName];
        if (!letter) continue;

        // Calculate dimensions from bounding box
        // Formula: (bottomRight - topLeft) × 10 / 10 (round to 1 decimal)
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

/**
 * Format part name for display
 */
function formatPartName(partName) {
    return partName
        .replace('simon.', '')
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, str => str.toUpperCase())
        .trim();
}

// ============================================
// MAIN EXECUTION
// ============================================

async function main() {
    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║   SIMON BUTTON-DOWN SHIRT - FIT STYLES PATTERN GENERATOR   ║');
    console.log('║               (Fit Relaxed & Fit Regular)                  ║');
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

    // Create output directory
    const outputDir = './output_patterns/clean/fit_styles';
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate output filename base from input
    const baseName = path.basename(finalPath, '.yaml');
    const results = [];

    // Generate patterns for both fit styles
    for (const [styleName, fitStyle] of Object.entries(FIT_STYLES)) {
        console.log(`\n🧵 Generating ${fitStyle.description}...`);

        // Generate pattern
        const pattern = generatePattern(measurements, fitStyle);

        // Render clean SVG
        console.log('   ✏️  Rendering clean SVG (outlines only)...');
        const svg = renderCleanSvg(pattern);

        // Extract part information
        const parts = extractPartDimensions(pattern);

        // Save SVG
        const svgPath = path.join(outputDir, `${baseName}_${styleName}_pattern.svg`);
        fs.writeFileSync(svgPath, svg);
        console.log(`   ✅ SVG saved: ${svgPath}`);

        // Generate and save JSON mapping
        const jsonData = {
            patternName: 'Simon Button-Down Shirt',
            fitStyle: fitStyle.description,
            sourceFile: finalPath,
            generatedAt: new Date().toISOString(),
            bodyType: {
                height: body.height,
                chest: body.bust,
                waist: body.waist,
                hips: body.hips,
            },
            styleOptions: fitStyle.options,
            measurements: measurements,
            measurementUnit: 'mm',
            parts: parts,
            letterMap: LETTER_TO_PART,
        };

        const jsonPath = path.join(outputDir, `${baseName}_${styleName}_parts.json`);
        fs.writeFileSync(jsonPath, JSON.stringify(jsonData, null, 2));
        console.log(`   ✅ JSON saved: ${jsonPath}`);

        results.push({ styleName, svgPath, jsonPath, parts });

        // Print part summary for this style
        console.log(`\n   📋 Pattern Parts (${fitStyle.description}):`);
        console.log('      ┌────────┬──────────────────────────┬─────────────────────┐');
        console.log('      │ Letter │ Part Name                │ Dimensions (mm)     │');
        console.log('      ├────────┼──────────────────────────┼─────────────────────┤');

        const sortedParts = Object.entries(parts).sort(([a], [b]) => a.localeCompare(b));
        for (const [letter, info] of sortedParts) {
            const name = info.displayName.padEnd(24);
            const dims = `${info.widthMm} × ${info.heightMm}`.padEnd(19);
            console.log(`      │   ${letter}    │ ${name} │ ${dims} │`);
        }
        console.log('      └────────┴──────────────────────────┴─────────────────────┘');
    }

    console.log('\n\n🎉 Pattern generation complete!');
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log('Generated patterns:');
    results.forEach(r => {
        console.log(`  📁 ${r.styleName}:`);
        console.log(`     SVG:  ${r.svgPath}`);
        console.log(`     JSON: ${r.jsonPath}`);
    });
    console.log('\n');

    return results;
}

// Run
main().catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
});
