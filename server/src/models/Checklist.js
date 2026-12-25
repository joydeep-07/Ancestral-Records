import mongoose from 'mongoose';

const checklistSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 280,
    },
    category: {
      type: String,
      enum: ['family_oral_history', 'archive_research', 'other'],
      default: 'family_oral_history',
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

export const Checklist = mongoose.model('Checklist', checklistSchema);
