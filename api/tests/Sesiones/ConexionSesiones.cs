using System.Data;
using System.Data.Common;
using System.Diagnostics.CodeAnalysis;

// Doble de SQL con estado de usuario; ejecuta los comandos de SesionUnica con Dapper real.
sealed class ConexionSesiones : DbConnection
{
    [AllowNull] public override string ConnectionString { get; set; } = "";
    public override string Database => "Prueba";
    public override string DataSource => "Prueba";
    public override string ServerVersion => "1";
    public override ConnectionState State => ConnectionState.Open;
    public DbTransaction? Activa { get; private set; }
    public int Comandos { get; set; }
    public bool SuperAdministrador { get; set; }
    public bool Activo { get; set; } = true;
    public bool EsquemaSaas { get; set; } = true;
    public Guid? Sesion { get; set; } = Guid.NewGuid();
    public override void Open() { }
    public override void Close() { }
    public override void ChangeDatabase(string databaseName) { }
    protected override DbTransaction BeginDbTransaction(IsolationLevel isolationLevel) => Activa = new Transaccion(this);
    protected override DbCommand CreateDbCommand() => new Comando(this);

    sealed class Transaccion(ConexionSesiones cn) : DbTransaction
    {
        public override IsolationLevel IsolationLevel => IsolationLevel.ReadCommitted;
        protected override DbConnection DbConnection => cn;
        public override void Commit() => cn.Activa = null;
        public override void Rollback() => cn.Activa = null;
    }

    sealed class Comando(ConexionSesiones cn) : DbCommand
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
        void Validar()
        {
            if (cn.Activa is not null && !ReferenceEquals(DbTransaction, cn.Activa))
                throw new InvalidOperationException("El comando no tiene la transacción activa.");
            cn.Comandos++;
        }
        object? Valor(string nombre) => ((DbParameter)DbParameterCollection[nombre]).Value;
        bool UsuarioExiste() => Convert.ToInt32(Valor("usuarioId")) == 7;
        bool Coincide() => UsuarioExiste() && cn.Sesion == (Guid)Valor("sesionId")!;
        public override int ExecuteNonQuery()
        {
            Validar();
            if (!UsuarioExiste()) return 0;
            if (CommandText.Contains("SET SesionId = @nueva"))
            {
                if (cn.Sesion is not null) return 0;
                cn.Sesion = (Guid)Valor("nueva")!;
                return 1;
            }
            if (CommandText.Contains("SET SesionId = NULL"))
            {
                if (!Coincide()) return 0;
                cn.Sesion = null;
                return 1;
            }
            if (CommandText.Contains("SET UltimaActividad")) return Coincide() ? 1 : 0;
            throw new Exception("Consulta no prevista: " + CommandText);
        }
        public override object ExecuteScalar()
        {
            Validar();
            if (CommandText.Contains("COL_LENGTH")) return cn.EsquemaSaas ? 1 : 0;
            if (CommandText.Contains("SuperAdministrador = 1"))
            {
                if (!cn.EsquemaSaas) throw new Exception("Invalid column name SuperAdministrador");
                return UsuarioExiste() && cn.Activo && cn.SuperAdministrador ? 1 : 0;
            }
            if (CommandText.Contains("SesionId = @sesionId")) return Coincide() && cn.Activo ? 1 : 0;
            throw new Exception("Consulta no prevista: " + CommandText);
        }
        protected override DbDataReader ExecuteDbDataReader(CommandBehavior behavior) =>
            throw new NotSupportedException();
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