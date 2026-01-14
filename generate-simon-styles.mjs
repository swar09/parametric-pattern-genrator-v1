import { Simon } from '@freesewing/simon';
import * as fs from 'fs';
import * as yaml from 'yaml';
import * as path from 'path';

// ============================================
// CONFIGURATION
// ============================================
const CONFIG = {
    strokeColor: '#ec1111ff',      // Black lines on white background
    backgroundColor: '#FFFFFF',  // White background
    strokeWidth: 0.5,
    removeText: false,
    removeLogos: true,
};

// Post-process SVG
function processSvg(svg, config) {
    let processed = svg;

    if (config.removeText) {
        processed = processed.replace(/<text[^>]*>[\s\S]*?<\/text>/gi, '');
        processed = processed.replace(/<textPath[^>]*>[\s\S]*?<\/textPath>/gi, '');
    }

    if (config.removeLogos) {
        processed = processed.replace(/<use[^>]*href="#logo"[^>]*\/>/gi, '');
        processed = processed.replace(/<g[^>]*id="logo"[^>]*>[\s\S]*?<\/g>/gi, '');
    }

    // Remove dimension arrows/lines (paths with dimension class)
    processed = processed.replace(/<path[^>]*class="[^"]*dimension[^"]*"[^>]*>/gi, '');

    // Update stroke colors
    processed = processed.replace(/stroke\s*=\s*"[^"]*"/gi, `stroke="${config.strokeColor}"`);
    processed = processed.replace(/stroke:\s*[^;}"]+/gi, `stroke: ${config.strokeColor}`);
    processed = processed.replace(/fill\s*=\s*"currentColor"/gi, `fill="${config.strokeColor}"`);
    processed = processed.replace(/stroke-width\s*=\s*"[^"]*"/gi, `stroke-width="${config.strokeWidth}"`);

    // Add background
    if (config.backgroundColor !== 'none') {
        processed = processed.replace(
            /(<svg[^>]*>)/i,
            `$1\n<rect width="100%" height="100%" fill="${config.backgroundColor}"/>`
        );
    }

    return processed;
}

// Read measurements from YAML
const yamlContent = fs.readFileSync('./00000.yaml', 'utf8');
const data = yaml.parse(yamlContent);
const body = data.body;

// Convert to FreeSewing measurements (mm)
const measurements = {
    biceps: body.bust * 0.30 * 10,
    chest: body.bust * 10,
    hips: body.hips * 10,
    hpsToWaistBack: body.waist_line * 10,
    neck: body.neck_w * Math.PI * 10,
    shoulderSlope: body.shoulder_incl,
    shoulderToShoulder: body.shoulder_w * 10,
    waist: body.waist * 10,
    waistToHips: body.hips_line * 10,
    wrist: body.wrist * Math.PI * 10,
    shoulderToWrist: body.arm_length * 10,
    waistToArmpit: body.armscye_depth * 10,
    hpsToBust: body.bust_line * 10,
    highBust: body.underbust * 10,
};

// ============================================
// ALL SIMON SHIRT STYLE VARIATIONS
// ============================================
const simonStyles = [
    // === SLEEVE STYLE VARIATIONS ===
    {
        name: 'long_sleeve_classic',
        description: 'Long Sleeve - Classic Fit',
        options: { sleevestyle: 'long', cuffStyle: 'angledBarrelCuff' }
    },
    {
        name: 'short_sleeve_casual',
        description: 'Short Sleeve - Casual',
        options: { sleevestyle: 'short' }
    },

    // === CUFF STYLE VARIATIONS (6 types) ===
    {
        name: 'cuff_rounded_barrel',
        description: 'Rounded Barrel Cuff',
        options: { cuffStyle: 'roundedBarrelCuff', sleevestyle: 'long' }
    },
    {
        name: 'cuff_angled_barrel',
        description: 'Angled Barrel Cuff',
        options: { cuffStyle: 'angledBarrelCuff', sleevestyle: 'long' }
    },
    {
        name: 'cuff_straight_barrel',
        description: 'Straight Barrel Cuff',
        options: { cuffStyle: 'straightBarrelCuff', sleevestyle: 'long' }
    },
    {
        name: 'cuff_rounded_french',
        description: 'Rounded French Cuff (Cufflinks)',
        options: { cuffStyle: 'roundedFrenchCuff', sleevestyle: 'long' }
    },
    {
        name: 'cuff_angled_french',
        description: 'Angled French Cuff (Cufflinks)',
        options: { cuffStyle: 'angledFrenchCuff', sleevestyle: 'long' }
    },
    {
        name: 'cuff_straight_french',
        description: 'Straight French Cuff (Cufflinks)',
        options: { cuffStyle: 'straightFrenchCuff', sleevestyle: 'long' }
    },

    // === HEM STYLE VARIATIONS (3 types) ===
    {
        name: 'hem_straight',
        description: 'Straight Hem (Formal)',
        options: { hemStyle: 'straight' }
    },
    {
        name: 'hem_baseball',
        description: 'Baseball Hem (Casual)',
        options: { hemStyle: 'baseball', hemCurve: 0.5 }
    },
    {
        name: 'hem_slashed',
        description: 'Slashed Hem (Relaxed)',
        options: { hemStyle: 'slashed', hemCurve: 0.5 }
    },

    // === PLACKET STYLE VARIATIONS ===
    {
        name: 'placket_classic',
        description: 'Classic Placket (Sewn)',
        options: { buttonPlacketStyle: 'classic', buttonholePlacketStyle: 'classic' }
    },
    {
        name: 'placket_seamless',
        description: 'Seamless Placket (French Style)',
        options: { buttonPlacketStyle: 'seamless', buttonholePlacketStyle: 'seamless' }
    },

    // === COLLAR VARIATIONS ===
    {
        name: 'collar_standard',
        description: 'Standard Collar (85°)',
        options: { collarAngle: 85, collarStandWidth: 0.08, collarWidth: 1.2 }
    },
    {
        name: 'collar_cutaway',
        description: 'Cutaway Collar (110°)',
        options: { collarAngle: 110, collarStandWidth: 0.08, collarWidth: 1.2 }
    },
    {
        name: 'collar_narrow',
        description: 'Narrow Collar (70°)',
        options: { collarAngle: 70, collarStandWidth: 0.06, collarWidth: 1.0 }
    },
    {
        name: 'collar_wide_spread',
        description: 'Wide Spread Collar (120°)',
        options: { collarAngle: 120, collarGap: 0.05, collarWidth: 1.3 }
    },
    {
        name: 'collar_tall_stand',
        description: 'Tall Collar Stand',
        options: { collarStandWidth: 0.12, collarWidth: 1.4 }
    },

    // === BACK STYLE VARIATIONS ===
    {
        name: 'back_plain',
        description: 'Plain Back (No darts/pleat)',
        options: { backDarts: 'never', boxPleat: false, splitYoke: false }
    },
    {
        name: 'back_with_darts',
        description: 'Back with Darts (Fitted)',
        options: { backDarts: 'always', boxPleat: false }
    },
    {
        name: 'back_box_pleat',
        description: 'Back with Box Pleat',
        options: { backDarts: 'never', boxPleat: true }
    },
    {
        name: 'back_split_yoke',
        description: 'Split Yoke (Decorative)',
        options: { splitYoke: true }
    },

    // === FIT VARIATIONS ===
    {
        name: 'fit_slim',
        description: 'Slim Fit',
        options: { chestEase: 0.08, waistEase: 0.08, hipsEase: 0.08, bicepsEase: 0.08 }
    },
    {
        name: 'fit_regular',
        description: 'Regular Fit',
        options: { chestEase: 0.15, waistEase: 0.15, hipsEase: 0.15, bicepsEase: 0.15 }
    },
    {
        name: 'fit_relaxed',
        description: 'Relaxed Fit',
        options: { chestEase: 0.22, waistEase: 0.22, hipsEase: 0.22, bicepsEase: 0.22 }
    },

    // === LENGTH VARIATIONS ===
    {
        name: 'length_tucked',
        description: 'Extra Long (For Tucking)',
        options: { lengthBonus: 0.35 }
    },
    {
        name: 'length_standard',
        description: 'Standard Length',
        options: { lengthBonus: 0.20 }
    },
    {
        name: 'length_untucked',
        description: 'Short (Untucked Style)',
        options: { lengthBonus: 0.05 }
    },

    // === COMPLETE STYLE COMBINATIONS ===
    {
        name: 'formal_dress_shirt',
        description: 'Formal Dress Shirt (Complete)',
        options: {
            sleevestyle: 'long',
            cuffStyle: 'angledFrenchCuff',
            hemStyle: 'straight',
            buttonPlacketStyle: 'classic',
            collarAngle: 85,
            collarStandWidth: 0.09,
            backDarts: 'auto',
            chestEase: 0.12,
            lengthBonus: 0.25
        }
    },
    {
        name: 'business_casual_shirt',
        description: 'Business Casual Shirt (Complete)',
        options: {
            sleevestyle: 'long',
            cuffStyle: 'angledBarrelCuff',
            hemStyle: 'straight',
            buttonPlacketStyle: 'seamless',
            collarAngle: 90,
            boxPleat: true,
            chestEase: 0.15,
            lengthBonus: 0.20
        }
    },
    {
        name: 'casual_weekend_shirt',
        description: 'Casual Weekend Shirt (Complete)',
        options: {
            sleevestyle: 'short',
            hemStyle: 'baseball',
            hemCurve: 0.6,
            buttonPlacketStyle: 'seamless',
            collarAngle: 80,
            chestEase: 0.18,
            lengthBonus: 0.10
        }
    },
    {
        name: 'tailored_italian_shirt',
        description: 'Tailored Italian Style (Complete)',
        options: {
            sleevestyle: 'long',
            cuffStyle: 'roundedBarrelCuff',
            hemStyle: 'straight',
            buttonPlacketStyle: 'classic',
            collarAngle: 110,
            collarStandWidth: 0.07,
            backDarts: 'always',
            splitYoke: true,
            chestEase: 0.10,
            waistEase: 0.08,
            lengthBonus: 0.22
        }
    }
];

// Create output directory
const outputDir = './output_patterns/simon_styles';
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

console.log('\n=== Generating All Simon Shirt Style Variations ===\n');
console.log(`Total styles to generate: ${simonStyles.length}\n`);

let successCount = 0;
let failCount = 0;

for (const style of simonStyles) {
    try {
        console.log(`[${successCount + failCount + 1}/${simonStyles.length}] ${style.description}...`);

        const pattern = new Simon({
            measurements: measurements,
            options: style.options
        });

        pattern.draft();
        let svg = pattern.render();
        svg = processSvg(svg, CONFIG);

        const filename = path.join(outputDir, `${style.name}.svg`);
        fs.writeFileSync(filename, svg);

        console.log(`  ✓ ${style.name}.svg`);
        successCount++;

    } catch (error) {
        console.log(`  ✗ Failed: ${error.message.split('\n')[0]}`);
        failCount++;
    }
}

console.log('\n=== Generation Complete ===');
console.log(`Success: ${successCount} | Failed: ${failCount}`);
console.log(`Output: ${path.resolve(outputDir)}`);
