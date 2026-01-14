import { Simon } from '@freesewing/simon';
import * as fs from 'fs';
import * as yaml from 'yaml';
import * as path from 'path';
import PDFDocument from 'pdfkit';
import SVGtoPDF from 'svg-to-pdfkit';

// ============================================
// CONFIGURATION
// ============================================
const CONFIG = {
    strokeColor: '#f80505ff',
    backgroundColor: '#FFFFFF',
    strokeWidth: 0.5,
};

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

// Part name mapping with descriptions
const partInfo = {
    'frontLeft': { label: 'A', name: 'Front Left', description: 'Left front panel with buttonhole placket' },
    'frontRight': { label: 'B', name: 'Front Right', description: 'Right front panel with button placket' },
    'back': { label: 'C', name: 'Back', description: 'Back panel (cut on fold at center back)' },
    'yoke': { label: 'D', name: 'Yoke', description: 'Shoulder yoke piece' },
    'sleeve': { label: 'E', name: 'Sleeve', description: 'Sleeve (cut 2)' },
    'collar': { label: 'F', name: 'Collar', description: 'Collar piece' },
    'collarStand': { label: 'G', name: 'Collar Stand', description: 'Collar band/stand' },
    'cuff': { label: 'H', name: 'Cuff', description: 'Cuff piece (cut 4 fabric, 2 interfacing)' },
    'sleevePlacketUnderlap': { label: 'I', name: 'Sleeve Placket Underlap', description: 'Underlap for sleeve opening' },
    'sleevePlacketOverlap': { label: 'J', name: 'Sleeve Placket Overlap', description: 'Overlap for sleeve opening' },
    'buttonPlacket': { label: 'K', name: 'Button Placket', description: 'Separate button placket (if applicable)' },
    'buttonholePlacket': { label: 'L', name: 'Buttonhole Placket', description: 'Separate buttonhole placket (if applicable)' },
};

// Process SVG - remove text, add labels
function processSvg(svg) {
    let processed = svg;

    // Remove all text
    processed = processed.replace(/<text[^>]*>[\s\S]*?<\/text>/gi, '');
    processed = processed.replace(/<textPath[^>]*>[\s\S]*?<\/textPath>/gi, '');

    // Remove logos
    processed = processed.replace(/<use[^>]*href="#logo"[^>]*\/>/gi, '');
    processed = processed.replace(/<g[^>]*id="logo"[^>]*>[\s\S]*?<\/g>/gi, '');

    // Update styles
    processed = processed.replace(/stroke\s*=\s*"[^"]*"/gi, `stroke="${CONFIG.strokeColor}"`);
    processed = processed.replace(/fill\s*=\s*"currentColor"/gi, `fill="${CONFIG.strokeColor}"`);
    processed = processed.replace(/stroke-width\s*=\s*"[^"]*"/gi, `stroke-width="${CONFIG.strokeWidth}"`);

    return processed;
}

// Extract pattern parts info from rendered pattern
function extractPatternParts(pattern) {
    const parts = [];
    const renderProps = pattern.getRenderProps();

    // Get parts from stacks
    let labelIndex = 0;
    for (const [stackName, stack] of Object.entries(renderProps.stacks || {})) {
        const info = partInfo[stackName] || {
            label: String.fromCharCode(65 + labelIndex),
            name: stackName.replace(/([A-Z])/g, ' $1').trim(),
            description: `Pattern piece: ${stackName}`
        };

        parts.push({
            ...info,
            partName: stackName,
            bounds: null,
            cutInfo: 'Cut as marked'
        });
        labelIndex++;
    }

    return parts;
}

// Generate PDF with pattern and legend
async function generatePDF(styleName, description, options = {}) {
    console.log(`Generating PDF for: ${description}...`);

    // Create pattern
    const pattern = new Simon({
        measurements: measurements,
        options: options
    });

    pattern.draft();

    // Get pattern info
    const patternParts = extractPatternParts(pattern);

    // Render and process SVG
    let svg = pattern.render();
    svg = processSvg(svg);

    // Add letter labels to SVG
    const labeledSvg = addLabelsToSvg(svg, patternParts);

    // Create PDF
    const outputDir = './output_patterns/pdf';
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const pdfPath = path.join(outputDir, `${styleName}.pdf`);
    const doc = new PDFDocument({
        size: 'A3',
        layout: 'landscape',
        margin: 30
    });

    const stream = fs.createWriteStream(pdfPath);
    doc.pipe(stream);

    // Page 1: Pattern with labels
    doc.fontSize(20).text(`Simon Shirt: ${description}`, { align: 'center' });
    doc.moveDown(0.5);

    try {
        SVGtoPDF(doc, labeledSvg, 30, 60, {
            width: doc.page.width - 60,
            height: doc.page.height - 120,
            preserveAspectRatio: 'xMidYMid meet'
        });
    } catch (e) {
        // If SVG embedding fails, save SVG separately
        fs.writeFileSync(path.join(outputDir, `${styleName}.svg`), labeledSvg);
    }

    // Page 2: Legend
    doc.addPage({ size: 'A4', layout: 'portrait', margin: 40 });

    doc.fontSize(24).text('Pattern Legend', { align: 'center' });
    doc.moveDown();

    doc.fontSize(16).text('Pattern Pieces:', { underline: true });
    doc.moveDown(0.5);

    for (const part of patternParts) {
        doc.fontSize(14).fillColor('#000000');
        doc.text(`${part.label}  -  ${part.name}`, { continued: false });
        doc.fontSize(11).fillColor('#444444');
        doc.text(`      ${part.description}`);
        doc.moveDown(0.3);
    }

    doc.moveDown();
    doc.fontSize(16).fillColor('#000000').text('Measurements Used:', { underline: true });
    doc.moveDown(0.5);

    const measInfo = [
        ['Chest', `${(measurements.chest / 10).toFixed(1)} cm`],
        ['Waist', `${(measurements.waist / 10).toFixed(1)} cm`],
        ['Hips', `${(measurements.hips / 10).toFixed(1)} cm`],
        ['Shoulder Width', `${(measurements.shoulderToShoulder / 10).toFixed(1)} cm`],
        ['Arm Length', `${(measurements.shoulderToWrist / 10).toFixed(1)} cm`],
        ['Neck', `${(measurements.neck / 10).toFixed(1)} cm`],
        ['Wrist', `${(measurements.wrist / 10).toFixed(1)} cm`],
    ];

    for (const [name, value] of measInfo) {
        doc.fontSize(12).text(`${name}: ${value}`);
    }

    doc.moveDown();
    doc.fontSize(16).text('Style Options:', { underline: true });
    doc.moveDown(0.5);

    const optionDescriptions = {
        sleevestyle: 'Sleeve Style',
        cuffStyle: 'Cuff Style',
        hemStyle: 'Hem Style',
        collarAngle: 'Collar Angle',
        chestEase: 'Chest Ease',
        buttonPlacketStyle: 'Button Placket',
        backDarts: 'Back Darts',
        boxPleat: 'Box Pleat',
        splitYoke: 'Split Yoke',
    };

    for (const [key, value] of Object.entries(options)) {
        const label = optionDescriptions[key] || key;
        const displayValue = typeof value === 'number' && value < 1 ? `${(value * 100).toFixed(0)}%` : value;
        doc.fontSize(12).text(`${label}: ${displayValue}`);
    }

    doc.end();

    return new Promise((resolve, reject) => {
        stream.on('finish', () => {
            console.log(`  ✓ Saved: ${pdfPath}`);
            resolve(pdfPath);
        });
        stream.on('error', reject);
    });
}

// Add letter labels to SVG parts
function addLabelsToSvg(svg, parts) {
    // Extract viewBox to understand coordinate system
    const viewBoxMatch = svg.match(/viewBox="([^"]+)"/);
    if (!viewBoxMatch) return svg;

    const [minX, minY, width, height] = viewBoxMatch[1].split(' ').map(Number);

    // Find all <g> elements that represent pattern parts and add labels
    let labeledSvg = svg;

    // Add labels as a group at the end of SVG
    const labels = parts.map((part, index) => {
        // Calculate position (spread labels across pattern)
        const cols = Math.ceil(Math.sqrt(parts.length));
        const row = Math.floor(index / cols);
        const col = index % cols;
        const x = minX + (width / (cols + 1)) * (col + 1);
        const y = minY + (height / (Math.ceil(parts.length / cols) + 1)) * (row + 1);

        return `
            <g transform="translate(${x}, ${y})">
                <circle r="15" fill="#FFFFFF" stroke="#000000" stroke-width="2"/>
                <text x="0" y="6" text-anchor="middle" font-size="18" font-weight="bold" fill="#000000">${part.label}</text>
            </g>
        `;
    }).join('\n');

    // Insert labels before closing </svg>
    labeledSvg = labeledSvg.replace('</svg>', `<g id="labels">${labels}</g></svg>`);

    return labeledSvg;
}

// Main execution
async function main() {
    console.log('\n=== Generating PDF Pattern with Legend ===\n');

    // Generate formal dress shirt PDF
    await generatePDF('formal_dress_shirt', 'Formal Dress Shirt', {
        sleevestyle: 'long',
        cuffStyle: 'angledFrenchCuff',
        hemStyle: 'straight',
        buttonPlacketStyle: 'classic',
        collarAngle: 85,
        collarStandWidth: 0.09,
        backDarts: 'auto',
        chestEase: 0.12,
        lengthBonus: 0.25
    });

    console.log('\n=== PDF Generation Complete ===');
    console.log('Output: ./output_patterns/pdf/');
}

main().catch(console.error);
