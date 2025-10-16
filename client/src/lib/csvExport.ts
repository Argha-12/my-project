import Papa from 'papaparse';

export function exportToCSV<T extends Record<string, any>>(
  data: T[],
  filename: string,
  columns?: { key: keyof T; label: string }[]
) {
  if (!data || data.length === 0) {
    return;
  }

  // If columns are specified, map data to only include those columns
  let exportData = data;
  if (columns) {
    exportData = data.map(item => {
      const row: Record<string, any> = {};
      columns.forEach(col => {
        row[col.label] = item[col.key];
      });
      return row as T;
    });
  }

  const csv = Papa.unparse(exportData);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function parseCSV<T = any>(
  file: File,
  onComplete: (results: T[]) => void,
  onError?: (error: Error) => void
) {
  Papa.parse<T>(file, {
    header: true,
    skipEmptyLines: true,
    complete: (results) => {
      onComplete(results.data);
    },
    error: (error) => {
      if (onError) {
        onError(error);
      }
    },
  });
}
