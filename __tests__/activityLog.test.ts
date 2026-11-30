let mockFile = '';
jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: {
      dirs: { DocumentDir: '/documents' },
      exists: jest.fn(async () => !!mockFile),
      readFile: jest.fn(async () => mockFile),
      writeFile: jest.fn(async (_path: string, contents: string) => {
        mockFile = contents;
      }),
      unlink: jest.fn(async () => {
        mockFile = '';
      }),
    },
  },
}));

import {
  clearUploadedActivityLog,
  getActivityLog,
  logNavigation,
  logRoute,
} from '../src/services/activityLog';

describe('activity log', () => {
  beforeEach(() => {
    mockFile = '';
  });

  it('records readable events without request query strings or numeric IDs', async () => {
    logNavigation('Labs');
    logRoute(
      'GET',
      'https://example.com/customer/labs/123/tests?token=secret&lat=1',
      '200',
    );
    const snapshot = await getActivityLog();
    expect(snapshot).toContain('SCREEN Labs');
    expect(snapshot).toContain(
      'API GET example.com/customer/labs/:id/tests 200',
    );
    expect(snapshot).not.toContain('secret');
  });

  it('clears only an uploaded snapshot and preserves later events', async () => {
    logNavigation('Labs');
    const snapshot = await getActivityLog();
    logNavigation('Search');
    expect(await clearUploadedActivityLog(snapshot)).toBe(true);
    expect(await getActivityLog()).toContain('SCREEN Search');
    expect(await getActivityLog()).not.toContain('SCREEN Labs');
    expect(await clearUploadedActivityLog(snapshot)).toBe(false);
  });
});
