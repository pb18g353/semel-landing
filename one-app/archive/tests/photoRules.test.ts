import { describe, expect, it } from 'vitest';
import { getPhotoStoragePath, shouldRemoveUploadedPhoto } from '../src/lib/photoRules';

describe('photo upload rules', () => {
  it('uses one deterministic object path per user and slot', () => {
    expect(getPhotoStoragePath('user-1', 'slot-7')).toBe('user-1/slot-7.jpg');
    expect(getPhotoStoragePath('user-1', 'slot-7')).toBe('user-1/slot-7.jpg');
  });

  it('removes an upload only when the database confirms no commit', () => {
    expect(shouldRemoveUploadedPhoto('not-committed')).toBe(true);
    expect(shouldRemoveUploadedPhoto('committed')).toBe(false);
    expect(shouldRemoveUploadedPhoto('unknown')).toBe(false);
  });
});