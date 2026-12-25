import mongoose from 'mongoose';

const checklistSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 280,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    collection: 'checklists',
    timestamps: true,
  }
);

checklistSchema.index({ completed: 1, updatedAt: -1 });

export const Checklist = mongoose.model('Checklist', checklistSchema);
