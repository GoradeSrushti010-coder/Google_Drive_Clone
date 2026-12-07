// Turns a drop event (files and/or whole folders) into [{ file, rel }] where rel is "folder/sub/name.ext".
export async function collectDropped(dt) {
  const entries = [...(dt.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) return [...dt.files].map((file) => ({ file, rel: file.name }));
  const out = [];
  async function walk(entry, prefix) {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ file, rel: prefix + file.name });
    } else {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        for (const e of batch) await walk(e, `${prefix}${entry.name}/`);
      } while (batch.length);
    }
  }
  for (const e of entries) await walk(e, '');
  return out;
}

// <input webkitdirectory> gives File objects with webkitRelativePath
export const fromInput = (fileList) =>
  [...fileList].map((file) => ({ file, rel: file.webkitRelativePath || file.name }));
