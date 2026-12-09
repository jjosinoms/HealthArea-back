import mongoose, { type Document, Schema } from "mongoose"

export interface IBodyMeasurement extends Document {
  patientId: mongoose.Types.ObjectId
  nutritionistId: mongoose.Types.ObjectId
  date: Date
  weight?: number // kg
  height?: number // cm
  bmi?: number // Calculated automatically
  neck?: number // cm
  chest?: number // cm
  waist?: number // cm
  hip?: number // cm
  arm?: number // cm
  thigh?: number // cm
  // Dobras cutâneas (em mm)
  skinfoldTriceps?: number // mm
  skinfoldBiceps?: number // mm
  skinfoldSubscapular?: number // mm
  skinfoldSuprailiac?: number // mm
  skinfoldAbdominal?: number // mm
  skinfoldThigh?: number // mm
  skinfoldChest?: number // mm
  skinfoldAxillary?: number // mm
  skinfoldCalf?: number // mm
  // Cálculos automáticos
  bodyFat?: number // % - Calculated from skinfolds
  waistHipRatio?: number // Calculated automatically (waist/hip)
  muscleMass?: number // kg
  visceralFat?: number // %
  boneMass?: number // kg
  waterPercentage?: number // %
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const bodyMeasurementSchema = new Schema<IBodyMeasurement>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    nutritionistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Nutricionista é obrigatório"],
    },
    date: {
      type: Date,
      required: [true, "Data é obrigatória"],
      default: Date.now,
    },
    weight: {
      type: Number,
      min: 0,
    },
    height: {
      type: Number,
      min: 0,
    },
    bmi: {
      type: Number,
      min: 0,
    },
    neck: {
      type: Number,
      min: 0,
    },
    chest: {
      type: Number,
      min: 0,
    },
    waist: {
      type: Number,
      min: 0,
    },
    hip: {
      type: Number,
      min: 0,
    },
    arm: {
      type: Number,
      min: 0,
    },
    thigh: {
      type: Number,
      min: 0,
    },
    // Dobras cutâneas (em mm)
    skinfoldTriceps: {
      type: Number,
      min: 0,
    },
    skinfoldBiceps: {
      type: Number,
      min: 0,
    },
    skinfoldSubscapular: {
      type: Number,
      min: 0,
    },
    skinfoldSuprailiac: {
      type: Number,
      min: 0,
    },
    skinfoldAbdominal: {
      type: Number,
      min: 0,
    },
    skinfoldThigh: {
      type: Number,
      min: 0,
    },
    skinfoldChest: {
      type: Number,
      min: 0,
    },
    skinfoldAxillary: {
      type: Number,
      min: 0,
    },
    skinfoldCalf: {
      type: Number,
      min: 0,
    },
    bodyFat: {
      type: Number,
      min: 0,
      max: 100,
    },
    waistHipRatio: {
      type: Number,
      min: 0,
    },
    muscleMass: {
      type: Number,
      min: 0,
    },
    visceralFat: {
      type: Number,
      min: 0,
    },
    boneMass: {
      type: Number,
      min: 0,
    },
    waterPercentage: {
      type: Number,
      min: 0,
      max: 100,
    },
    observations: {
      type: String,
      maxlength: [1000, "Observações não podem ter mais de 1000 caracteres"],
    },
  },
  {
    timestamps: true,
  },
)

// Calculate BMI, Body Fat from skinfolds, and Waist/Hip Ratio automatically
bodyMeasurementSchema.pre('save', function(next) {
  // Calculate BMI
  if (this.weight && this.height && this.height > 0) {
    const heightInMeters = this.height / 100; // Convert cm to meters
    this.bmi = Number((this.weight / (heightInMeters * heightInMeters)).toFixed(2));
  }

  // Calculate Waist/Hip Ratio
  if (this.waist && this.hip && this.hip > 0) {
    this.waistHipRatio = Number((this.waist / this.hip).toFixed(2));
  }

  // Calculate Body Fat % from skinfolds
  // Using formulas based on sum of skinfolds (simplified approach)
  // Common formulas: Jackson & Pollock (3-site or 7-site), Durnin & Womersley
  // We'll use a general formula that works with common skinfold measurements
  const skinfolds = {
    triceps: this.skinfoldTriceps || 0,
    biceps: this.skinfoldBiceps || 0,
    subscapular: this.skinfoldSubscapular || 0,
    suprailiac: this.skinfoldSuprailiac || 0,
    abdominal: this.skinfoldAbdominal || 0,
    thigh: this.skinfoldThigh || 0,
    chest: this.skinfoldChest || 0,
    axillary: this.skinfoldAxillary || 0,
    calf: this.skinfoldCalf || 0,
  };

  // Calculate sum of skinfolds
  const sumOfSkinfolds = Object.values(skinfolds).reduce((sum, val) => sum + (val || 0), 0);

  // If we have at least 3 skinfolds, calculate body fat using simplified formula
  // Using a general formula: BF% = (sum of skinfolds * 0.105) + 1.2
  // This is a simplified estimation - more accurate formulas require age and gender
  // For 3-site formula (triceps, suprailiac, thigh): common for women
  // For 3-site formula (chest, abdominal, thigh): common for men
  if (sumOfSkinfolds > 0 && this.weight) {
    // Simplified calculation - can be improved with patient's gender and age
    // Using a general formula based on sum of skinfolds
    // More accurate: would use Jackson & Pollock or Durnin & Womersley with age/gender
    let calculatedBodyFat = 0;
    
    // If we have the 3 most common skinfolds (triceps, suprailiac, thigh)
    const threeSiteSum = (skinfolds.triceps || 0) + (skinfolds.suprailiac || 0) + (skinfolds.thigh || 0);
    if (threeSiteSum > 0) {
      // Simplified 3-site formula (general estimation)
      calculatedBodyFat = (threeSiteSum * 0.15) + 5.0;
    } else if (sumOfSkinfolds > 0) {
      // General formula using all available skinfolds
      calculatedBodyFat = (sumOfSkinfolds * 0.105) + 1.2;
    }
    
    // Only update if bodyFat wasn't manually set or if calculation is reasonable
    if (calculatedBodyFat > 0 && calculatedBodyFat <= 100) {
      // Only auto-calculate if bodyFat is not set or if it's very different
      if (!this.bodyFat || Math.abs(this.bodyFat - calculatedBodyFat) > 10) {
        this.bodyFat = Number(Math.max(0, Math.min(100, calculatedBodyFat)).toFixed(2));
      }
    }
  }

  next();
});

// Indexes
bodyMeasurementSchema.index({ patientId: 1, date: -1 })
bodyMeasurementSchema.index({ nutritionistId: 1, date: -1 })

export default mongoose.model<IBodyMeasurement>("BodyMeasurement", bodyMeasurementSchema)

