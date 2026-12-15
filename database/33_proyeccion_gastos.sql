/* Aplix Cash Flow Insights 2.0.0 — proyección de gastos por rubro y mes.
   La API aplica este archivo automáticamente al iniciar y lo registra en
   flujo.VersionEsquema. Idempotente; no modifica datos existentes. */
SET XACT_ABORT ON;
SET NOCOUNT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    -- Privilegio para ajustar los gastos proyectados (los administradores siempre pueden).
    IF COL_LENGTH('flujo.Usuario', 'EditarProyeccionGastos') IS NULL
        ALTER TABLE flujo.Usuario ADD EditarProyeccionGastos BIT NOT NULL
            CONSTRAINT DF_Usuario_EditarProyeccionGastos DEFAULT 0;

    IF OBJECT_ID('flujo.GastoRubro', 'U') IS NULL
        CREATE TABLE flujo.GastoRubro (
            GastoRubroId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_GastoRubro PRIMARY KEY,
            CompaniaId   INT           NOT NULL CONSTRAINT FK_GastoRubro_Compania REFERENCES flujo.Compania(CompaniaId),
            Nombre       NVARCHAR(150) NOT NULL,
            Moneda       CHAR(3)       NOT NULL CONSTRAINT FK_GastoRubro_Moneda REFERENCES flujo.Moneda(Codigo),
            Orden        INT           NOT NULL CONSTRAINT DF_GastoRubro_Orden DEFAULT 0,
            CreadoEn     DATETIME2(0)  NOT NULL CONSTRAINT DF_GastoRubro_CreadoEn DEFAULT SYSUTCDATETIME(),
            CONSTRAINT UQ_GastoRubro_Compania_Nombre UNIQUE (CompaniaId, Nombre)
        );

    -- Periodo siempre es el primer día del mes; un monto por rubro y mes.
    IF OBJECT_ID('flujo.GastoMensual', 'U') IS NULL
        CREATE TABLE flujo.GastoMensual (
            GastoRubroId INT           NOT NULL CONSTRAINT FK_GastoMensual_Rubro REFERENCES flujo.GastoRubro(GastoRubroId) ON DELETE CASCADE,
            Periodo      DATE          NOT NULL,
            Monto        DECIMAL(18,2) NOT NULL,
            CONSTRAINT PK_GastoMensual PRIMARY KEY (GastoRubroId, Periodo),
            CONSTRAINT CK_GastoMensual_Periodo CHECK (DAY(Periodo) = 1),
            CONSTRAINT CK_GastoMensual_Monto CHECK (Monto >= 0)
        );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
