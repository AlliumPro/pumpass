/** Те же цифры, что на графике, для тех, кому нужен точный список или чтение с экрана. */
export function DataTable({ head, rows }: { head: [string, string]; rows: [string, string][] }) {
  return (
    <details className="text-sm">
      <summary className="min-h-12 content-center font-bold text-muted">Show as a table</summary>
      <table className="w-full">
        <thead>
          <tr className="text-muted">
            <th className="py-1 text-left font-bold">{head[0]}</th>
            <th className="py-1 text-right font-bold">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, value], index) => (
            <tr key={index} className="border-t border-line">
              <td className="py-1">{name}</td>
              <td className="py-1 text-right tabular-nums">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
