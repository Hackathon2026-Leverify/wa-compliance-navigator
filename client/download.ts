/** Saves text as a file on the person's own device. */
export async function download(filename: string, data: string) {
  const url = URL.createObjectURL(new Blob([data], { type: `${filename.endsWith('.ics') ? 'text/calendar' : filename.endsWith('.csv') ? 'text/csv' : 'application/json'};charset=utf-8` })), a = document.createElement('a');
  a.href = url; a.download = filename; a.dataset.file = ''; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
