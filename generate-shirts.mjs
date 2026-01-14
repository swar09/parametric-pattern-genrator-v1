import { Simon } from '@freesewing/simon';
import * as fs from 'fs';
import * as yaml from 'yaml';
import * as path from 'path';

// ============================================
// CONFIGURATION - Customize your output here
// ============================================
const CONFIG = {
    strokeColor: '#FFFFFF',      // Pattern line color (white)
    backgroundColor: '#FFFFFF',     // Background color ('none' for transparent)
    strokeWidth: 0.5,            // Line thickness
    removeText: true,            // Remove all text annotations
    removeLogos: true,           // Remove FreeSewing logos
};

// Post-process SVG to apply custom styling
function processSvg(svg, config) {
    let processed = svg;

    // Remove text elements if configured
    if (config.removeText) {
        // Remove all <text> elements
        processed = processed.replace(/<text[^>]*>[\s\S]*?<\/text>/gi, '');
        // Remove text on paths
        processed = processed.replace(/<textPath[^>]*>[\s\S]*?<\/textPath>/gi, '');
    }

    // Remove logos if configured
    if (config.removeLogos) {
        processed = processed.replace(/<use[^>]*href="#logo"[^>]*\/>/gi, '');
        processed = processed.replace(/<g[^>]*id="logo"[^>]*>[\s\S]*?<\/g>/gi, '');
    }

    // Change stroke colors - replace stroke="currentColor" and stroke colors
    processed = processed.replace(/stroke\s*=\s*"[^"]*"/gi, `stroke="${config.strokeColor}"`);
    processed = processed.replace(/stroke:\s*[^;}"]+/gi, `stroke: ${config.strokeColor}`);

    // Change fill for paths (keep none for transparency)
    processed = processed.replace(/fill\s*=\s*"currentColor"/gi, `fill="${config.strokeColor}"`);

    // Update stroke-width
    processed = processed.replace(/stroke-width\s*=\s*"[^"]*"/gi, `stroke-width="${config.strokeWidth}"`);
    processed = processed.replace(/stroke-width:\s*[^;}"]+/gi, `stroke-width: ${config.strokeWidth}`);

    // Add background if specified
    if (config.backgroundColor !== 'none') {
        // Insert a background rect after the opening svg tag
        processed = processed.replace(
            /(<svg[^>]*>)/i,
            `$1\n<rect width="100%" height="100%" fill="${config.backgroundColor}"/>`
        );
    }

    return processed;
}

// Read measurements from YAML file
const yamlContent = fs.readFileSync('./00000.yaml', 'utf8');
const data = yaml.parse(yamlContent);
const body = data.body;

// Convert YAML measurements to FreeSewing measurements (in mm)
// FreeSewing uses millimeters, YAML appears to be in cm - converting
const measurements = {
    // Core measurements required by Simon
    biceps: body.bust * 0.30 * 10,           // Estimated from bust (30% of bust)
    chest: body.bust * 10,                    // cm to mm
    hips: body.hips * 10,                     // cm to mm
    hpsToWaistBack: body.waist_line * 10,     // Using waist_line as HPS to waist
    neck: body.neck_w * Math.PI * 10,         // Neck circumference from width
    shoulderSlope: body.shoulder_incl,        // Shoulder slope in degrees
    shoulderToShoulder: body.shoulder_w * 10, // cm to mm
    waist: body.waist * 10,                   // cm to mm
    waistToHips: body.hips_line * 10,         // cm to mm
    wrist: body.wrist * Math.PI * 10,         // Wrist circumference from width
    shoulderToWrist: body.arm_length * 10,    // cm to mm
    waistToArmpit: body.armscye_depth * 10,   // cm to mm
    hpsToBust: body.bust_line * 10,           // HPS to bust line
    highBust: body.underbust * 10,            // Using underbust as high bust approximation
};

console.log('Measurements loaded:', measurements);

// Define 5 different shirt styles
const shirtStyles = [
    {
        name: 'classic_formal',
        description: 'Classic Formal Dress Shirt',
        options: {
            // Fit options
            chestEase: 0.12,      // 12% - fitted
            waistEase: 0.15,      // 15%
            hipsEase: 0.15,       // 15%
            bicepsEase: 0.15,     // 15%
            collarEase: 0.03,     // 3%
            shoulderEase: 0.02,   // 2%
            lengthBonus: 0.25,    // 25% - for tucking
            // Style options
            hemStyle: 'classic',
            buttonPlacketStyle: 'classic',
            sleevePlacketWidth: 0.25,
            cuffStyle: 'roundedBarrelCuff',
        }
    },
    {
        name: 'slim_fit',
        description: 'Modern Slim Fit Shirt',
        options: {
            chestEase: 0.08,      // 8% - slim fit
            waistEase: 0.10,      // 10%
            hipsEase: 0.10,       // 10%
            bicepsEase: 0.10,     // 10%
            collarEase: 0.02,     // 2%
            shoulderEase: 0.01,   // 1%
            lengthBonus: 0.20,    // 20%
            hemStyle: 'classic',
            buttonPlacketStyle: 'seamless',
        }
    },
    {
        name: 'relaxed_casual',
        description: 'Relaxed Casual Shirt',
        options: {
            chestEase: 0.20,      // 20% - relaxed
            waistEase: 0.22,      // 22%
            hipsEase: 0.22,       // 22%
            bicepsEase: 0.20,     // 20%
            collarEase: 0.04,     // 4%
            shoulderEase: 0.04,   // 4%
            lengthBonus: 0.15,    // 15% - untucked style
            hemStyle: 'baseball',
            hemCurve: 0.5,
        }
    },
    {
        name: 'business_regular',
        description: 'Business Regular Fit Shirt',
        options: {
            chestEase: 0.15,      // 15% - standard
            waistEase: 0.18,      // 18%
            hipsEase: 0.18,       // 18%
            bicepsEase: 0.15,     // 15%
            collarEase: 0.03,     // 3%
            shoulderEase: 0.02,   // 2%
            lengthBonus: 0.28,    // 28% - full tuck
            hemStyle: 'classic',
            buttonPlacketStyle: 'classic',
            boxPleat: true,
            splitYoke: true,
        }
    },
    {
        name: 'tailored_premium',
        description: 'Tailored Premium Shirt',
        options: {
            chestEase: 0.10,      // 10% - tailored
            waistEase: 0.12,      // 12%
            hipsEase: 0.12,       // 12%
            bicepsEase: 0.12,     // 12%
            collarEase: 0.025,    // 2.5%
            shoulderEase: 0.015,  // 1.5%
            lengthBonus: 0.22,    // 22%
            hemStyle: 'classic',
            buttonPlacketStyle: 'classic',
            backdarts: true,
            splitYoke: true,
            yokeHeight: 0.6,
        }
    }
];

// Create output directory
const outputDir = './output_patterns';
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// Generate patterns for each style
console.log('\n=== Generating 5 SVG Shirt Patterns ===\n');

for (const style of shirtStyles) {
    try {
        console.log(`Generating: ${style.description}...`);

        // Create pattern instance
        const pattern = new Simon({
            measurements: measurements,
            options: style.options
        });

        // Draft the pattern
        pattern.draft();

        // Render to SVG
        let svg = pattern.render();

        // Apply custom styling (color, remove text, etc.)
        svg = processSvg(svg, CONFIG);

        // Save to file
        const filename = path.join(outputDir, `${style.name}.svg`);
        fs.writeFileSync(filename, svg);

        console.log(`  ✓ Saved: ${filename}`);
        console.log(`    Style: ${style.description}`);
        console.log(`    Chest ease: ${style.options.chestEase * 100}%`);
        console.log('');

    } catch (error) {
        console.error(`  ✗ Error generating ${style.name}:`, error.message);
    }
}

console.log('\n=== Pattern Generation Complete ===');
console.log(`Output directory: ${path.resolve(outputDir)}`);
