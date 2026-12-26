import mongoose from 'mongoose';

function normalizeOptionalEmail(value) {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : undefined;
}

const personSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    gender: {
      type: String,
      enum: ['M', 'F', 'Other', 'Unknown'],
      default: 'Unknown',
    },
    status: {
      type: String,
      enum: ['verified', 'pending'],
      default: 'pending',
    },
    generationHint: {
      type: Number,
      default: 0,
    },
    sort_order: {
      type: Number,
      default: 0,
    },
    parentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Person',
      },
    ],
    spouseIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Person',
      },
    ],
    linkedEmail: {
      type: String,
      lowercase: true,
      trim: true,
      unique: true,
      sparse: true,
      set: normalizeOptionalEmail,
      default: undefined,
    },
    inviteStatus: {
      type: String,
      enum: ['none', 'pending', 'joined'],
      default: 'none',
    },
    birthDate: {
      type: String,
      trim: true,
      default: '',
    },
    deathDate: {
      type: String,
      trim: true,
      default: '',
    },
    birthPlace: {
      type: String,
      trim: true,
      default: '',
    },
    ancestralVillage: {
      type: String,
      trim: true,
      default: '',
    },
    occupation: {
      type: String,
      trim: true,
      default: '',
    },
    gotra: {
      type: String,
      trim: true,
      default: '',
    },
    maidenName: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 4000,
    },
    sources: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    collection: 'people',
    timestamps: true,
  }
);

personSchema.index({ generationHint: 1, sort_order: 1, fullName: 1 });
personSchema.index({ parentIds: 1 });
personSchema.index({ spouseIds: 1 });

personSchema.pre('validate', function cleanupEmail(next) {
  if (this.linkedEmail === null || this.linkedEmail === '') {
    this.linkedEmail = undefined;
  }
  next();
});

export const Person = mongoose.model('Person', personSchema);
