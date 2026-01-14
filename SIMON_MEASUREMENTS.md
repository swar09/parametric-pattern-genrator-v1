# Simon Shirt - Required Measurements

## All 14 Measurements Needed

| # | Measurement | FreeSewing Name | Unit | How to Measure |
|---|-------------|-----------------|------|----------------|
| 1 | **Chest** | `chest` | mm | Around fullest part of chest, under arms |
| 2 | **Waist** | `waist` | mm | Around natural waist (narrowest part) |
| 3 | **Hips** | `hips` | mm | Around fullest part of hips |
| 4 | **High Bust** | `highBust` | mm | Around chest, above bust, under arms |
| 5 | **Neck** | `neck` | mm | Around base of neck |
| 6 | **Biceps** | `biceps` | mm | Around upper arm at fullest point |
| 7 | **Wrist** | `wrist` | mm | Around wrist bone |
| 8 | **Shoulder to Shoulder** | `shoulderToShoulder` | mm | Across back, shoulder point to shoulder point |
| 9 | **Shoulder Slope** | `shoulderSlope` | degrees | Angle of shoulder from horizontal |
| 10 | **Shoulder to Wrist** | `shoulderToWrist` | mm | Shoulder point to wrist bone |
| 11 | **HPS to Waist Back** | `hpsToWaistBack` | mm | High point shoulder to waist (back) |
| 12 | **HPS to Bust** | `hpsToBust` | mm | High point shoulder to bust point |
| 13 | **Waist to Hips** | `waistToHips` | mm | Waist to hip line (vertical) |
| 14 | **Waist to Armpit** | `waistToArmpit` | mm | Waist to armpit (armscye depth) |

---

## Your Current YAML Mapping

| Simon Needs | Your YAML Field | Status |
|-------------|-----------------|--------|
| `chest` | `bust` × 10 | ✅ |
| `waist` | `waist` × 10 | ✅ |
| `hips` | `hips` × 10 | ✅ |
| `highBust` | `underbust` × 10 | ⚠️ Approximation |
| `neck` | `neck_w` × π × 10 | ⚠️ Estimated circumference |
| `biceps` | `bust` × 0.3 × 10 | ❌ Missing - estimated |
| `wrist` | `wrist` × π × 10 | ⚠️ Estimated circumference |
| `shoulderToShoulder` | `shoulder_w` × 10 | ✅ |
| `shoulderSlope` | `shoulder_incl` | ✅ |
| `shoulderToWrist` | `arm_length` × 10 | ✅ |
| `hpsToWaistBack` | `waist_line` × 10 | ⚠️ Check reference point |
| `hpsToBust` | `bust_line` × 10 | ✅ |
| `waistToHips` | `hips_line` × 10 | ✅ |
| `waistToArmpit` | `armscye_depth` × 10 | ✅ |

---

## Measurements You Should Add to YAML

```yaml
body:
  # ADD THESE:
  biceps: 35.0          # Measure around upper arm
  neck_circumference: 42.0  # Around neck (not width)
  wrist_circumference: 17.5 # Around wrist (not width)
```
