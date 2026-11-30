jest.mock('../src/api/client', () => ({ apiRequest: jest.fn() }));
import { apiRequest } from '../src/api/client';
import { createSupportTicket, uploadSupportFile } from '../src/api/support';

const request = apiRequest as jest.Mock;
beforeEach(() => request.mockReset());

test('includes the uploaded log alongside a photo in the support ticket', async () => {
  request.mockResolvedValue({ success: 1 });
  await createSupportTicket('token', {
    type: 'technical',
    subject: 'Issue',
    description: 'Details',
    priority: 'medium',
    message: 'Help',
    photo: { remoteUrl: 'https://example.com/photo.jpg' },
    activityLog: {
      remoteUrl: 'https://example.com/log.txt',
      fileName: 'activity-1.txt',
    },
  });
  const payload = JSON.parse(request.mock.calls[0][1].body);
  expect(payload.attachments).toEqual([
    expect.objectContaining({
      type: 'image',
      url: 'https://example.com/photo.jpg',
    }),
    {
      type: 'file',
      url: 'https://example.com/log.txt',
      mime_type: 'text/plain',
      name: 'activity-1.txt',
    },
  ]);
});

test('rejects an unsuccessful upload even if it returns a URL', async () => {
  request.mockResolvedValue({
    success: 0,
    msg: 'Upload failed',
    url: 'https://example.com/log.txt',
  });
  await expect(
    uploadSupportFile('token', {
      uri: 'file:///cache/log.txt',
      type: 'text/plain',
      fileName: 'log.txt',
    }),
  ).rejects.toThrow('Upload failed');
});
