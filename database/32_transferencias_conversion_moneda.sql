/* Aplix Cash Flow Insights 1.38.100 — transferencias con conversión de moneda.
   La API aplica este archivo automáticamente al iniciar y lo registra en
   flujo.VersionEsquema. Idempotente; conserva todas las transferencias previas. */
SET XACT_ABORT ON;
SET NOCOUNT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF COL_LENGTH('flujo.Transferencia', 'MonedaDestino') IS NULL
        ALTER TABLE flujo.Transferencia ADD MonedaDestino CHAR(3) NULL;

    IF COL_LENGTH('flujo.Transferencia', 'TipoCambioReferencia') IS NULL
        ALTER TABLE flujo.Transferencia ADD TipoCambioReferencia DECIMAL(18,6) NULL;

    -- SQL dinámico: la columna recién agregada no existe al compilar el lote (Msg 207).
    EXEC sys.sp_executesql N'UPDATE flujo.Transferencia SET MonedaDestino = Moneda WHERE MonedaDestino IS NULL;';

    IF EXISTS (
        SELECT 1 FROM sys.columns
        WHERE object_id = OBJECT_ID('flujo.Transferencia')
          AND name = 'MonedaDestino' AND is_nullable = 1
    )
        EXEC sys.sp_executesql N'ALTER TABLE flujo.Transferencia ALTER COLUMN MonedaDestino CHAR(3) NOT NULL;';

    IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE parent_object_id = OBJECT_ID('flujo.Transferencia')
          AND name = 'FK_Transferencia_MonedaDestino'
    )
        EXEC sys.sp_executesql N'ALTER TABLE flujo.Transferencia ADD CONSTRAINT FK_Transferencia_MonedaDestino FOREIGN KEY (MonedaDestino) REFERENCES flujo.Moneda(Codigo);';

    IF OBJECT_ID('flujo.CK_Transferencia_Cuentas', 'C') IS NOT NULL
        ALTER TABLE flujo.Transferencia DROP CONSTRAINT CK_Transferencia_Cuentas;

    EXEC sys.sp_executesql N'ALTER TABLE flujo.Transferencia ADD CONSTRAINT CK_Transferencia_Cuentas CHECK (CuentaOrigenId <> CuentaDestinoId OR Moneda <> MonedaDestino);';

    IF OBJECT_ID('flujo.CK_Transferencia_Conversion', 'C') IS NULL
        EXEC sys.sp_executesql N'ALTER TABLE flujo.Transferencia ADD CONSTRAINT CK_Transferencia_Conversion CHECK ((Moneda = MonedaDestino AND TipoCambioReferencia IS NULL) OR (Moneda <> MonedaDestino AND TipoCambioReferencia > 0));';

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
