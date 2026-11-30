import { NativeModules, Platform } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';

const LOG_PATH = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/activity.log`;
const MAX_LOG_LENGTH = 256 * 1024;
let queue: Promise<void> = Promise.resolve();
let installed = false;
let sessionHeader = '';

type VersionModule = {
  versionName?: string;
  versionCode?: number | string;
  deviceModel?: string;
};

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = queue.then(operation);
  queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function readLog(): Promise<string> {
  if (!(await ReactNativeBlobUtil.fs.exists(LOG_PATH))) return '';
  return ReactNativeBlobUtil.fs.readFile(LOG_PATH, 'utf8');
}

function append(line: string) {
  enqueue(async () => {
    let content = await readLog();
    if (!content && sessionHeader) content = `${sessionHeader}\n`;
    content += `${new Date().toISOString()} ${line.replace(/[\r\n]/g, ' ')}\n`;
    if (content.length > MAX_LOG_LENGTH) {
      const start = content.indexOf('\n', content.length - MAX_LOG_LENGTH);
      content = `${sessionHeader}${sessionHeader ? '\n' : ''}${
        start < 0 ? '' : content.slice(start + 1)
      }`;
    }
    await ReactNativeBlobUtil.fs.writeFile(LOG_PATH, content, 'utf8');
  }).catch(() => {
    // Logging must never interrupt the app.
  });
}

function routeForLog(url: string): string {
  // Keep the host and route shape only; never record query strings or IDs.
  const match = url.match(/^https?:\/\/([^/?#]+)([^?#]*)/i);
  if (!match) return '[unknown route]';
  const path = match[2]
    .split('/')
    .map(segment => {
      if (!segment) return '';
      if (
        /^\d+$/.test(segment) ||
        /%|@/.test(segment) ||
        segment.length > 32 ||
        /^[a-f\d]{8}-[a-f\d-]+$/i.test(segment)
      )
        return ':id';
      return segment;
    })
    .join('/');
  return `${match[1]}${path}`;
}

export function logNavigation(screen: string) {
  append(`SCREEN ${screen}`);
}

export function logRoute(method: string, url: string, outcome: string) {
  append(`API ${method.toUpperCase()} ${routeForLog(url)} ${outcome}`);
}

/** Install once before the app starts making requests. */
export function startActivityLogging() {
  if (installed) return;
  installed = true;
  const version = NativeModules.AppVersion as VersionModule | undefined;
  const constants = Platform.constants as unknown as {
    Model?: string;
    Brand?: string;
    interfaceIdiom?: string;
  };
  const device =
    Platform.OS === 'android'
      ? [constants.Brand, constants.Model].filter(Boolean).join(' ') ||
        'Android device'
      : version?.deviceModel || constants.interfaceIdiom || 'iOS device';
  sessionHeader = `SESSION app=${version?.versionName ?? 'unknown'} build=${
    version?.versionCode ?? 'unknown'
  } device=${device} os=${Platform.OS} ${Platform.Version}`;
  append('APP started');

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    const method =
      init?.method ??
      (typeof input === 'string' ? 'GET' : input.method) ??
      'GET';
    logRoute(method, url, 'started');
    try {
      const response = await originalFetch(input, init);
      logRoute(method, url, String(response.status));
      return response;
    } catch (error) {
      logRoute(method, url, 'failed');
      throw error;
    }
  };
}

/** Returns a stable snapshot to upload, including all writes queued so far. */
export function getActivityLog(): Promise<string> {
  return enqueue(readLog);
}

/** Call only after the server confirms this exact snapshot was uploaded. */
export function clearUploadedActivityLog(snapshot: string): Promise<boolean> {
  return enqueue(async () => {
    if (!snapshot) return false;
    const current = await readLog();
    if (!current.startsWith(snapshot)) return false;
    const remaining = current.slice(snapshot.length);
    if (remaining)
      await ReactNativeBlobUtil.fs.writeFile(LOG_PATH, remaining, 'utf8');
    else if (await ReactNativeBlobUtil.fs.exists(LOG_PATH))
      await ReactNativeBlobUtil.fs.unlink(LOG_PATH);
    return true;
  });
}
