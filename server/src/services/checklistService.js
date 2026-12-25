export function serializeChecklist(item) {
  return {
    _id: String(item._id),
    title: item.title,
    category: item.category,
    completed: item.completed,
    createdBy: item.createdBy ? String(item.createdBy) : null,
    updatedBy: item.updatedBy ? String(item.updatedBy) : null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
