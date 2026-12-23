import { http } from './api';

/** Fetches a file with the signed-in session and hands it to the browser to save. */
export async function download(path: string, name: string): Promise<void> {
  const { data } = await http.get<Blob>(path, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
