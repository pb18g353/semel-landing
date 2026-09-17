export function getPhotoStoragePath(userId: string, slotId: string): string {
  return `${userId}/${slotId}.jpg`;
}

export function shouldRemoveUploadedPhoto(commitCheck: 'committed' | 'not-committed' | 'unknown'): boolean {
  return commitCheck === 'not-committed';
}