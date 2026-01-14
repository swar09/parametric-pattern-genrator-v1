# Simon Button-Down Shirt - Drafting Logic Documentation

## Overview

Simon is FreeSewing's parametric button-down dress shirt design. It's one of
the most sophisticated patterns, designed to showcase what's possible with
parametric design. The pattern generates a **formal dress shirt** from body
measurements.

![Formal Dress Shirt Style](./sample/public.avif)

---

## Pattern Architecture

Simon **extends the Brian body block** from FreeSewing, which provides the
basic torso shape. Simon then adds shirt-specific features on top.

```
Brian (Body Block) → Simon (Shirt)
                  ↓
    ┌─────────────────────────────────────┐
    │ Pattern Parts:                      │
    │ • Front (left/right)                │
    │ • Back                              │
    │ • Yoke (single/split)               │
    │ • Sleeve (long/short)               │
    │ • Collar + Collar Stand             │
    │ • Cuffs (6 styles)                  │
    │ • Plackets (button/buttonhole)      │
    │ • Sleeve Placket                    │
    └─────────────────────────────────────┘
```

---

## Core Drafting Algorithm

### 1. Ease Calculation (shared.mjs)

The foundation of the shirt is **ease calculation** - determining how much
larger the shirt should be than the body.

```javascript
// Core formula for body shaping
chest = measurements.chest × (1 + options.chestEase)
waist = measurements.waist × (1 + options.waistEase)
hips = measurements.hips × (1 + options.hipsEase)

// Reduction calculation (how much to take in at waist/hips)
waistReduction = chest - waist
hipsReduction = chest - hips

// If waist > chest, set reduction to 0 (pattern won't work otherwise)
// If waist reduction < hips reduction, set hips = waist (no hourglass shape)
```

### 2. Back Darts Logic

Simon intelligently decides whether to add back darts based on body shape:

```javascript
// Add back darts if:
// 1. User explicitly sets backDarts = 'always', OR
// 2. backDarts = 'auto' AND waistReduction > hipsReduction

if (options.backDarts === 'always' || 
    (options.backDarts === 'auto' && waistReduction > hipsReduction)) {
  // Draft darts
  darts = (waistReduction × backDartShaping) / 4
  nonDarts = (waistReduction × (1 - backDartShaping)) / 4
  
  // Dart center is 60% from CB to side seam
  dartCenter = cbWaist.shiftFractionTowards(waist, 0.6)
  
  // Dart height: 75% of armhole-to-waist distance
  dartTop = dartCenter.shift(90, armhole.dy(waist) × 0.75)
  dartBottom = dartCenter.shift(-90, waistToHips × 0.75)
}
```

### 3. Front Panel Drafting (front.mjs)

```javascript
// 1. Start from Brian front body block
// 2. Calculate hip/waist reduction
// 3. Shape the seam:

hips = hips.shift(180, hipsReduction / 4)
hem = hem.shift(180, hipsReduction / 4)
waist = waist.shift(180, waistReduction / 4)

// 4. Create control points for curved side seam
waistCp1 = waist.shift(-90, waistToHips × 0.5)
waistCp2 = waist.shift(90, armhole.dy(waist) / 2)

// 5. Draw the seam as a bezier curve
path = hips → waist (curved) → armhole
```

### 4. Back Panel + Yoke (back.mjs)

```javascript
// Yoke height calculation
yokeY = s3ArmholeSplit.y + (s3ArmholeSplit.dy(armholePitch) × yokeHeight)

// Split the back armhole at yoke line
[backPart, yokePart] = backArmhole.split(yokeY)

// Optional: Round back (adds curve at yoke for rounded shoulders)
if (roundBack > 0) {
  cbTop = cbYoke.shift(90, armholePitch.x × roundBack)
  cbTopCp1 = cbTop.shift(0, armholePitch.x × 0.5)
}

// Box pleat (shifts armhole points outward)
if (boxPleat) {
  boxPleatWidth = shoulderToShoulder × boxPleatWidthOption
  // Move armhole points by boxPleatFold × 2
  for each armhole point:
    point.shift(0, boxPleatFold × 2)
}
```

### 5. Hem Styles

Three hem styles are supported, each with different geometry:

```javascript
switch (hemStyle) {
  case 'straight':
    // Simple line from center front to side
    path = cfHem → hem → hips
    break
    
  case 'baseball':
    // Curved hem that rises at sides
    bballStart = cfHem.shiftFractionTowards(hem, 0.5)
    bballEnd = hem.shiftFractionTowards(hips, hemCurve)
    // Curve using control points
    path = cfHem → bballStart → curve → bballEnd → hips
    break
    
  case 'slashed':
    // Rounded corner at hem
    radius = hips.dist(hem) × hemCurve
    // Use 'round' macro to create curved corner
    path = rounded_corner(hips → hem → cfHem, radius)
    break
}
```

### 6. Button Placement Logic

```javascript
// Total button area (excluding button-free length at bottom)
fullLength = cfNeck.dist(cfHips)
adjustedLength = fullLength × (1 - buttonFreeLength)

// Even button spacing
spacing = adjustedLength / numberOfButtons

// Place buttons from neck down
for (i = 1; i <= numberOfButtons; i++) {
  buttonPosition = cfNeck.shift(-90, spacing × i)
}

// Optional extra top button (for tie clearance)
if (extraTopButton) {
  topButton = cfNeck.shift(-90, spacing / 2)
}
```

---

## Key Measurements Required

| Measurement | Usage |
|-------------|-------|
| **chest** | Base width, ease calculation |
| **waist** | Waist shaping, dart calculation |
| **hips** | Hip width, hem width |
| **neck** | Collar size, placket widths |
| **shoulderToShoulder** | Shoulder width, yoke width |
| **shoulderToWrist** | Sleeve length |
| **wrist** | Cuff size |
| **hpsToWaistBack** | Back length |
| **waistToHips** | Shirt length calculation |
| **biceps** | Sleeve ease |

---

## Options That Affect Drafting

### Fit Options
| Option | Default | Effect |
|--------|---------|--------|
| chestEase | 15% | Horizontal width at chest |
| waistEase | 15% | Horizontal width at waist |
| hipsEase | 15% | Horizontal width at hips |
| lengthBonus | 25% | Additional length for tucking |

### Style Options
| Option | Values | Effect |
|--------|--------|--------|
| hemStyle | straight/baseball/slashed | Hem shape |
| backDarts | auto/always/never | Back shaping |
| boxPleat | true/false | Box pleat at back |
| splitYoke | true/false | Split yoke pattern |
| yokeHeight | 40-90% | Height of yoke seam |

### Collar/Placket Options
| Option | Default | Effect |
|--------|---------|--------|
| collarAngle | 85° | Collar tip angle |
| collarStandWidth | 8% of neck | Collar band height |
| buttonPlacketStyle | classic/seamless | Front placket construction |

---

## Formal Dress Shirt Configuration

For the most formal look (matching the sample image), use these settings:

```javascript
const formalShirtOptions = {
  // Fit
  chestEase: 0.12,          // 12% - fitted
  waistEase: 0.12,          // 12% - fitted  
  hipsEase: 0.12,           // 12% - fitted
  lengthBonus: 0.25,        // 25% - for tucking
  
  // Style
  hemStyle: 'straight',     // Formal straight hem
  sleevestyle: 'long',      // Long sleeves
  backDarts: 'auto',        // Add darts if needed
  boxPleat: false,          // No box pleat (cleaner)
  splitYoke: false,         // Single yoke
  
  // Collar
  collarAngle: 85,          // Standard spread
  collarStandWidth: 0.09,   // Medium stand height
  
  // Cuffs
  cuffStyle: 'angledFrenchCuff',  // French cuffs for formal
  
  // Placket
  buttonPlacketStyle: 'classic',
  buttonholePlacketStyle: 'classic',
  buttons: 7,
  extraTopButton: true,
}
```

---

## File Reference

| File | Purpose |
|------|---------|
| `front.mjs` | Front panel drafting, extends Brian |
| `back.mjs` | Back panel with yoke, darts, box pleat |
| `shared.mjs` | Ease calculation, button placement, cuff helpers |
| `sleeve.mjs` | Sleeve drafting with placket |
| `collar.mjs` | Collar piece |
| `collarstand.mjs` | Collar stand/band |
| `cuff*.mjs` | 6 different cuff styles |
| `yoke.mjs` | Yoke piece (single or split) |

---

## Summary

Simon uses a **hierarchical drafting approach**:

1. **Base Block** → Brian body block provides torso shape
2. **Ease Calculation** → Apply % ease to chest/waist/hips
3. **Reduction Calculation** → Determine waist/hip shaping
4. **Dart Decision** → Auto-add darts if body has significant waist
5. **Style Application** → Apply hem style, yoke, box pleat options
6. **Part Generation** → Draft each piece with proper seam allowances
7. **SVG Rendering** → Output all parts laid out for cutting

The pattern is fully parametric - changing any measurement or option
regenerates the entire pattern with correct proportions.
