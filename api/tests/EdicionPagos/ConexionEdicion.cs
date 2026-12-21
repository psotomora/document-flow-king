using System.Data;
using System.Data.Common;
using System.Diagnostics.CodeAnalysis;

sealed class ConexionEdicion : DbConnection
{
    [AllowNull] public override string ConnectionString { get; set; } = "";
    public override string Database => "Prueba";
    public override string DataSource => "Prueba";
    public override string ServerVersion => "1";
    public override ConnectionState State => ConnectionState.Open;
    public DbTransaction? Activa { get; private set; }
    public List<string> Sql { get; } = [];
    public bool Deposito { get; set; }
    public bool Privilegio { get; set; } = true;
    public bool Superadmin { get; set; }
    public bool Ajeno { get; set; }
    public bool OtraCompania { get; set; }
    public bool FallaAuditoria { get; set; }
    public bool Confirmada { get; private set; }
    public Dictionary<string, object?> Actualizacion { get; } = [];
    public override void Open() { }
    public override void Close() { }
    public override void ChangeDatabase(string databaseName) { }
    protected override DbTransaction BeginDbTransaction(IsolationLevel isolationLevel) => Activa = new Transaccion(this);
    protected override DbCommand CreateDbCommand() => new Comando(this);
    sealed class Transaccion(ConexionEdicion cn) : DbTransaction
    {
        public override IsolationLevel IsolationLevel => IsolationLevel.ReadCommitted;
        protected override DbConnection DbConnection => cn;
        public override void Commit() { cn.Confirmada = true; cn.Activa = null; }
        public override void Rollback() => cn.Activa = null;
    }
    sealed class Comando(ConexionEdicion cn) : DbCommand
    {
        [AllowNull] public override string CommandText { get; set; } = "";
        public override int CommandTimeout { get; set; }
        public override CommandType CommandType { get; set; }
        public override bool DesignTimeVisible { get; set; }
        public override UpdateRowSource UpdatedRowSource { get; set; }
        protected override DbConnection? DbConnection { get; set; } = cn;
        protected override DbTransaction? DbTransaction { get; set; }
        protected override DbParameterCollection DbParameterCollection { get; } = new Parametros();
        public override void Cancel() { }
        public override void Prepare() { }
        protected override DbParameter CreateDbParameter() => new Parametro();
        void Verificar()
        {
            if (!ReferenceEquals(DbTransaction, cn.Activa) || cn.Activa is null)
                throw new Exception("Consulta sin la transacción activa");
            cn.Sql.Add(CommandText);
        }
        public override int ExecuteNonQuery()
        {
            Verificar();
            if (CommandText.StartsWith("UPDATE flujo.Pago"))
            {
                if (CommandText.Contains("FacturaId=") || CommandText.Contains("AplicaFactura="))
                    throw new Exception("La edición no debe cambiar la factura ni su aplicación");
                foreach (DbParameter p in DbParameterCollection) cn.Actualizacion[p.ParameterName] = p.Value;
            }
            else if (CommandText.StartsWith("INSERT INTO flujo.Bitacora"))
            {
                if (cn.FallaAuditoria) throw new Exception("Auditoría rechazada");
            }
            else throw new Exception("Escritura ajena a la edición: " + CommandText);
            return 1;
        }
        public override object ExecuteScalar() { Verificar(); return 1; }
        protected override DbDataReader ExecuteDbDataReader(CommandBehavior behavior)
        {
            Verificar();
            var t = new DataTable();
            void Col(string nombre, Type tipo) => t.Columns.Add(nombre, tipo);
            if (CommandText.StartsWith("SELECT Activo, SuperAdministrador"))
            {
                Col("Activo", typeof(bool)); Col("SuperAdministrador", typeof(bool)); Col("EditarPagosRecibidos", typeof(bool));
                t.Rows.Add(true, cn.Superadmin, cn.Privilegio);
            }
            else if (CommandText.Contains("FROM flujo.Pago p"))
            {
                Col("CuentaBancariaId", typeof(int)); Col("CompaniaId", typeof(int)); Col("FacturaId", typeof(int));
                Col("FacturaExterna", typeof(string)); Col("Fecha", typeof(DateTime)); Col("Monto", typeof(decimal));
                Col("Moneda", typeof(string)); Col("TipoCambioOperacion", typeof(decimal)); Col("Metodo", typeof(string));
                Col("Referencia", typeof(string)); Col("AplicaFactura", typeof(bool));
                t.Rows.Add(1, 1, DBNull.Value, cn.Deposito ? DBNull.Value : "ERP-001", new DateTime(2026,12,20), 100m, "USD", DBNull.Value, "Transferencia", "REF", false);
            }
            else if (CommandText.StartsWith("SELECT CompaniaId, Activo"))
            {
                Col("CompaniaId", typeof(int)); Col("Activo", typeof(bool));
                t.Rows.Add(cn.OtraCompania ? 2 : 1, true);
            }
            else if (CommandText.Contains("SELECT c.CompaniaId")) { Col("CompaniaId", typeof(int)); t.Rows.Add(1); }
            else if (CommandText.Contains("SELECT b.CuentaBancariaId"))
            {
                Col("CuentaBancariaId", typeof(int)); if (!cn.Ajeno) t.Rows.Add(1); t.Rows.Add(2);
            }
            else throw new Exception("Consulta no contemplada: " + CommandText);
            return t.CreateDataReader();
        }
    }

    sealed class Parametro : DbParameter
    {
        public override DbType DbType { get; set; }
        public override ParameterDirection Direction { get; set; } = ParameterDirection.Input;
        public override bool IsNullable { get; set; }
        [AllowNull] public override string ParameterName { get; set; } = "";
        [AllowNull] public override string SourceColumn { get; set; } = "";
        public override object? Value { get; set; }
        public override bool SourceColumnNullMapping { get; set; }
        public override int Size { get; set; }
        public override void ResetDbType() { }
    }

    sealed class Parametros : DbParameterCollection
    {
        readonly List<DbParameter> lista = [];
        public override int Count => lista.Count;
        public override object SyncRoot => this;
        public override int Add(object value) { lista.Add((DbParameter)value); return lista.Count - 1; }
        public override void AddRange(Array values) { foreach (var v in values) Add(v!); }
        public override void Clear() => lista.Clear();
        public override bool Contains(object value) => lista.Contains((DbParameter)value);
        public override bool Contains(string value) => IndexOf(value) >= 0;
        public override void CopyTo(Array array, int index) => ((System.Collections.ICollection)lista).CopyTo(array, index);
        public override System.Collections.IEnumerator GetEnumerator() => lista.GetEnumerator();
        public override int IndexOf(object value) => lista.IndexOf((DbParameter)value);
        public override int IndexOf(string name) => lista.FindIndex(p => p.ParameterName == name);
        public override void Insert(int index, object value) => lista.Insert(index, (DbParameter)value);
        public override void Remove(object value) => lista.Remove((DbParameter)value);
        public override void RemoveAt(int index) => lista.RemoveAt(index);
        public override void RemoveAt(string name) => RemoveAt(IndexOf(name));
        protected override DbParameter GetParameter(int index) => lista[index];
        protected override DbParameter GetParameter(string name) => lista[IndexOf(name)];
        protected override void SetParameter(int index, DbParameter value) => lista[index] = value;
        protected override void SetParameter(string name, DbParameter value) => SetParameter(IndexOf(name), value);
    }
}