/* Aplix Cash Flow Insights 1.38.97 — Passkeys (WebAuthn/FIDO2).
   La API aplica este archivo automáticamente al iniciar y lo registra en
   flujo.VersionEsquema. También puede ejecutarse manualmente: es idempotente.
   No modifica contraseñas ni habilita Passkeys sin decisión de un administrador. */
SET XACT_ABORT ON;
SET NOCOUNT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID('flujo.Passkey', 'U') IS NULL
    BEGIN
        CREATE TABLE flujo.Passkey
        (
            PasskeyId      UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_Passkey_Id DEFAULT NEWID(),
            UsuarioId      INT NOT NULL,
            CredencialId   NVARCHAR(512) NOT NULL,
            ClavePublica   VARBINARY(MAX) NOT NULL,
            Contador       BIGINT NOT NULL CONSTRAINT DF_Passkey_Contador DEFAULT 0,
            Transportes    NVARCHAR(200) NULL,
            Nombre         NVARCHAR(100) NOT NULL,
            RpId           NVARCHAR(255) NOT NULL,
            Creada         DATETIME2(0) NOT NULL CONSTRAINT DF_Passkey_Creada DEFAULT SYSUTCDATETIME(),
            UltimoUso      DATETIME2(0) NULL,
            CONSTRAINT PK_Passkey PRIMARY KEY (PasskeyId),
            CONSTRAINT FK_Passkey_Usuario FOREIGN KEY (UsuarioId)
                REFERENCES flujo.Usuario(UsuarioId) ON DELETE CASCADE,
            CONSTRAINT UQ_Passkey_Credencial UNIQUE (CredencialId)
        );
    END;

    IF NOT EXISTS (SELECT 1 FROM sys.indexes
                   WHERE object_id = OBJECT_ID('flujo.Passkey') AND name = 'IX_Passkey_Usuario')
        CREATE INDEX IX_Passkey_Usuario ON flujo.Passkey (UsuarioId, RpId);

    IF OBJECT_ID('flujo.PasskeyDesafio', 'U') IS NULL
    BEGIN
        CREATE TABLE flujo.PasskeyDesafio
        (
            DesafioId   UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_PasskeyDesafio_Id DEFAULT NEWID(),
            Opciones    NVARCHAR(MAX) NOT NULL,
            UsuarioId   INT NULL,
            Tipo        VARCHAR(10) NOT NULL,
            RpId        NVARCHAR(255) NOT NULL,
            Vence       DATETIME2(0) NOT NULL,
            CONSTRAINT PK_PasskeyDesafio PRIMARY KEY (DesafioId),
            CONSTRAINT FK_PasskeyDesafio_Usuario FOREIGN KEY (UsuarioId)
                REFERENCES flujo.Usuario(UsuarioId) ON DELETE CASCADE,
            CONSTRAINT CK_PasskeyDesafio_Tipo CHECK (Tipo IN ('registro', 'ingreso'))
        );
    END;

    IF NOT EXISTS (SELECT 1 FROM sys.indexes
                   WHERE object_id = OBJECT_ID('flujo.PasskeyDesafio') AND name = 'IX_PasskeyDesafio_Vence')
        CREATE INDEX IX_PasskeyDesafio_Vence ON flujo.PasskeyDesafio (Vence);

    IF NOT EXISTS (SELECT 1 FROM flujo.Parametro WHERE Clave = 'passkeysHabilitadas')
        INSERT INTO flujo.Parametro (Clave, Valor, Descripcion)
        VALUES ('passkeysHabilitadas', '0',
                'Permitir registro e ingreso con Passkeys en la empresa principal');

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
