import { databaseService } from '../../../../services/database.service';
import { DatabaseStatusDto } from '../../../../types/api';

interface AdminDatabasePanelProps {
  dbStatus: DatabaseStatusDto | null;
  onNotice: (message: string | null) => void;
}

export function AdminDatabasePanel({ dbStatus, onNotice }: AdminDatabasePanelProps) {
  const handleExportDb = async () => {
    onNotice(null);
    try {
      const blob = await databaseService.exportSqlDump();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lagiism-backup-${new Date().toISOString().slice(0, 10)}.sql`;
      a.click();
      URL.revokeObjectURL(url);
      onNotice('Database SQL dump exported.');
    } catch {
      onNotice('SQL export requires PostgreSQL runtime with pg_dump.');
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-black uppercase tracking-[-0.03em] border-b border-black pb-3">
        DATABASE OPERATIONS
      </h2>
      <div className="mt-6 border border-black p-5 font-mono text-xs space-y-3">
        <p>
          Engine: <strong>{dbStatus?.databaseProduct}</strong> ({dbStatus?.databaseVersion})
        </p>
        <p>Healthy: {dbStatus?.healthy ? 'UP' : 'DOWN'}</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
          {Object.entries(dbStatus?.tableCounts || {}).map(([table, count]) => (
            <div key={table} className="border border-[#E0E0E0] p-2">
              <div className="text-[10px] text-[#555555]">{table}</div>
              <div className="text-sm font-bold">{count}</div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={handleExportDb}
          className="mt-4 bg-black text-white px-5 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer"
        >
          EXPORT PG_DUMP (.SQL)
        </button>
      </div>
    </div>
  );
}
